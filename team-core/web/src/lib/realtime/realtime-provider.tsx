'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { io, type Socket } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';
import { APP_CONFIG } from '@/lib/config';
import { useAuth } from '@/lib/auth/auth-provider';
import { ApiError } from '@/lib/api/client';
import { acknowledgeAlertRequest, fetchAlerts } from '@/lib/api/alerts';
import { fetchShrinkageDrilldown } from '@/lib/api/dashboard';
import { fetchAiBiometricAlerts } from '@/lib/api/domain';
import { canHydrateAlerts } from '@/lib/rbac/permissions';
import { useToast } from '@/components/ui/toast';
import {
  WS_EVENT_NAMES,
  WsEventSchema,
  type ApprovalUpdatedWsEvent,
  type BiometricWsEvent,
  type TelemetryUpdatedEvent,
  type WsEvent,
} from '@/lib/realtime/ws-schemas';
import type { AlertSeverity, SiteId } from '@/types/api';

export type ConnectionMode = 'DISCONNECTED' | 'WS_LIVE' | 'SSE_FALLBACK' | 'RECONNECTING';

export interface LiveTelemetrySample {
  ts: string;
  temperature_c?: number;
  humidity_pct?: number;
  door_open_seconds?: number;
  hopper_level_pct?: number;
  is_late?: boolean;
}

export interface LiveVaultState {
  warehouseId: string;
  siteId: SiteId;
  temperatureC?: number;
  humidityPct?: number;
  doorOpenSeconds?: number;
  hopperLevelPct?: number;
  lastDeviceId?: string;
  lastTimestamp?: string;
  lastBiometric?: BiometricWsEvent;
  dispatchBlockedLive?: boolean;
  history: LiveTelemetrySample[];
}

export interface FeedAlertItem {
  id: string;
  siteId: SiteId;
  warehouseId?: string | null;
  deviceId?: string | null;
  ruleCode: string;
  severity: AlertSeverity;
  title: string;
  message: string;
  timestamp: string;
  source: 'HYDRATED' | 'REALTIME';
  acknowledged: boolean;
}

interface RealtimeContextValue {
  mode: ConnectionMode;
  vaultStates: Record<string, LiveVaultState>;
  deviceStatuses: Record<string, { status: 'online' | 'offline'; timestamp: string; siteId: SiteId }>;
  eventsLog: WsEvent[];
  alerts: FeedAlertItem[];
  lastApprovalUpdate: ApprovalUpdatedWsEvent | null;
  acknowledgeAlert: (id: string) => Promise<void>;
  acknowledgeAlertLocal: (id: string) => void;
  injectDiagnosticEvent: (evt: WsEvent) => void;
  clearEventsLog: () => void;
  hydrateAlerts: () => Promise<void>;
}

const RealtimeContext = createContext<RealtimeContextValue | null>(null);

