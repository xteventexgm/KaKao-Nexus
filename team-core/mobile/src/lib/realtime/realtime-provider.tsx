import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { io, type Socket } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';
import { getWsOrigin } from '@/lib/api/client';
import { alertsApi } from '@/lib/api/endpoints';
import { getAcknowledgedAlertIds, saveAcknowledgedAlertIds } from '@/lib/api/preferences';
import type { AlertSeverity, VerificationMethod } from '@/lib/api/types';
import { canAcknowledgeAlert, canHydrateBackendAlerts, type SiteId } from '@/lib/rbac/permissions';
import { hapticError, hapticSuccess, hapticWarning } from '@/lib/haptics';
import { useAuth } from '@/modules/auth/auth-context';
import {
  AlertAcknowledgedWsEventSchema,
  AlertTriggeredEventSchema,
  ApprovalUpdatedWsEventSchema,
  BiometricWsEventSchema,
  DeviceStatusWsEventSchema,
  TelemetryUpdatedEventSchema,
  WS_EVENT_NAMES,
} from './ws-schemas';

export type RealtimeAlertCategory = 'CLIMA' | 'BIOMETRIA' | 'OPERACION';

export interface LiveAlertItem {
  id: string;
  ruleCode: string;
  category: RealtimeAlertCategory;
  siteId: SiteId;
  warehouseId?: string;
  deviceId?: string;
  severity: AlertSeverity;
  title: string;
  message: string;
  timestamp: string;
  source: 'WS' | 'BACKEND';
  acknowledged: boolean;
  syncedWithBackend?: boolean;
}

export interface LiveWarehouseTelemetry {
  warehouseId: string;
  siteId: SiteId;
  deviceId: string;
  temperatureC?: number;
  humidityPct?: number;
  doorOpenSeconds?: number;
  hopperLevelPct?: number;
  isLate: boolean;
  timestamp: string;
}

export interface LiveApprovalOverride {
  approvalId: string;
  status: 'PENDIENTE' | 'APROBADA' | 'RECHAZADA';
  verificationMethod?: VerificationMethod;
  decidedBy?: string;
  decidedAt?: string;
}

export interface BannerNotification {
  id: string;
  title: string;
  message: string;
  severity: AlertSeverity;
}

interface RealtimeContextValue {
  connectionState: 'connected' | 'connecting' | 'disconnected';
  alerts: LiveAlertItem[];
  unacknowledgedCount: number;
  telemetryByWarehouse: Record<string, LiveWarehouseTelemetry>;
  deviceStatusById: Record<string, 'online' | 'offline'>;
  dispatchBlockedByWarehouse: Record<string, boolean>;
  approvalUpdates: Record<string, LiveApprovalOverride>;
  activeBanner: BannerNotification | null;
  dismissBanner: () => void;
  acknowledgeAlert: (id: string) => void;
  refreshAlerts: () => Promise<void>;
  isHydratingAlerts: boolean;
}

const RealtimeContext = createContext<RealtimeContextValue | null>(null);

function categorizeRule(ruleCode: string): RealtimeAlertCategory {
  if (ruleCode.startsWith('R-BIO')) return 'BIOMETRIA';
  if (ruleCode.startsWith('R-CLIM')) return 'CLIMA';
  return 'OPERACION';
}

