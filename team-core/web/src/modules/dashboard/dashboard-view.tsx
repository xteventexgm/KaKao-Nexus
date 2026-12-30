'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ChevronRight,
  Database,
  Download,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-provider';
import { isGlobalRole } from '@/lib/rbac/permissions';
import {
  fetchDashboardKpis,
  fetchProcurementDrilldown,
  fetchSalesDrilldown,
  fetchShrinkageDrilldown,
} from '@/lib/api/dashboard';
import { ApiError } from '@/lib/api/client';
import { APP_CONFIG } from '@/lib/config';
import { Badge, Button, PageHeading, Panel, PanelHeader } from '@/components/ui/primitives';
import { EmptyState, ErrorBanner, Skeleton } from '@/components/ui/overlays';
import { StaggerContainer, StaggerItem } from '@/components/motion/transitions';
import type { KpiCard } from '@/types/api';

const SITE_OPTIONS = [
  { value: 'GLOBAL', label: 'Global (3 sedes)' },
  { value: 'SEDE-MCH', label: 'SEDE-MCH — Machala' },
  { value: 'SEDE-GYE', label: 'SEDE-GYE — Guayaquil' },
  { value: 'SEDE-UIO', label: 'SEDE-UIO — Quito' },
] as const;

function kpiTone(status: KpiCard['status']) {
  if (status === 'VERDE') return 'optimal' as const;
  if (status === 'AMBAR') return 'warning' as const;
  return 'critical' as const;
}

function humanizeKpiNote(note?: string): string | null {
  if (!note) return null;
  if (/iot\.telemetry_climate/i.test(note)) {
    return 'Sin lecturas ambientales registradas';
  }
  return note;
}

