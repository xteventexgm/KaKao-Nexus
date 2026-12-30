'use client';

import { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Line, LineChart, ResponsiveContainer, Tooltip, YAxis } from 'recharts';
import { Box, Check, Layers, ShieldAlert, Unlock, Wifi } from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-provider';
import { useRealtime } from '@/lib/realtime/realtime-provider';
import { fetchSites, unblockWarehouseDispatch } from '@/lib/api/sites';
import { fetchBatches } from '@/lib/api/erp';
import { canAcknowledgeAlert, canUnblockDispatch } from '@/lib/rbac/permissions';
import { ApiError } from '@/lib/api/client';
import { useToast } from '@/components/ui/toast';
import { Badge, Button, PageHeading, Panel, PanelHeader } from '@/components/ui/primitives';
import { Drawer, EmptyState, ErrorBanner, Skeleton } from '@/components/ui/overlays';
import { ThreeErrorBoundary } from '@/components/three/three-error-boundary';
import type { TwinVaultNode3D } from '@/components/three/vault-twin-3d-canvas';
import type { AlertSeverity, WarehouseItem } from '@/types/api';

const VaultTwin3DCanvas = dynamic(
  () => import('@/components/three/vault-twin-3d-canvas').then((m) => m.VaultTwin3DCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[460px] items-center justify-center border border-[var(--border-hairline)] bg-[#120D0A] text-xs text-[#A69584]">
        Inicializando motor 3D de bóvedas...
      </div>
    ),
  },
);

const SVG_COORDS: Record<string, { x: number; y: number; w: number; h: number }> = {
  'BOD-MCH-A': { x: 40, y: 80, w: 210, h: 150 },
  'BOD-MCH-B': { x: 40, y: 252, w: 210, h: 120 },
  'BOD-GYE-PT': { x: 355, y: 80, w: 210, h: 150 },
  'BOD-GYE-TL': { x: 355, y: 252, w: 210, h: 120 },
  'BOD-UIO-BQ': { x: 670, y: 120, w: 210, h: 190 },
};