export function RealtimeProvider({ children }: { children: React.ReactNode }) {
  const { accessToken, user } = useAuth();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const [mode, setMode] = useState<ConnectionMode>('DISCONNECTED');
  const [vaultStates, setVaultStates] = useState<Record<string, LiveVaultState>>({});
  const [deviceStatuses, setDeviceStatuses] = useState<
    Record<string, { status: 'online' | 'offline'; timestamp: string; siteId: SiteId }>
  >({});
  const [eventsLog, setEventsLog] = useState<WsEvent[]>([]);
  const [alerts, setAlerts] = useState<FeedAlertItem[]>([]);
  const [lastApprovalUpdate, setLastApprovalUpdate] = useState<ApprovalUpdatedWsEvent | null>(null);

  const socketRef = useRef<Socket | null>(null);
  const sseAbortRef = useRef<AbortController | null>(null);

  const processEvent = useCallback(
    (rawEvent: unknown) => {
      const parsed = WsEventSchema.safeParse(rawEvent);
      if (!parsed.success) return;
      const evt = parsed.data;

      setEventsLog((prev) => [evt, ...prev].slice(0, 80));

      if (evt.event === WS_EVENT_NAMES.TELEMETRY_UPDATED) {
        const t: TelemetryUpdatedEvent = evt;
        setVaultStates((prev) => {
          const existing = prev[t.warehouse_id] ?? {
            warehouseId: t.warehouse_id,
            siteId: t.site_id,
            history: [],
          };
          const sample: LiveTelemetrySample = {
            ts: t.timestamp,
            temperature_c: t.temperature_c,
            humidity_pct: t.humidity_pct,
            door_open_seconds: t.door_open_seconds,
            hopper_level_pct: t.hopper_level_pct,
            is_late: t.is_late,
          };
          return {
            ...prev,
            [t.warehouse_id]: {
              ...existing,
              siteId: t.site_id,
              temperatureC: t.temperature_c ?? existing.temperatureC,
              humidityPct: t.humidity_pct ?? existing.humidityPct,
              doorOpenSeconds: t.door_open_seconds ?? existing.doorOpenSeconds,
              hopperLevelPct: t.hopper_level_pct ?? existing.hopperLevelPct,
              lastDeviceId: t.device_id,
              lastTimestamp: t.timestamp,
              history: [...existing.history.slice(-29), sample],
            },
          };
        });
      } else if (evt.event === WS_EVENT_NAMES.DEVICE_STATUS) {
        setDeviceStatuses((prev) => ({
          ...prev,
          [evt.device_id]: {
            status: evt.status,
            timestamp: evt.timestamp,
            siteId: evt.site_id,
          },
        }));
        void queryClient.invalidateQueries({ queryKey: ['sites'] });
      } else if (evt.event === WS_EVENT_NAMES.ALERT_TRIGGERED) {
        const nextAlert: FeedAlertItem = {
          id: evt.alert_id,
          siteId: evt.site_id,
          warehouseId: evt.warehouse_id ?? null,
          deviceId: evt.device_id ?? null,
          ruleCode: evt.rule_code,
          severity: evt.severity,
          title: evt.title,
          message: evt.message,
          timestamp: evt.timestamp,
          source: 'REALTIME',
          acknowledged: false,
        };
        setAlerts((prev) => [nextAlert, ...prev.filter((a) => a.id !== nextAlert.id)].slice(0, 60));
        pushToast({
          tone: evt.severity === 'CRITICA' ? 'error' : 'warning',
          title: evt.title,
          description: `${evt.rule_code} · ${evt.message}`,
        });
        void queryClient.invalidateQueries({ queryKey: ['erp-batches'] });
        void queryClient.invalidateQueries({ queryKey: ['scm-reorders'] });
        void queryClient.invalidateQueries({ queryKey: ['dashboard-kpis'] });
        void queryClient.invalidateQueries({ queryKey: ['dashboard-shrinkage'] });
      } else if (evt.event === WS_EVENT_NAMES.ALERT_ACKNOWLEDGED) {
        setAlerts((prev) =>
          prev.map((a) =>
            a.id === evt.alert_id ? { ...a, acknowledged: true } : a,
          ),
        );
        void queryClient.invalidateQueries({ queryKey: ['dashboard-shrinkage'] });
      } else if (evt.event === WS_EVENT_NAMES.BIOMETRIC_EVENT) {
        setVaultStates((prev) => {
          const existing = prev[evt.warehouse_id] ?? {
            warehouseId: evt.warehouse_id,
            siteId: evt.site_id,
            history: [],
          };
          return {
            ...prev,
            [evt.warehouse_id]: {
              ...existing,
              lastBiometric: evt,
              dispatchBlockedLive: evt.dispatch_blocked,
              lastTimestamp: evt.timestamp,
            },
          };
        });
        if (evt.event_type === 'FINGERPRINT_DENIED' || evt.event_type === 'TAMPER' || evt.dispatch_blocked) {
          const bioAlert: FeedAlertItem = {
            id: `bio-${evt.device_id}-${evt.timestamp}`,
            siteId: evt.site_id,
            warehouseId: evt.warehouse_id,
            deviceId: evt.device_id,
            ruleCode: 'R-BIO-02',
            severity: evt.dispatch_blocked ? 'CRITICA' : 'ALTA',
            title: evt.dispatch_blocked
              ? `Despacho bloqueado en ${evt.warehouse_id}`
              : `Intento biométrico denegado (${evt.consecutive_failures})`,
            message: `Terminal ${evt.device_id} · evento ${evt.event_type}`,
            timestamp: evt.timestamp,
            source: 'REALTIME',
            acknowledged: false,
          };
          setAlerts((prev) => [bioAlert, ...prev].slice(0, 60));
          pushToast({
            tone: 'error',
            title: bioAlert.title,
            description: bioAlert.message,
          });
        }
        void queryClient.invalidateQueries({ queryKey: ['sites'] });
        void queryClient.invalidateQueries({ queryKey: ['dashboard-kpis'] });
      } else if (evt.event === WS_EVENT_NAMES.APPROVAL_UPDATED) {
        setLastApprovalUpdate(evt);
        pushToast({
          tone: evt.status === 'APROBADA' ? 'success' : 'warning',
          title: `Solicitud ${evt.approval_id}: ${evt.status}`,
          description:
            evt.verification_method === 'BIOMETRIC_PHYSICAL'
              ? `Firma biométrica verificada${evt.decided_by ? ` por ${evt.decided_by}` : ''}`
              : evt.decided_by
                ? `Decisión registrada por ${evt.decided_by}`
                : undefined,
        });
        void queryClient.invalidateQueries({ queryKey: ['approvals'] });
        void queryClient.invalidateQueries({ queryKey: ['scm-pos'] });
        void queryClient.invalidateQueries({ queryKey: ['erp-batches'] });
      }
    },
    [pushToast, queryClient],
  );

  // Hidrata alertas persistentes desde GET /api/v1/alerts (todos los roles autenticados)
  // con respaldo silencioso a shrinkage/biometric-alerts si el backend es anterior a PR #6.
  const hydrateAlerts = useCallback(async () => {
    if (!accessToken || !user) return;
    const siteParam = user.siteId ?? undefined;

    try {
      const res = await fetchAlerts({ site_id: siteParam, limit: 50 });
      const items: FeedAlertItem[] = (res.items ?? []).map((a) => ({
        id: a.id,
        siteId: a.siteId,
        warehouseId: a.warehouseId,
        deviceId: a.deviceId,
        ruleCode: a.ruleCode,
        severity: a.severity,
        title: a.title,
        message: a.message,
        timestamp: a.createdAt,
        source: 'HYDRATED',
        acknowledged: a.status !== 'ACTIVA',
      }));
      setAlerts((prev) => {
        const byId = new Map<string, FeedAlertItem>();
        for (const item of [...items, ...prev]) {
          const existing = byId.get(item.id);
          if (!existing) byId.set(item.id, item);
          else if (item.acknowledged) byId.set(item.id, { ...existing, acknowledged: true });
        }
        return Array.from(byId.values())
          .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
          .slice(0, 60);
      });
      return;
    } catch (err) {
      if (!(err instanceof ApiError) || (err.statusCode !== 404 && err.statusCode !== 501)) {
        return;
      }
    }

    if (!canHydrateAlerts(user.role)) return;
    const [shrinkageRes, bioRes] = await Promise.allSettled([
      fetchShrinkageDrilldown(siteParam),
      fetchAiBiometricAlerts(siteParam),
    ]);

    const merged: FeedAlertItem[] = [];
    if (shrinkageRes.status === 'fulfilled') {
      for (const a of shrinkageRes.value.correlatedIotAlerts ?? []) {
        merged.push({
          id: a.id,
          siteId: a.siteId,
          warehouseId: a.warehouseId,
          deviceId: a.deviceId,
          ruleCode: a.ruleCode,
          severity: a.severity,
          title: a.title,
          message: a.message,
          timestamp: a.createdAt,
          source: 'HYDRATED',
          acknowledged: a.status !== 'ACTIVA',
        });
      }
    }
    if (bioRes.status === 'fulfilled') {
      for (const a of bioRes.value.data ?? []) {
        merged.push({
          id: a.id,
          siteId: a.siteId,
          warehouseId: a.warehouseId,
          deviceId: a.deviceId,
          ruleCode: a.ruleCode,
          severity: a.severity,
          title: a.title,
          message: a.message,
          timestamp: a.createdAt,
          source: 'HYDRATED',
          acknowledged: a.status !== 'ACTIVA',
        });
      }
    }
    if (merged.length > 0) {
      setAlerts((prev) => {
        const byId = new Map<string, FeedAlertItem>();
        for (const item of [...prev, ...merged]) {
          if (!byId.has(item.id)) byId.set(item.id, item);
        }
        return Array.from(byId.values())
          .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
          .slice(0, 60);
      });
    }
  }, [accessToken, user]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void hydrateAlerts();
    }, 0);
    return () => window.clearTimeout(t);
  }, [hydrateAlerts]);

  // Conexión Socket.IO con fallback automático a SSE usando fetch() + Authorization header
  useEffect(() => {
    if (!accessToken) {
      socketRef.current?.disconnect();
      socketRef.current = null;
      sseAbortRef.current?.abort();
      sseAbortRef.current = null;
      return;
    }

    let cancelled = false;
    let sseStarted = false;

    const startSseFallback = async () => {
      if (cancelled || sseStarted) return;
      sseStarted = true;
      sseAbortRef.current?.abort();
      const controller = new AbortController();
      sseAbortRef.current = controller;
      setMode('RECONNECTING');

      try {
        const res = await fetch(`${APP_CONFIG.apiUrl}/realtime/stream`, {
          method: 'GET',
          headers: { Authorization: `Bearer ${accessToken}`, Accept: 'text/event-stream' },
          signal: controller.signal,
        });
        if (!res.ok || !res.body) {
          if (!cancelled) setMode('DISCONNECTED');
          return;
        }
        if (!cancelled) setMode('SSE_FALLBACK');
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (!cancelled) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split(/\r?\n\r?\n/);
          buffer = frames.pop() ?? '';
          for (const frame of frames) {
            const lines = frame.split(/\r?\n/);
            let dataText = '';
            for (const line of lines) {
              if (line.startsWith('data:')) {
                dataText += line.slice(5).trim();
              }
            }
            if (!dataText) continue;
            try {
              const json = JSON.parse(dataText);
              processEvent(json);
            } catch {
              // ignore heartbeat/malformed chunks
            }
          }
        }
      } catch {
        if (!cancelled) setMode('RECONNECTING');
      } finally {
        sseStarted = false;
      }
    };

    const socket = io(`${APP_CONFIG.wsUrl}/realtime`, {
      auth: { token: accessToken },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1200,
      reconnectionDelayMax: 8000,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      if (cancelled) return;
      sseAbortRef.current?.abort();
      sseAbortRef.current = null;
      setMode('WS_LIVE');
    });

    socket.on('disconnect', () => {
      if (!cancelled) setMode('RECONNECTING');
    });

    socket.on('connect_error', () => {
      if (!cancelled) {
        void startSseFallback();
      }
    });

    for (const eventName of Object.values(WS_EVENT_NAMES)) {
      socket.on(eventName, (payload: unknown) => {
        if (typeof payload === 'object' && payload !== null) {
          processEvent({ event: eventName, ...(payload as Record<string, unknown>) });
        }
      });
    }

    return () => {
      cancelled = true;
      socket.disconnect();
      socketRef.current = null;
      sseAbortRef.current?.abort();
      sseAbortRef.current = null;
    };
  }, [accessToken, processEvent]);

  const acknowledgeAlertLocal = useCallback((id: string) => {
    setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, acknowledged: true } : a)));
  }, []);

  const acknowledgeAlert = useCallback(
    async (id: string) => {
      try {
        await acknowledgeAlertRequest(id);
        acknowledgeAlertLocal(id);
        pushToast({
          tone: 'success',
          title: 'Alerta reconocida',
          description: 'Estado sincronizado en tiempo real con todas las sesiones activas.',
        });
        void queryClient.invalidateQueries({ queryKey: ['dashboard-shrinkage'] });
      } catch (err) {
        if (err instanceof ApiError && err.statusCode === 404) {
          acknowledgeAlertLocal(id);
          return;
        }
        pushToast({
          tone: 'error',
          title: 'No se pudo reconocer la alerta',
          description: err instanceof ApiError ? err.message : 'Error de red',
          traceId: err instanceof ApiError ? err.trace_id : undefined,
        });
      }
    },
    [acknowledgeAlertLocal, pushToast, queryClient],
  );

  const injectDiagnosticEvent = useCallback(
    (evt: WsEvent) => {
      processEvent(evt);
    },
    [processEvent],
  );

  const clearEventsLog = useCallback(() => {
    setEventsLog([]);
  }, []);

  const effectiveMode: ConnectionMode = accessToken ? mode : 'DISCONNECTED';

  return (
    <RealtimeContext
      value={{
        mode: effectiveMode,
        vaultStates,
        deviceStatuses,
        eventsLog,
        alerts,
        lastApprovalUpdate,
        acknowledgeAlert,
        acknowledgeAlertLocal,
        injectDiagnosticEvent,
        clearEventsLog,
        hydrateAlerts,
      }}
    >
      {children}
    </RealtimeContext>
  );
}

export function useRealtime() {
  const ctx = useContext(RealtimeContext);
  if (!ctx) throw new Error('useRealtime debe usarse dentro de RealtimeProvider');
  return ctx;
}