function downloadCsv(filename: string, rows: Array<Record<string, string | number>>) {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const csv = [
    headers.join(','),
    ...rows.map((r) => headers.map((h) => JSON.stringify(r[h] ?? '')).join(',')),
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function DashboardView() {
  const { user } = useAuth();
  const globalUser = isGlobalRole(user?.role);

  const [siteFilter, setSiteFilter] = useState<string>(globalUser ? 'GLOBAL' : (user?.siteId ?? 'SEDE-MCH'));
  const activeSite = globalUser ? siteFilter : (user?.siteId ?? 'SEDE-MCH');

  // Drill-down navigation states
  const [salesSite, setSalesSite] = useState<string | null>(null);
  const [salesCategory, setSalesCategory] = useState<string | null>(null);
  const [procStatus, setProcStatus] = useState<string | null>(null);

  const kpisQuery = useQuery({
    queryKey: ['dashboard-kpis', activeSite],
    queryFn: () => fetchDashboardKpis(activeSite),
    enabled: Boolean(user && (globalUser || user.siteId)),
  });

  const salesQuery = useQuery({
    queryKey: ['dashboard-sales', activeSite],
    queryFn: () => fetchSalesDrilldown(activeSite),
    enabled: Boolean(user && (globalUser || user.siteId)),
  });

  const shrinkageQuery = useQuery({
    queryKey: ['dashboard-shrinkage', activeSite],
    queryFn: () => fetchShrinkageDrilldown(activeSite),
    enabled: Boolean(user && (globalUser || user.siteId)),
  });

  const procQuery = useQuery({
    queryKey: ['dashboard-procurement', activeSite],
    queryFn: () => fetchProcurementDrilldown(activeSite),
    enabled: Boolean(user && (globalUser || user.siteId)),
  });

  // Sales drilldown level computation
  const salesSiteObj = salesQuery.data?.data.find((s) => s.siteId === salesSite) ?? null;
  const salesCatObj = salesSiteObj?.categories.find((c) => c.category === salesCategory) ?? null;

  const salesChartData = !salesSiteObj
    ? (salesQuery.data?.data ?? []).map((s) => ({ name: s.siteId, value: s.revenueUsd, kind: 'site' }))
    : !salesCatObj
      ? salesSiteObj.categories.map((c) => ({ name: c.category, value: c.revenueUsd, kind: 'cat' }))
      : salesCatObj.batches.map((b) => ({ name: b.qrCode, value: b.revenueUsd, kind: 'batch' }));

  // Procurement drilldown level computation
  const procStatusObj = procQuery.data?.data.find((g) => g.status === procStatus) ?? null;
  const procChartData = !procStatusObj
    ? (procQuery.data?.data ?? []).map((g) => ({ name: g.status, value: g.totalUsd, count: g.count }))
    : procStatusObj.suppliers.map((s) => ({ name: s.supplier, value: s.amountUsd, count: 1 }));

  const refetchAll = () => {
    void kpisQuery.refetch();
    void salesQuery.refetch();
    void shrinkageQuery.refetch();
    void procQuery.refetch();
  };

  return (
    <div className="space-y-6">
      <PageHeading
        title="Centro Gerencial"
        subtitle="Indicadores clave de Aurea Kakao S.A. con monitoreo ambiental y biométrico en vivo y desglose por sede."
        actions={
          <>
            <select
              aria-label="Filtrar sede"
              value={activeSite}
              disabled={!globalUser}
              onChange={(e) => {
                setSiteFilter(e.target.value);
                setSalesSite(null);
                setSalesCategory(null);
                setProcStatus(null);
              }}
              className="h-9 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-3 text-xs text-[var(--ink-parchment)] disabled:opacity-60"
            >
              {SITE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <Button size="sm" variant="secondary" onClick={refetchAll}>
              <RefreshCw className="h-3.5 w-3.5" />
              Actualizar
            </Button>
            <a
              href={APP_CONFIG.metabaseUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-panel)] px-3 text-xs text-[var(--ink-parchment)] hover:border-[var(--accent-aurea)]"
            >
              <ExternalLink className="h-3.5 w-3.5 text-[var(--accent-aurea)]" />
              Metabase BI
            </a>
          </>
        }
      />

      {/* Estado de caché Redis */}
      {kpisQuery.data ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border border-[var(--border-hairline)] bg-[var(--surface-panel)] px-4 py-2.5 text-xs rounded-sm">
          <div className="flex flex-wrap items-center gap-2.5">
            <Database className="h-3.5 w-3.5 text-[var(--accent-aurea)]" />
            <span className="text-[var(--ink-ash)]">Ámbito:</span>
            <Badge tone="aurea" mono>{kpisQuery.data.scope}</Badge>
            <Badge tone={kpisQuery.data.cached ? 'optimal' : 'neutral'}>
              {kpisQuery.data.cached ? 'Datos en caché (rápido)' : 'Cálculo en tiempo real'}
            </Badge>
          </div>
          <span className="font-telemetry text-[11px] text-[var(--ink-muted)]">
            Actualizado: {new Date(kpisQuery.data.generated_at).toLocaleString('es-EC')}
          </span>
        </div>
      ) : null}

      {/* Error */}
      {kpisQuery.isError ? (
        <ErrorBanner
          title="No se pudieron cargar los KPIs gerenciales"
          message={
            kpisQuery.error instanceof ApiError
              ? kpisQuery.error.message
              : 'Verifica la conexión con el backend en :4000.'
          }
          traceId={kpisQuery.error instanceof ApiError ? kpisQuery.error.trace_id : undefined}
          onRetry={refetchAll}
        />
      ) : null}

      {/* Grid 10 KPIs */}
      <section aria-label="Diez indicadores gerenciales">
        {kpisQuery.isLoading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {Array.from({ length: 10 }).map((_, idx) => (
              <Skeleton key={idx} className="h-32" />
            ))}
          </div>
        ) : (
          <StaggerContainer className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {(kpisQuery.data?.kpis ?? []).map((kpi) => {
              const isIot = kpi.code === 'KPI-09' || kpi.code === 'KPI-10';
              const hasNoData = kpi.hasData === false;
              const lowerIsBetter = kpi.code === 'KPI-04' || kpi.code === 'KPI-06';
              const pct = hasNoData
                ? 0
                : lowerIsBetter
                  ? Math.max(0, Math.min(100, (kpi.target / Math.max(kpi.value, 0.01)) * 100))
                  : Math.max(0, Math.min(100, kpi.target > 0 ? (kpi.value / kpi.target) * 100 : 0));
              const friendlyNote = humanizeKpiNote(kpi.note);

              return (
                <StaggerItem key={kpi.code}>
                  <div
                    className={`flex h-full flex-col justify-between rounded-sm border p-4 ${
                      isIot
                        ? 'border-[var(--accent-aurea)]/55 bg-[var(--surface-elevated)]'
                        : 'border-[var(--border-hairline)] bg-[var(--surface-panel)]'
                    }`}
                    title={friendlyNote ?? undefined}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-telemetry text-[11px] text-[var(--ink-muted)]">
                          {kpi.code}
                        </span>
                        <Badge tone={kpiTone(kpi.status)} mono>
                          {kpi.status}
                        </Badge>
                      </div>
                      <p className="mt-2 text-xs font-medium text-[var(--ink-ash)] leading-snug">
                        {kpi.name}
                      </p>
                    </div>

                    <div className="mt-3">
                      {hasNoData ? (
                        <div className="space-y-1">
                          <p className="text-lg font-semibold text-[var(--status-warning)] leading-tight">
                            Sin datos
                          </p>
                          {friendlyNote ? (
                            <p className="text-[11px] text-[var(--ink-muted)] leading-snug">
                              {friendlyNote}
                            </p>
                          ) : null}
                        </div>
                      ) : (
                        <p className="font-telemetry text-2xl font-semibold text-[var(--ink-parchment)]">
                          {kpi.unit === 'USD'
                            ? `$${kpi.value.toLocaleString('es-EC', { maximumFractionDigits: 2 })}`
                            : `${kpi.value.toLocaleString('es-EC', { maximumFractionDigits: 2 })} ${kpi.unit}`}
                        </p>
                      )}
                      <div className="mt-2 h-1 w-full bg-[var(--surface-inset)] overflow-hidden rounded-full">
                        <div
                          className={`h-full transition-[width] duration-300 ${
                            hasNoData
                              ? 'bg-[var(--border-strong)]'
                              : kpi.status === 'VERDE'
                                ? 'bg-[var(--status-optimal)]'
                                : kpi.status === 'AMBAR'
                                  ? 'bg-[var(--status-warning)]'
                                  : 'bg-[var(--status-critical)]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
                        <span className="font-telemetry">
                          Meta: {kpi.target}{kpi.unit === 'USD' ? '' : kpi.unit}
                          {!hasNoData && typeof kpi.denominator === 'number' && kpi.denominator > 0
                            ? ` · Base: ${kpi.denominator}`
                            : ''}
                        </span>
                        <span className="truncate">{kpi.origin}</span>
                      </div>
                    </div>
                  </div>
                </StaggerItem>
              );
            })}
          </StaggerContainer>
        )}
      </section>

      {/* 3 Drill-Downs */}
      <div className="grid gap-5 xl:grid-cols-2">
        {/* Drill-down 1: Ventas */}
        <Panel>
          <PanelHeader
            title="Drill-down 1: Ventas por Sede, Categoría y Lote QR"
            description="Haz clic en una barra para profundizar al siguiente nivel."
            actions={
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  downloadCsv(
                    'ventas-drilldown.csv',
                    salesChartData.map((d) => ({ nivel: d.name, revenue_usd: d.value })),
                  )
                }
              >
                <Download className="h-3.5 w-3.5" />
                CSV
              </Button>
            }
          />
          <div className="px-5 py-4">
            <div className="mb-3 flex flex-wrap items-center gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setSalesSite(null);
                  setSalesCategory(null);
                }}
                className={`cursor-pointer ${!salesSite ? 'text-[var(--accent-aurea)] font-semibold' : 'text-[var(--ink-ash)] hover:underline'}`}
              >
                Todas las sedes
              </button>
              {salesSite ? (
                <>
                  <ChevronRight className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
                  <button
                    type="button"
                    onClick={() => setSalesCategory(null)}
                    className={`cursor-pointer font-telemetry ${!salesCategory ? 'text-[var(--accent-aurea)] font-semibold' : 'text-[var(--ink-ash)] hover:underline'}`}
                  >
                    {salesSite}
                  </button>
                </>
              ) : null}
              {salesCategory ? (
                <>
                  <ChevronRight className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
                  <span className="text-[var(--accent-aurea)] font-semibold">{salesCategory}</span>
                </>
              ) : null}
            </div>

            {salesChartData.length === 0 ? (
              <EmptyState
                title="Sin ventas confirmadas en este ámbito"
                description="Emite una venta idempotente desde el módulo ERP o ejecuta el escenario de Chaos Simulator para poblar datos."
                action={
                  <Link href="/erp">
                    <Button size="sm" variant="primary">Ir a ERP Multi-Sede</Button>
                  </Link>
                }
              />
            ) : (
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={salesChartData} margin={{ top: 10, right: 16, left: 0, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-hairline)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: 'var(--ink-ash)', fontSize: 11 }} />
                    <YAxis tick={{ fill: 'var(--ink-ash)', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--surface-elevated)',
                        borderColor: 'var(--border-strong)',
                        color: 'var(--ink-parchment)',
                        fontSize: 12,
                      }}
                    />
                    <Bar
                      dataKey="value"
                      name="Ingresos USD"
                      radius={[2, 2, 0, 0]}
                      onClick={(bar) => {
                        const row = bar as unknown as { name: string; kind: string };
                        if (row.kind === 'site') setSalesSite(row.name);
                        else if (row.kind === 'cat') setSalesCategory(row.name);
                      }}
                      className="cursor-pointer"
                    >
                      {salesChartData.map((_, i) => (
                        <Cell key={i} fill={i % 2 === 0 ? '#C99438' : '#3CD099'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            {salesCatObj ? (
              <div className="mt-3 flex flex-wrap gap-2 border-t border-[var(--border-hairline)] pt-3">
                {salesCatObj.batches.map((b) => (
                  <Link key={b.qrCode} href={`/batches/${encodeURIComponent(b.qrCode)}`}>
                    <Badge tone="aurea" mono>
                      {b.qrCode} (${b.revenueUsd.toFixed(2)})
                    </Badge>
                  </Link>
                ))}
              </div>
            ) : null}
          </div>
        </Panel>

        {/* Drill-down 3: Abastecimiento */}
        <Panel>
          <PanelHeader
            title="Drill-down 3: Abastecimiento OC por Estado y Proveedor"
            description="Clic en un estado de orden de compra para ver el desglose por proveedor."
            actions={
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  downloadCsv(
                    'abastecimiento-drilldown.csv',
                    procChartData.map((d) => ({ concepto: d.name, total_usd: d.value })),
                  )
                }
              >
                <Download className="h-3.5 w-3.5" />
                CSV
              </Button>
            }
          />
          <div className="px-5 py-4">
            <div className="mb-3 flex flex-wrap items-center gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => setProcStatus(null)}
                className={`cursor-pointer ${!procStatus ? 'text-[var(--accent-aurea)] font-semibold' : 'text-[var(--ink-ash)] hover:underline'}`}
              >
                Estados de OC
              </button>
              {procStatus ? (
                <>
                  <ChevronRight className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
                  <span className="font-telemetry text-[var(--accent-aurea)] font-semibold">{procStatus}</span>
                </>
              ) : null}
            </div>

            {procChartData.length === 0 ? (
              <EmptyState
                title="Sin órdenes de compra en este ámbito"
                description="Registra una orden de compra desde el módulo SCM para visualizar el flujo por estado y proveedor."
              />
            ) : (
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={procChartData} margin={{ top: 10, right: 16, left: 0, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-hairline)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: 'var(--ink-ash)', fontSize: 11 }} />
                    <YAxis tick={{ fill: 'var(--ink-ash)', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--surface-elevated)',
                        borderColor: 'var(--border-strong)',
                        color: 'var(--ink-parchment)',
                        fontSize: 12,
                      }}
                    />
                    <Bar
                      dataKey="value"
                      name="Monto USD"
                      radius={[2, 2, 0, 0]}
                      onClick={(bar) => {
                        if (!procStatus) {
                          const row = bar as unknown as { name: string };
                          setProcStatus(row.name);
                        }
                      }}
                      className="cursor-pointer"
                    >
                      {procChartData.map((entry, i) => (
                        <Cell
                          key={i}
                          fill={
                            entry.name === 'PENDIENTE_APROBACION'
                              ? '#E89E36'
                              : entry.name === 'APROBADA' || entry.name === 'RECIBIDA_TOTAL'
                                ? '#3CD099'
                                : '#C99438'
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </Panel>
      </div>

      {/* Drill-down 2: Mermas / Cuarentena / Excursión IoT */}
      <Panel>
        <PanelHeader
          title="Drill-down 2: Mermas, Lotes en Cuarentena y Excursiones IoT"
          description="Correlación directa entre lotes retenidos en CUARENTENA_CALIDAD y alertas R-CLIM-01 / R-OPS-04."
          actions={
            <Link href="/twin">
              <Button size="sm" variant="secondary">Inspeccionar bóvedas</Button>
            </Link>
          }
        />
        <div className="grid gap-5 p-5 lg:grid-cols-2">
          <div>
            <p className="text-xs font-semibold text-[var(--ink-parchment)] mb-3">
              Lotes en cuarentena ({shrinkageQuery.data?.quarantinedBatches.length ?? 0})
            </p>
            {(shrinkageQuery.data?.quarantinedBatches ?? []).length === 0 ? (
              <EmptyState
                title="Cero lotes en cuarentena"
                description="Todos los lotes se encuentran dentro de parámetros sanitarios. Al disparar R-CLIM-01 aparecerán aquí automáticamente."
              />
            ) : (
              <ul className="space-y-2">
                {shrinkageQuery.data?.quarantinedBatches.map((b) => (
                  <li
                    key={b.id}
                    className="border border-[var(--status-critical)]/40 bg-[var(--status-critical-soft)] p-3 rounded-sm text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        href={`/batches/${encodeURIComponent(b.qrCode)}`}
                        className="font-telemetry font-semibold text-[var(--ink-parchment)] hover:underline"
                      >
                        {b.qrCode}
                      </Link>
                      <Badge tone="critical" mono>{b.status}</Badge>
                    </div>
                    <p className="mt-1 text-[var(--ink-ash)]">{b.quarantineNote ?? b.originFarm}</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {b.inventoryStocks.map((st) => (
                        <Badge key={st.id} mono>
                          {st.warehouse.id}: {Number(st.qtyOnHand)} u
                        </Badge>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <p className="text-xs font-semibold text-[var(--ink-parchment)] mb-3">
              Excursiones IoT correlacionadas ({shrinkageQuery.data?.correlatedIotAlerts.length ?? 0})
            </p>
            {(shrinkageQuery.data?.correlatedIotAlerts ?? []).length === 0 ? (
              <EmptyState
                title="Sin alertas climáticas ni operativas registradas"
                description="Cuando se active una excursión térmica (> 22 °C) o alerta de puerta/tolva, aparecerá aquí con su bóveda origen."
              />
            ) : (
              <ul className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
                {shrinkageQuery.data?.correlatedIotAlerts.map((a) => (
                  <li
                    key={a.id}
                    className="border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-3 rounded-sm text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--ink-parchment)]">{a.title}</span>
                      <Badge tone={a.severity === 'CRITICA' ? 'critical' : 'warning'} mono>
                        {a.ruleCode}
                      </Badge>
                    </div>
                    <p className="mt-1 text-[var(--ink-ash)]">{a.message}</p>
                    <p className="mt-1 font-telemetry text-[11px] text-[var(--ink-muted)]">
                      {a.warehouseId ?? a.siteId} · {new Date(a.createdAt).toLocaleString('es-EC')}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Panel>
    </div>
  );
}