export function TwinView({ compact = false }: { compact?: boolean }) {
  const { user } = useAuth();
  const {
    mode: wsMode,
    vaultStates,
    deviceStatuses,
    alerts,
    eventsLog,
    acknowledgeAlert,
    injectDiagnosticEvent,
    clearEventsLog,
  } = useRealtime();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const [viewMode, setViewMode] = useState<'2D' | '3D'>('2D');
  const [selectedVaultId, setSelectedVaultId] = useState<string | null>(null);
  const [severityFilter, setSeverityFilter] = useState<AlertSeverity | 'ALL'>('ALL');

  const sitesQuery = useQuery({
    queryKey: ['sites'],
    queryFn: fetchSites,
    enabled: Boolean(user),
  });

  const batchesQuery = useQuery({
    queryKey: ['erp-batches'],
    queryFn: fetchBatches,
    enabled: Boolean(user),
  });

  const unblockMutation = useMutation({
    mutationFn: (warehouseId: string) => unblockWarehouseDispatch(warehouseId),
    onSuccess: (updated) => {
      pushToast({
        tone: 'success',
        title: `Despacho liberado en ${updated.id}`,
        description: 'La bóveda vuelve a permitir salidas de inventario.',
      });
      void queryClient.invalidateQueries({ queryKey: ['sites'] });
    },
    onError: (err) => {
      pushToast({
        tone: 'error',
        title: 'No se pudo desbloquear la bóveda',
        description: err instanceof ApiError ? err.message : 'Error inesperado',
        traceId: err instanceof ApiError ? err.trace_id : undefined,
      });
    },
  });

  const allWarehouses = useMemo(() => {
    const list: WarehouseItem[] = [];
    for (const s of sitesQuery.data ?? []) {
      for (const w of s.warehouses ?? []) {
        list.push(w);
      }
    }
    return list;
  }, [sitesQuery.data]);

  const enrichedVaults: Array<TwinVaultNode3D & { raw: WarehouseItem }> = useMemo(() => {
    return allWarehouses.map((w) => {
      const live = vaultStates[w.id];
      const tempMax = Number(w.tempMaxC) || 22;
      const humMax = Number(w.humidityMaxPct) || 65;
      const blocked = Boolean(w.dispatchBlocked || live?.dispatchBlockedLive);
      const hasQuarantinedBatch = (batchesQuery.data ?? []).some(
        (b) =>
          b.status === 'CUARENTENA_CALIDAD' &&
          b.inventoryStocks.some((s) => s.warehouseId === w.id),
      );
      const tempHigh = live?.temperatureC !== undefined && live.temperatureC > tempMax;
      const humHigh = live?.humidityPct !== undefined && live.humidityPct > humMax;
      const hopperLow = live?.hopperLevelPct !== undefined && live.hopperLevelPct < 20;
      const doorLong = live?.doorOpenSeconds !== undefined && live.doorOpenSeconds > 120;

      const status: TwinVaultNode3D['status'] =
        blocked || hasQuarantinedBatch || (live?.temperatureC !== undefined && live.temperatureC > tempMax + 2)
          ? 'CRITICAL'
          : tempHigh || humHigh || hopperLow || doorLong
            ? 'WARNING'
            : 'OPTIMAL';

      return {
        raw: w,
        id: w.id,
        siteId: w.siteId,
        name: w.name,
        type: w.type,
        status,
        temperatureC: live?.temperatureC,
        humidityPct: live?.humidityPct,
        hopperLevelPct: live?.hopperLevelPct,
        doorOpen: Boolean(live?.doorOpenSeconds && live.doorOpenSeconds > 0),
        dispatchBlocked: blocked,
        hasBio01: (w.iotDevices ?? []).some((d) => d.id === 'bio-01'),
      };
    });
  }, [allWarehouses, vaultStates, batchesQuery.data]);

  const selectedVault = enrichedVaults.find((v) => v.id === selectedVaultId) ?? null;
  const selectedVaultBatches = useMemo(() => {
    if (!selectedVault) return [];
    return (batchesQuery.data ?? []).filter((b) =>
      b.inventoryStocks.some((st) => st.warehouseId === selectedVault.id),
    );
  }, [batchesQuery.data, selectedVault]);

  const filteredAlerts = useMemo(() => {
    if (severityFilter === 'ALL') return alerts;
    return alerts.filter((a) => a.severity === severityFilter);
  }, [alerts, severityFilter]);

  return (
    <div className="space-y-6">
      {!compact ? (
        <PageHeading
          title="Digital Twin Dual 2D y 3D"
          subtitle="Supervisión en vivo de 3 sedes, 5 bóvedas climatizadas y 7 dispositivos IoT (incluyendo lector biométrico físico bio-01)."
          actions={
            <div className="inline-flex rounded-sm border border-[var(--border-strong)] bg-[var(--surface-panel)] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('2D')}
                className={`inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                  viewMode === '2D'
                    ? 'bg-[var(--accent-aurea)] text-[#120D0A]'
                    : 'text-[var(--ink-ash)] hover:text-[var(--ink-parchment)]'
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                Plano 2D SVG
              </button>
              <button
                type="button"
                onClick={() => setViewMode('3D')}
                className={`inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                  viewMode === '3D'
                    ? 'bg-[var(--accent-aurea)] text-[#120D0A]'
                    : 'text-[var(--ink-ash)] hover:text-[var(--ink-parchment)]'
                }`}
              >
                <Box className="h-3.5 w-3.5" />
                Gemelo 3D
              </button>
            </div>
          }
        />
      ) : (
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-[var(--ink-ash)]">
            Vista interactiva en vivo ({wsMode})
          </p>
          <div className="inline-flex rounded-sm border border-[var(--border-strong)] bg-[var(--surface-panel)] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('2D')}
              className={`rounded-sm px-2.5 py-1 text-xs cursor-pointer ${
                viewMode === '2D' ? 'bg-[var(--accent-aurea)] text-[#120D0A] font-semibold' : 'text-[var(--ink-ash)]'
              }`}
            >
              2D SVG
            </button>
            <button
              type="button"
              onClick={() => setViewMode('3D')}
              className={`rounded-sm px-2.5 py-1 text-xs cursor-pointer ${
                viewMode === '3D' ? 'bg-[var(--accent-aurea)] text-[#120D0A] font-semibold' : 'text-[var(--ink-ash)]'
              }`}
            >
              3D
            </button>
          </div>
        </div>
      )}

      {sitesQuery.isError ? (
        <ErrorBanner
          title="Error cargando topología de sedes y bóvedas"
          message={sitesQuery.error instanceof ApiError ? sitesQuery.error.message : 'Verifica backend :4000'}
          traceId={sitesQuery.error instanceof ApiError ? sitesQuery.error.trace_id : undefined}
          onRetry={() => void sitesQuery.refetch()}
        />
      ) : null}

      {sitesQuery.isLoading ? (
        <Skeleton className="h-[460px] w-full" />
      ) : viewMode === '3D' ? (
        <ThreeErrorBoundary
          fallback={
            <div className="border border-[var(--status-warning)]/45 bg-[var(--status-warning-soft)] p-5 text-sm rounded-sm">
              WebGL no disponible; mostrando recomendación de cambio al Plano 2D SVG.
            </div>
          }
        >
          <VaultTwin3DCanvas
            vaults={enrichedVaults}
            selectedId={selectedVaultId}
            onSelectVault={(id) => setSelectedVaultId(id)}
          />
        </ThreeErrorBoundary>
      ) : (
        <Panel className="overflow-hidden">
          <div className="overflow-x-auto bg-[#120D0A] p-4">
            <svg
              viewBox="0 0 920 420"
              className="w-full min-w-[700px] h-auto"
              role="img"
              aria-label="Plano arquitectónico 2D del corredor Machala Guayaquil Quito"
            >
              {/* Fondo sutil */}
              <defs>
                <pattern id="twinGrid" width="24" height="24" patternUnits="userSpaceOnUse">
                  <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#241B15" strokeWidth="0.7" />
                </pattern>
              </defs>
              <rect width="920" height="420" fill="url(#twinGrid)" />

              {/* Líneas corredor productivo */}
              <path d="M 250 155 L 355 155" stroke="#C99438" strokeWidth="2" strokeDasharray="5 4" opacity="0.65" />
              <path d="M 565 155 L 670 210" stroke="#C99438" strokeWidth="2" strokeDasharray="5 4" opacity="0.65" />

              {/* Títulos de sedes */}
              <text x="40" y="54" fill="#F4EDE2" fontSize="14" fontWeight="600">SEDE-MCH · Machala (Matriz)</text>
              <text x="355" y="54" fill="#F4EDE2" fontSize="14" fontWeight="600">SEDE-GYE · Guayaquil (Planta)</text>
              <text x="670" y="94" fill="#F4EDE2" fontSize="14" fontWeight="600">SEDE-UIO · Quito (Sierra)</text>

              {enrichedVaults.map((v) => {
                const pos = SVG_COORDS[v.id];
                if (!pos) return null;
                const color =
                  v.status === 'CRITICAL'
                    ? '#E35A5A'
                    : v.status === 'WARNING'
                      ? '#E89E36'
                      : '#3CD099';
                const isSelected = selectedVaultId === v.id;
                const fillBg =
                  v.status === 'CRITICAL'
                    ? 'rgba(227,90,90,0.14)'
                    : v.status === 'WARNING'
                      ? 'rgba(232,158,54,0.12)'
                      : 'rgba(60,208,153,0.08)';

                return (
                  <g
                    key={v.id}
                    onClick={() => setSelectedVaultId(v.id)}
                    className={`cursor-pointer ${v.status === 'CRITICAL' ? 'animate-vault-pulse' : ''}`}
                    role="button"
                    tabIndex={0}
                    aria-label={`Inspeccionar bóveda ${v.id} ${v.name}`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedVaultId(v.id);
                      }
                    }}
                  >
                    <rect
                      x={pos.x}
                      y={pos.y}
                      width={pos.w}
                      height={pos.h}
                      rx="4"
                      fill={fillBg}
                      stroke={isSelected ? '#C99438' : color}
                      strokeWidth={isSelected ? 2.8 : 1.5}
                    />
                    <text x={pos.x + 12} y={pos.y + 24} fill="#F4EDE2" fontSize="12" fontFamily="monospace" fontWeight="600">
                      {v.id}
                    </text>
                    <circle cx={pos.x + pos.w - 16} cy={pos.y + 19} r="5" fill={color} />
                    <text x={pos.x + 12} y={pos.y + 42} fill="#A69584" fontSize="10.5">
                      {v.name.slice(0, 26)}
                    </text>
                    <text x={pos.x + 12} y={pos.y + 72} fill="#F4EDE2" fontSize="16" fontFamily="monospace" fontWeight="600">
                      {v.temperatureC !== undefined ? `${v.temperatureC.toFixed(1)} °C` : '— °C'}
                    </text>
                    <text x={pos.x + 106} y={pos.y + 72} fill="#3CD099" fontSize="14" fontFamily="monospace">
                      {v.humidityPct !== undefined ? `${v.humidityPct.toFixed(0)}% HR` : '— HR'}
                    </text>

                    {v.id === 'BOD-GYE-TL' ? (
                      <text x={pos.x + 12} y={pos.y + 98} fill="#C99438" fontSize="11" fontFamily="monospace">
                        Tolva: {v.hopperLevelPct !== undefined ? `${v.hopperLevelPct.toFixed(0)}%` : 'Sin lectura'}
                      </text>
                    ) : null}

                    {v.hasBio01 ? (
                      <g>
                        <rect
                          x={pos.x + 12}
                          y={pos.y + pos.h - 32}
                          width="136"
                          height="20"
                          rx="2"
                          fill={v.dispatchBlocked ? '#E35A5A' : '#1B1410'}
                          stroke={v.dispatchBlocked ? '#E35A5A' : '#C99438'}
                          strokeWidth="1"
                        />
                        <text
                          x={pos.x + 20}
                          y={pos.y + pos.h - 18}
                          fill={v.dispatchBlocked ? '#FFFFFF' : '#C99438'}
                          fontSize="9.5"
                          fontFamily="monospace"
                          fontWeight="600"
                        >
                          {v.dispatchBlocked ? 'BLOQUEO R-BIO-02' : 'bio-01 FÍSICO'}
                        </text>
                      </g>
                    ) : null}

                    {v.status === 'CRITICAL' && !v.dispatchBlocked ? (
                      <text x={pos.x + 12} y={pos.y + pos.h - 14} fill="#E35A5A" fontSize="10" fontWeight="600">
                        CUARENTENA ACTIVA
                      </text>
                    ) : null}
                  </g>
                );
              })}
            </svg>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] px-4 py-2.5 text-xs text-[var(--ink-ash)]">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--status-optimal)]" /> Óptimo (16–22 °C / 50–65% HR)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--status-warning)]" /> Advertencia / Tolva baja
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--status-critical)]" /> Cuarentena / Bloqueo bio-01
              </span>
            </div>
            <span>Clic en una bóveda para abrir su inspector</span>
          </div>
        </Panel>
      )}

      {!compact ? (
        <div className="grid gap-5 xl:grid-cols-2">
          {/* Feed en vivo de alertas */}
          <Panel>
            <PanelHeader
              title="Alertas climáticas y biométricas"
              description="Alertas persistentes sincronizadas en tiempo real entre todas las sesiones activas."
              actions={
                <select
                  aria-label="Filtrar severidad"
                  value={severityFilter}
                  onChange={(e) => setSeverityFilter(e.target.value as AlertSeverity | 'ALL')}
                  className="h-8 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-2 text-xs text-[var(--ink-parchment)]"
                >
                  <option value="ALL">Todas</option>
                  <option value="CRITICA">CRITICA</option>
                  <option value="ALTA">ALTA</option>
                  <option value="MEDIA">MEDIA</option>
                  <option value="INFO">INFO</option>
                </select>
              }
            />
            <div className="p-4 max-h-[340px] overflow-y-auto space-y-2">
              {filteredAlerts.length === 0 ? (
                <EmptyState
                  title="Sin alertas activas en este momento"
                  description="Inyecta una excursión térmica R-CLIM-01 o 3 huellas fallidas R-BIO-02 para verificar la respuesta en tiempo real."
                />
              ) : (
                filteredAlerts.map((a) => (
                  <div
                    key={a.id}
                    className={`border rounded-sm p-3 text-xs ${
                      a.acknowledged
                        ? 'border-[var(--border-hairline)] bg-[var(--surface-inset)] opacity-70'
                        : a.severity === 'CRITICA'
                          ? 'border-[var(--status-critical)]/50 bg-[var(--status-critical-soft)]'
                          : 'border-[var(--status-warning)]/45 bg-[var(--status-warning-soft)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[var(--ink-parchment)]">{a.title}</p>
                        <p className="mt-0.5 text-[var(--ink-ash)]">{a.message}</p>
                        <p className="mt-1 font-telemetry text-[11px] text-[var(--ink-muted)]">
                          {a.ruleCode} · {a.warehouseId ?? a.siteId} · {new Date(a.timestamp).toLocaleTimeString('es-EC')}
                        </p>
                      </div>
                      {!a.acknowledged && canAcknowledgeAlert(user?.role) ? (
                        <Button size="sm" variant="secondary" onClick={() => void acknowledgeAlert(a.id)}>
                          <Check className="h-3 w-3" />
                          Reconocer alerta
                        </Button>
                      ) : (
                        <Badge tone={a.acknowledged ? 'optimal' : 'neutral'}>
                          {a.acknowledged ? 'Reconocida' : 'Solo lectura'}
                        </Badge>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </Panel>

          {/* Consola diagnóstica de eventos WS/SSE */}
          <Panel>
            <PanelHeader
              title="Monitor de eventos en vivo"
              description="Registro inmediato de lecturas ambientales, accesos y cambios de estado recibidos."
              actions={
                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      injectDiagnosticEvent({
                        event: 'telemetry.updated',
                        site_id: user?.siteId ?? 'SEDE-MCH',
                        warehouse_id:
                          user?.siteId === 'SEDE-UIO'
                            ? 'BOD-UIO-BQ'
                            : user?.siteId === 'SEDE-GYE'
                              ? 'BOD-GYE-PT'
                              : 'BOD-MCH-A',
                        device_id: 'env-diag-local',
                        temperature_c: Number((19.5 + Math.random() * 2.1).toFixed(1)),
                        humidity_pct: Number((55 + Math.random() * 6).toFixed(1)),
                        is_late: false,
                        timestamp: new Date().toISOString(),
                      })
                    }
                  >
                    <Wifi className="h-3.5 w-3.5" />
                    Pulso de prueba
                  </Button>
                  <Button size="sm" variant="ghost" onClick={clearEventsLog}>
                    Limpiar
                  </Button>
                </div>
              }
            />
            <div className="p-4 max-h-[340px] overflow-y-auto">
              {eventsLog.length === 0 ? (
                <EmptyState
                  title="Esperando lecturas en vivo"
                  description="Usa 'Pulso de prueba' para comprobar la visualización inmediata o espera la próxima transmisión de los sensores."
                />
              ) : (
                <ul className="space-y-2">
                  {eventsLog.slice(0, 15).map((evt, idx) => (
                    <li
                      key={`${evt.event}-${idx}`}
                      className="border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-2.5 rounded-sm font-telemetry text-[11px] text-[var(--ink-ash)] overflow-x-auto"
                    >
                      <span className="text-[var(--accent-aurea)] font-semibold">{evt.event}</span>
                      <pre className="mt-1 whitespace-pre-wrap">{JSON.stringify(evt, null, 2)}</pre>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Panel>
        </div>
      ) : null}

      {/* Drawer inspector de bóveda */}
      <Drawer
        open={Boolean(selectedVault)}
        title={selectedVault?.name ?? 'Inspector de Bóveda'}
        subtitle={selectedVault ? `${selectedVault.id} · ${selectedVault.siteId}` : undefined}
        onClose={() => setSelectedVaultId(null)}
      >
        {selectedVault ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                tone={
                  selectedVault.status === 'CRITICAL'
                    ? 'critical'
                    : selectedVault.status === 'WARNING'
                      ? 'warning'
                      : 'optimal'
                }
              >
                {selectedVault.status}
              </Badge>
              {selectedVault.dispatchBlocked ? (
                <Badge tone="critical">
                  <ShieldAlert className="h-3 w-3" />
                  Despacho bloqueado (R-BIO-02)
                </Badge>
              ) : null}
              {selectedVault.hasBio01 ? <Badge tone="aurea">HARDWARE FÍSICO bio-01</Badge> : null}
            </div>

            {/* Métricas instantáneas */}
            <div className="grid grid-cols-2 gap-3">
              <div className="border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-3 rounded-sm">
                <p className="text-[11px] text-[var(--ink-ash)]">Temperatura actual</p>
                <p className="mt-1 font-telemetry text-xl font-semibold">
                  {selectedVault.temperatureC !== undefined ? `${selectedVault.temperatureC.toFixed(1)} °C` : 'Sin lectura'}
                </p>
                <p className="font-telemetry text-[10px] text-[var(--ink-muted)]">
                  Rango: {Number(selectedVault.raw.tempMinC)}–{Number(selectedVault.raw.tempMaxC)} °C
                </p>
              </div>
              <div className="border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-3 rounded-sm">
                <p className="text-[11px] text-[var(--ink-ash)]">Humedad relativa</p>
                <p className="mt-1 font-telemetry text-xl font-semibold">
                  {selectedVault.humidityPct !== undefined ? `${selectedVault.humidityPct.toFixed(1)}%` : 'Sin lectura'}
                </p>
                <p className="font-telemetry text-[10px] text-[var(--ink-muted)]">
                  Rango: {Number(selectedVault.raw.humidityMinPct)}–{Number(selectedVault.raw.humidityMaxPct)}%
                </p>
              </div>
            </div>

            {/* Sparkline de sesión */}
            {(vaultStates[selectedVault.id]?.history.length ?? 0) > 1 ? (
              <div className="border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-3 rounded-sm">
                <p className="text-xs font-medium text-[var(--ink-ash)] mb-2">
                  Tendencia térmica de sesión (°C)
                </p>
                <div className="h-[110px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={vaultStates[selectedVault.id].history}>
                      <YAxis domain={['auto', 'auto']} tick={{ fill: 'var(--ink-muted)', fontSize: 10 }} width={32} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'var(--surface-elevated)',
                          borderColor: 'var(--border-strong)',
                          fontSize: 11,
                        }}
                      />
                      <Line type="monotone" dataKey="temperature_c" stroke="#C99438" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            ) : null}

            {/* Acción Desbloquear Despacho */}
            {selectedVault.dispatchBlocked && canUnblockDispatch(user?.role) ? (
              <Button
                variant="optimal"
                className="w-full"
                disabled={unblockMutation.isPending}
                onClick={() => unblockMutation.mutate(selectedVault.id)}
              >
                <Unlock className="h-4 w-4" />
                {unblockMutation.isPending ? 'Desbloqueando...' : 'Desbloquear Despacho'}
              </Button>
            ) : null}

            {/* Dispositivos IoT */}
            <div>
              <p className="text-xs font-semibold text-[var(--ink-parchment)] mb-2">
                Dispositivos asignados ({selectedVault.raw.iotDevices?.length ?? 0})
              </p>
              <ul className="space-y-1.5">
                {(selectedVault.raw.iotDevices ?? []).map((dev) => {
                  const liveStatus = deviceStatuses[dev.id]?.status ?? dev.status;
                  return (
                    <li
                      key={dev.id}
                      className="flex items-center justify-between border border-[var(--border-hairline)] bg-[var(--surface-inset)] px-3 py-2 text-xs rounded-sm"
                    >
                      <div>
                        <span className="font-telemetry font-semibold text-[var(--ink-parchment)]">
                          {dev.id}
                        </span>
                        <span className="ml-2 text-[var(--ink-ash)]">{dev.deviceType}</span>
                        {dev.isPhysical ? (
                          <span className="ml-2 text-[10px] text-[var(--accent-aurea)]">FÍSICO</span>
                        ) : null}
                      </div>
                      <Badge tone={liveStatus === 'online' ? 'optimal' : 'neutral'} mono>
                        {liveStatus}
                      </Badge>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Lotes almacenados */}
            <div>
              <p className="text-xs font-semibold text-[var(--ink-parchment)] mb-2">
                Lotes almacenados ({selectedVaultBatches.length})
              </p>
              {selectedVaultBatches.length === 0 ? (
                <p className="text-xs text-[var(--ink-muted)]">Sin lotes registrados en esta bóveda.</p>
              ) : (
                <ul className="space-y-1.5">
                  {selectedVaultBatches.map((b) => {
                    const line = b.inventoryStocks.find((s) => s.warehouseId === selectedVault.id);
                    return (
                      <li
                        key={b.id}
                        className="flex items-center justify-between border border-[var(--border-hairline)] bg-[var(--surface-inset)] px-3 py-2 text-xs rounded-sm"
                      >
                        <Link
                          href={`/batches/${encodeURIComponent(b.qrCode)}`}
                          className="font-telemetry text-[var(--accent-aurea)] hover:underline"
                        >
                          {b.qrCode}
                        </Link>
                        <div className="flex items-center gap-2">
                          <span className="font-telemetry">{Number(line?.qtyOnHand ?? 0)} u</span>
                          <Badge tone={b.status === 'DISPONIBLE' ? 'optimal' : 'critical'} mono>
                            {b.status}
                          </Badge>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        ) : null}
      </Drawer>
    </div>
  );
}