export function RealtimeProvider({ children }: { children: React.ReactNode }) {
  const { user, accessToken } = useAuth();
  const queryClient = useQueryClient();

  const [connectionState, setConnectionState] = useState<'connected' | 'connecting' | 'disconnected'>('disconnected');
  const [alerts, setAlerts] = useState<LiveAlertItem[]>([]);
  const [ackIds, setAckIds] = useState<Set<string>>(new Set());
  const [telemetryByWarehouse, setTelemetryByWarehouse] = useState<Record<string, LiveWarehouseTelemetry>>({});
  const [deviceStatusById, setDeviceStatusById] = useState<Record<string, 'online' | 'offline'>>({});
  const [dispatchBlockedByWarehouse, setDispatchBlockedByWarehouse] = useState<Record<string, boolean>>({});
  const [approvalUpdates, setApprovalUpdates] = useState<Record<string, LiveApprovalOverride>>({});
  const [activeBanner, setActiveBanner] = useState<BannerNotification | null>(null);
  const [isHydratingAlerts, setIsHydratingAlerts] = useState(false);

  const socketRef = useRef<Socket | null>(null);
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);

  const showBanner = useCallback((banner: BannerNotification) => {
    setActiveBanner(banner);
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = setTimeout(() => setActiveBanner(null), 5500);
  }, []);

  const dismissBanner = useCallback(() => {
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    setActiveBanner(null);
  }, []);

  // Load persisted local acknowledgements
  useEffect(() => {
    getAcknowledgedAlertIds()
      .then((ids) => setAckIds(new Set(ids)))
      .catch(() => undefined);
  }, []);

  const refreshAlerts = useCallback(async () => {
    if (!user || !canHydrateBackendAlerts(user.role)) return;
    setIsHydratingAlerts(true);
    try {
      const response = await alertsApi.list({
        site_id: user.siteId ?? undefined,
        limit: 100,
      });

      const merged = new Map<string, LiveAlertItem>();
      for (const a of response.items ?? []) {
        const isAck = a.status !== 'ACTIVA';
        merged.set(a.id, {
          id: a.id,
          ruleCode: a.ruleCode,
          category: categorizeRule(a.ruleCode),
          siteId: a.siteId,
          warehouseId: a.warehouseId ?? undefined,
          deviceId: a.deviceId ?? undefined,
          severity: a.severity,
          title: a.title,
          message: a.message,
          timestamp: a.createdAt,
          source: 'BACKEND',
          acknowledged: isAck,
          syncedWithBackend: isAck,
        });
      }

      setAlerts((prev) => {
        const nextMap = new Map<string, LiveAlertItem>();
        for (const item of prev) {
          if (item.source === 'WS' && !merged.has(item.id)) {
            nextMap.set(item.id, item);
          }
        }
        for (const [id, item] of merged.entries()) {
          nextMap.set(id, item);
        }
        return Array.from(nextMap.values()).sort(
          (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
        );
      });
    } catch {
      // Mantener estado actual en memoria si el backend no responde temporalmente
    } finally {
      setIsHydratingAlerts(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setAlerts([]);
      setTelemetryByWarehouse({});
      setDeviceStatusById({});
      setDispatchBlockedByWarehouse({});
      setApprovalUpdates({});
      return;
    }
    refreshAlerts().catch(() => undefined);
  }, [user, refreshAlerts]);

  const acknowledgeAlert = useCallback(
    (id: string) => {
      // Actualización optimista inmediata
      setAlerts((prev) =>
        prev.map((item) => (item.id === id ? { ...item, acknowledged: true } : item)),
      );
      setAckIds((prev) => {
        const next = new Set(prev);
        next.add(id);
        saveAcknowledgedAlertIds(Array.from(next)).catch(() => undefined);
        return next;
      });

      // Sincronizar con backend cuando el rol tiene permiso y el ID no es sintético
      if (user && canAcknowledgeAlert(user.role) && !id.startsWith('bio-')) {
        alertsApi
          .acknowledge(id)
          .then(() => {
            setAlerts((prev) =>
              prev.map((item) =>
                item.id === id
                  ? { ...item, acknowledged: true, syncedWithBackend: true }
                  : item,
              ),
            );
          })
          .catch(() => {
            // Mantiene el reconocimiento local optimista si el backend falla temporalmente
          });
      }
    },
    [user],
  );

  // Socket.IO connection tied to auth + AppState foreground/background lifecycle
  useEffect(() => {
    if (!user || !accessToken) {
      socketRef.current?.disconnect();
      socketRef.current = null;
      setConnectionState('disconnected');
      return;
    }

    let cancelled = false;

    const connectSocket = async () => {
      const wsOrigin = await getWsOrigin();
      if (cancelled) return;

      socketRef.current?.disconnect();
      setConnectionState('connecting');

      const socket = io(`${wsOrigin}/realtime`, {
        auth: { token: accessToken },
        transports: ['websocket'],
        reconnection: true,
        reconnectionAttempts: 12,
        reconnectionDelay: 1500,
        reconnectionDelayMax: 10000,
      });

      socketRef.current = socket;

      socket.on('connect', () => {
        if (!cancelled) setConnectionState('connected');
      });

      socket.on('disconnect', () => {
        if (!cancelled) setConnectionState('disconnected');
      });

      socket.on('connect_error', () => {
        if (!cancelled) setConnectionState('disconnected');
      });

      socket.on(WS_EVENT_NAMES.TELEMETRY_UPDATED, (raw: unknown) => {
        const parsed = TelemetryUpdatedEventSchema.safeParse(raw);
        if (!parsed.success) return;
        const evt = parsed.data;
        setTelemetryByWarehouse((prev) => ({
          ...prev,
          [evt.warehouse_id]: {
            warehouseId: evt.warehouse_id,
            siteId: evt.site_id,
            deviceId: evt.device_id,
            temperatureC: evt.temperature_c,
            humidityPct: evt.humidity_pct,
            doorOpenSeconds: evt.door_open_seconds,
            hopperLevelPct: evt.hopper_level_pct,
            isLate: evt.is_late,
            timestamp: evt.timestamp,
          },
        }));
        setDeviceStatusById((prev) => ({ ...prev, [evt.device_id]: 'online' }));
      });

      socket.on(WS_EVENT_NAMES.DEVICE_STATUS, (raw: unknown) => {
        const parsed = DeviceStatusWsEventSchema.safeParse(raw);
        if (!parsed.success) return;
        setDeviceStatusById((prev) => ({
          ...prev,
          [parsed.data.device_id]: parsed.data.status,
        }));
      });

      socket.on(WS_EVENT_NAMES.ALERT_TRIGGERED, (raw: unknown) => {
        const parsed = AlertTriggeredEventSchema.safeParse(raw);
        if (!parsed.success) return;
        const evt = parsed.data;
        const alertItem: LiveAlertItem = {
          id: evt.alert_id,
          ruleCode: evt.rule_code,
          category: categorizeRule(evt.rule_code),
          siteId: evt.site_id,
          warehouseId: evt.warehouse_id,
          deviceId: evt.device_id,
          severity: evt.severity,
          title: evt.title,
          message: evt.message,
          timestamp: evt.timestamp,
          source: 'WS',
          acknowledged: false,
        };
        setAlerts((prev) => [alertItem, ...prev.filter((i) => i.id !== alertItem.id)].slice(0, 120));
        if (evt.severity === 'CRITICA') {
          hapticError();
        } else {
          hapticWarning();
        }
        showBanner({
          id: evt.alert_id,
          title: evt.title,
          message: evt.message,
          severity: evt.severity,
        });
        queryClient.invalidateQueries({ queryKey: ['sites'] }).catch(() => undefined);
        queryClient.invalidateQueries({ queryKey: ['dashboard-kpis'] }).catch(() => undefined);
      });

      socket.on(WS_EVENT_NAMES.ALERT_ACKNOWLEDGED, (raw: unknown) => {
        const parsed = AlertAcknowledgedWsEventSchema.safeParse(raw);
        if (!parsed.success) return;
        const evt = parsed.data;
        setAlerts((prev) =>
          prev.map((item) =>
            item.id === evt.alert_id
              ? { ...item, acknowledged: true, syncedWithBackend: true }
              : item,
          ),
        );
      });

      socket.on(WS_EVENT_NAMES.BIOMETRIC_EVENT, (raw: unknown) => {
        const parsed = BiometricWsEventSchema.safeParse(raw);
        if (!parsed.success) return;
        const evt = parsed.data;
        setDispatchBlockedByWarehouse((prev) => ({
          ...prev,
          [evt.warehouse_id]: evt.dispatch_blocked,
        }));

        const isAlert = evt.event_type !== 'FINGERPRINT_MATCH' || evt.dispatch_blocked;
        if (isAlert) {
          const alertId = `bio-${evt.device_id}-${evt.timestamp}`;
          const title = evt.dispatch_blocked
            ? `Despacho bloqueado en ${evt.warehouse_id}`
            : `Evento biométrico ${evt.event_type}`;
          const message = `Lector ${evt.device_id}: ${evt.consecutive_failures} fallos consecutivos.`;
          setAlerts((prev) =>
            [
              {
                id: alertId,
                ruleCode: 'R-BIO-02',
                category: 'BIOMETRIA' as const,
                siteId: evt.site_id,
                warehouseId: evt.warehouse_id,
                deviceId: evt.device_id,
                severity: (evt.dispatch_blocked ? 'CRITICA' : 'ALTA') as AlertSeverity,
                title,
                message,
                timestamp: evt.timestamp,
                source: 'WS' as const,
                acknowledged: false,
              },
              ...prev.filter((i) => i.id !== alertId),
            ].slice(0, 120),
          );
          if (evt.dispatch_blocked) {
            hapticError();
            showBanner({ id: alertId, title, message, severity: 'CRITICA' });
          } else {
            hapticWarning();
          }
          queryClient.invalidateQueries({ queryKey: ['sites'] }).catch(() => undefined);
        }
      });

      socket.on(WS_EVENT_NAMES.APPROVAL_UPDATED, (raw: unknown) => {
        const parsed = ApprovalUpdatedWsEventSchema.safeParse(raw);
        if (!parsed.success) return;
        const evt = parsed.data;
        setApprovalUpdates((prev) => ({
          ...prev,
          [evt.approval_id]: {
            approvalId: evt.approval_id,
            status: evt.status,
            verificationMethod: evt.verification_method,
            decidedBy: evt.decided_by,
            decidedAt: evt.decided_at,
          },
        }));
        if (evt.verification_method === 'BIOMETRIC_PHYSICAL' && evt.status === 'APROBADA') {
          hapticSuccess();
          showBanner({
            id: `apr-${evt.approval_id}`,
            title: 'Aprobada con huella física',
            message: `${evt.approval_id} firmada en lector bio-01.`,
            severity: 'INFO',
          });
        }
        queryClient.invalidateQueries({ queryKey: ['approvals'] }).catch(() => undefined);
        queryClient.invalidateQueries({ queryKey: ['purchase-orders'] }).catch(() => undefined);
      });
    };

    connectSocket().catch(() => setConnectionState('disconnected'));

    const sub = AppState.addEventListener('change', (nextState) => {
      const prev = appStateRef.current;
      appStateRef.current = nextState;

      if (nextState.match(/inactive|background/)) {
        socketRef.current?.disconnect();
        setConnectionState('disconnected');
      } else if (prev.match(/inactive|background/) && nextState === 'active') {
        connectSocket().catch(() => setConnectionState('disconnected'));
        queryClient.invalidateQueries({ queryKey: ['sites'] }).catch(() => undefined);
        queryClient.invalidateQueries({ queryKey: ['approvals'] }).catch(() => undefined);
      }
    });

    return () => {
      cancelled = true;
      sub.remove();
      socketRef.current?.disconnect();
      socketRef.current = null;
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    };
  }, [user, accessToken, queryClient, showBanner]);

  const enrichedAlerts = useMemo(
    () =>
      alerts.map((item) => ({
        ...item,
        acknowledged: item.acknowledged || ackIds.has(item.id),
      })),
    [alerts, ackIds],
  );

  const unacknowledgedCount = useMemo(
    () => enrichedAlerts.reduce((acc, item) => (item.acknowledged ? acc : acc + 1), 0),
    [enrichedAlerts],
  );

  const value = useMemo<RealtimeContextValue>(
    () => ({
      connectionState,
      alerts: enrichedAlerts,
      unacknowledgedCount,
      telemetryByWarehouse,
      deviceStatusById,
      dispatchBlockedByWarehouse,
      approvalUpdates,
      activeBanner,
      dismissBanner,
      acknowledgeAlert,
      refreshAlerts,
      isHydratingAlerts,
    }),
    [
      connectionState,
      enrichedAlerts,
      unacknowledgedCount,
      telemetryByWarehouse,
      deviceStatusById,
      dispatchBlockedByWarehouse,
      approvalUpdates,
      activeBanner,
      dismissBanner,
      acknowledgeAlert,
      refreshAlerts,
      isHydratingAlerts,
    ],
  );

  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

export function useRealtime(): RealtimeContextValue {
  const ctx = useContext(RealtimeContext);
  if (!ctx) {
    throw new Error('useRealtime debe usarse dentro de RealtimeProvider');
  }
  return ctx;
}
