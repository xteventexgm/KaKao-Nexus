'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Eye } from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-provider';
import {
  createCustomer,
  createLead,
  createOpportunity,
  fetchCrmAlerts,
  fetchCustomer360,
  fetchCustomers,
  fetchLeads,
  fetchOpportunities,
  updateOpportunity,
} from '@/lib/api/domain';
import { ApiError } from '@/lib/api/client';
import { canMutateCrm, canUpdateOpportunity, isReadOnlyAuditor } from '@/lib/rbac/permissions';
import { useToast } from '@/components/ui/toast';
import { Badge, Button, PageHeading, Panel, PanelHeader } from '@/components/ui/primitives';
import { Drawer, EmptyState, TabsNav } from '@/components/ui/overlays';
import type { CustomerSegment, CustomerType, OpportunityStage, SiteId } from '@/types/api';

type CrmTab = 'customers' | 'leads' | 'pipeline' | 'alerts';

const STAGES: OpportunityStage[] = [
  'PROSPECTO',
  'CALIFICACION',
  'PROPUESTA',
  'NEGOCIACION',
  'GANADA',
  'PERDIDA',
];

export function CrmView() {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const canWrite = !isReadOnlyAuditor(user?.role) && canMutateCrm(user?.role);
  const canMoveOpp = !isReadOnlyAuditor(user?.role) && canUpdateOpportunity(user?.role);
  const [tab, setTab] = useState<CrmTab>('customers');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [draggingOppId, setDraggingOppId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<OpportunityStage | null>(null);

  // Forms
  const [custCode, setCustCode] = useState('');
  const [custName, setCustName] = useState('');
  const [custType, setCustType] = useState<CustomerType>('B2B');
  const [custSeg, setCustSeg] = useState<CustomerSegment>('PLATA');

  const [leadName, setLeadName] = useState('');
  const [leadCompany, setLeadCompany] = useState('');
  const [leadSource, setLeadSource] = useState('Feria Cacao El Oro');

  const [oppTitle, setOppTitle] = useState('');
  const [oppValue, setOppValue] = useState(15000);
  const [oppCustId, setOppCustId] = useState('');

  const customersQuery = useQuery({ queryKey: ['crm-customers'], queryFn: fetchCustomers });
  const leadsQuery = useQuery({ queryKey: ['crm-leads'], queryFn: fetchLeads, enabled: tab === 'leads' });
  const oppsQuery = useQuery({
    queryKey: ['crm-opps'],
    queryFn: fetchOpportunities,
    enabled: tab === 'pipeline',
  });
  const alertsQuery = useQuery({
    queryKey: ['crm-alerts'],
    queryFn: fetchCrmAlerts,
    enabled: tab === 'alerts',
  });
  const c360Query = useQuery({
    queryKey: ['crm-360', selectedCustomerId],
    queryFn: () => fetchCustomer360(selectedCustomerId!),
    enabled: Boolean(selectedCustomerId),
  });

  const addCustomer = useMutation({
    mutationFn: () =>
      createCustomer({
        siteId: (user?.siteId ?? 'SEDE-MCH') as SiteId,
        code: custCode,
        name: custName,
        customerType: custType,
        segment: custSeg,
      }),
    onSuccess: () => {
      pushToast({ tone: 'success', title: 'Cliente registrado' });
      setCustCode('');
      setCustName('');
      void queryClient.invalidateQueries({ queryKey: ['crm-customers'] });
    },
    onError: (err) => {
      pushToast({
        tone: 'error',
        title: 'Error creando cliente',
        description: err instanceof ApiError ? err.message : 'Error',
      });
    },
  });

  const addLead = useMutation({
    mutationFn: () =>
      createLead({
        siteId: (user?.siteId ?? 'SEDE-MCH') as SiteId,
        fullName: leadName,
        company: leadCompany || undefined,
        source: leadSource || undefined,
      }),
    onSuccess: () => {
      pushToast({ tone: 'success', title: 'Prospecto registrado' });
      setLeadName('');
      setLeadCompany('');
      void queryClient.invalidateQueries({ queryKey: ['crm-leads'] });
    },
  });

  const addOpp = useMutation({
    mutationFn: () =>
      createOpportunity({
        customerId: oppCustId || customersQuery.data?.[0]?.id || '',
        title: oppTitle,
        expectedValueUsd: Number(oppValue),
        stage: 'PROSPECTO',
        probabilityPct: 30,
      }),
    onSuccess: () => {
      pushToast({ tone: 'success', title: 'Oportunidad creada en pipeline' });
      setOppTitle('');
      void queryClient.invalidateQueries({ queryKey: ['crm-opps'] });
    },
  });

  const moveOpp = useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: OpportunityStage }) =>
      updateOpportunity(id, { stage }),
    onSuccess: (updated) => {
      pushToast({
        tone: 'success',
        title: `Etapa actualizada: ${updated.stage}`,
        description: updated.title,
      });
      void queryClient.invalidateQueries({ queryKey: ['crm-opps'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-kpis'] });
    },
    onError: (err) => {
      pushToast({
        tone: 'error',
        title: 'No se pudo mover la oportunidad',
        description: err instanceof ApiError ? err.message : 'Error de red',
        traceId: err instanceof ApiError ? err.trace_id : undefined,
      });
    },
  });

  return (
    <div className="space-y-4">
      <PageHeading
        title="CRM 360°"
        subtitle="Clientes B2B/B2C segmentados (Oro, Plata, Riesgo), vista unificada de órdenes y facturas, pipeline comercial y alertas de inactividad."
      />

      <TabsNav
        tabs={[
          { id: 'customers', label: 'Clientes 360°', count: customersQuery.data?.length },
          { id: 'leads', label: 'Prospectos' },
          { id: 'pipeline', label: 'Pipeline' },
          { id: 'alerts', label: 'Alertas Comerciales' },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === 'customers' ? (
        <div className="space-y-5">
          <Panel className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--ink-ash)]">
                <tr>
                  <th className="px-4 py-3">Código</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Tipo</th>
                  <th className="px-4 py-3">Segmento</th>
                  <th className="px-4 py-3">Sede</th>
                  <th className="px-4 py-3 text-right">Ficha 360°</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {(customersQuery.data ?? []).map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3 font-telemetry text-[var(--accent-aurea)]">{c.code}</td>
                    <td className="px-4 py-3 font-semibold">{c.name}</td>
                    <td className="px-4 py-3"><Badge mono>{c.customerType}</Badge></td>
                    <td className="px-4 py-3">
                      <Badge
                        tone={c.segment === 'ORO' ? 'aurea' : c.segment === 'RIESGO' ? 'critical' : 'neutral'}
                        mono
                      >
                        {c.segment}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-telemetry">{c.siteId}</td>
                    <td className="px-4 py-3 text-right">
                      <Button size="sm" variant="secondary" onClick={() => setSelectedCustomerId(c.id)}>
                        <Eye className="h-3.5 w-3.5" />
                        Abrir 360°
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>

          {canWrite ? (
            <Panel>
              <PanelHeader title="Registrar cliente" />
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addCustomer.mutate();
                }}
                className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-5 items-end"
              >
                <input
                  required
                  value={custCode}
                  onChange={(e) => setCustCode(e.target.value)}
                  placeholder="CLI-B2B-002"
                  className="h-9 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-3 text-xs font-telemetry"
                />
                <input
                  required
                  value={custName}
                  onChange={(e) => setCustName(e.target.value)}
                  placeholder="Razón social / nombre"
                  className="h-9 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-3 text-xs"
                />
                <select
                  value={custType}
                  onChange={(e) => setCustType(e.target.value as CustomerType)}
                  className="h-9 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-2 text-xs"
                >
                  <option value="B2B">B2B</option>
                  <option value="B2C">B2C</option>
                </select>
                <select
                  value={custSeg}
                  onChange={(e) => setCustSeg(e.target.value as CustomerSegment)}
                  className="h-9 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-2 text-xs"
                >
                  <option value="ORO">ORO</option>
                  <option value="PLATA">PLATA</option>
                  <option value="RIESGO">RIESGO</option>
                </select>
                <Button type="submit" variant="primary" size="sm" disabled={addCustomer.isPending}>
                  Crear cliente
                </Button>
              </form>
            </Panel>
          ) : null}
        </div>
      ) : null}

      {tab === 'leads' ? (
        <div className="space-y-4">
          {canWrite ? (
            <Panel>
              <PanelHeader title="Registrar prospecto" />
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addLead.mutate();
                }}
                className="grid gap-3 p-5 sm:grid-cols-4 items-end"
              >
                <input
                  required
                  value={leadName}
                  onChange={(e) => setLeadName(e.target.value)}
                  placeholder="Nombre completo"
                  className="h-9 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-3 text-xs"
                />
                <input
                  value={leadCompany}
                  onChange={(e) => setLeadCompany(e.target.value)}
                  placeholder="Empresa"
                  className="h-9 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-3 text-xs"
                />
                <input
                  value={leadSource}
                  onChange={(e) => setLeadSource(e.target.value)}
                  placeholder="Origen"
                  className="h-9 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-3 text-xs"
                />
                <Button type="submit" variant="primary" size="sm">Registrar lead</Button>
              </form>
            </Panel>
          ) : null}

          <Panel className="p-5">
            {(leadsQuery.data ?? []).length === 0 ? (
              <EmptyState title="Sin prospectos registrados" description="Agrega un lead comercial para iniciar seguimiento en tu sede." />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {leadsQuery.data?.map((l) => (
                  <div key={l.id} className="border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-3.5 rounded-sm text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[var(--ink-parchment)]">{l.fullName}</span>
                      <Badge tone="aurea" mono>{l.status}</Badge>
                    </div>
                    <p className="mt-1 text-[var(--ink-ash)]">{l.company ?? 'Particular'} · {l.source ?? 'Directo'}</p>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      ) : null}

      {tab === 'pipeline' ? (
        <div className="space-y-4">
          {canWrite ? (
            <Panel>
              <PanelHeader title="Nueva oportunidad comercial" />
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addOpp.mutate();
                }}
                className="grid gap-3 p-5 sm:grid-cols-4 items-end"
              >
                <select
                  value={oppCustId || customersQuery.data?.[0]?.id || ''}
                  onChange={(e) => setOppCustId(e.target.value)}
                  className="h-9 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-2 text-xs"
                >
                  {(customersQuery.data ?? []).map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <input
                  required
                  value={oppTitle}
                  onChange={(e) => setOppTitle(e.target.value)}
                  placeholder="Título de oportunidad"
                  className="h-9 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-3 text-xs"
                />
                <input
                  required
                  type="number"
                  value={oppValue}
                  onChange={(e) => setOppValue(Number(e.target.value))}
                  className="h-9 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-3 text-xs font-telemetry"
                />
                <Button type="submit" variant="primary" size="sm">Crear oportunidad</Button>
              </form>
            </Panel>
          ) : null}

          <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
            {STAGES.map((stage) => {
              const items = (oppsQuery.data ?? []).filter((o) => o.stage === stage);
              const isDropActive = dragOverStage === stage;
              return (
                <div
                  key={stage}
                  onDragOver={(e) => {
                    if (!canMoveOpp) return;
                    e.preventDefault();
                    setDragOverStage(stage);
                  }}
                  onDragLeave={() => {
                    if (dragOverStage === stage) setDragOverStage(null);
                  }}
                  onDrop={(e) => {
                    if (!canMoveOpp) return;
                    e.preventDefault();
                    const oppId = e.dataTransfer.getData('text/plain') || draggingOppId;
                    setDragOverStage(null);
                    setDraggingOppId(null);
                    if (oppId) {
                      const current = (oppsQuery.data ?? []).find((x) => x.id === oppId);
                      if (current && current.stage !== stage) {
                        moveOpp.mutate({ id: oppId, stage });
                      }
                    }
                  }}
                  className={`border p-3 rounded-sm transition-colors ${
                    isDropActive
                      ? 'border-[var(--accent-aurea)] bg-[var(--accent-aurea-soft)]'
                      : 'border-[var(--border-hairline)] bg-[var(--surface-panel)]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-telemetry text-[11px] font-semibold text-[var(--ink-ash)]">{stage}</span>
                    <Badge mono>{items.length}</Badge>
                  </div>
                  <div className="space-y-2 min-h-[60px]">
                    {items.map((o) => (
                      <div
                        key={o.id}
                        draggable={canMoveOpp}
                        onDragStart={(e) => {
                          setDraggingOppId(o.id);
                          e.dataTransfer.setData('text/plain', o.id);
                        }}
                        onDragEnd={() => {
                          setDraggingOppId(null);
                          setDragOverStage(null);
                        }}
                        className={`border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-2.5 rounded-sm text-xs ${
                          canMoveOpp ? 'cursor-grab active:cursor-grabbing' : ''
                        }`}
                      >
                        <p className="font-semibold text-[var(--ink-parchment)] leading-snug">{o.title}</p>
                        <p className="mt-1 text-[11px] text-[var(--ink-ash)]">{o.customer?.name}</p>
                        <p className="mt-1 font-telemetry text-[var(--accent-aurea)]">
                          ${Number(o.expectedValueUsd).toLocaleString('es-EC')} ({o.probabilityPct}%)
                        </p>
                        {canMoveOpp ? (
                          <select
                            aria-label={`Cambiar etapa de ${o.title}`}
                            value={o.stage}
                            disabled={moveOpp.isPending}
                            onChange={(e) =>
                              moveOpp.mutate({ id: o.id, stage: e.target.value as OpportunityStage })
                            }
                            className="mt-2 h-7 w-full rounded-sm border border-[var(--border-strong)] bg-[var(--surface-panel)] px-1.5 text-[10px] font-telemetry text-[var(--ink-parchment)]"
                          >
                            {STAGES.map((st) => (
                              <option key={st} value={st}>{st}</option>
                            ))}
                          </select>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {tab === 'alerts' ? (
        <Panel className="p-5">
          {(alertsQuery.data ?? []).length === 0 ? (
            <EmptyState
              title="Sin clientes en riesgo comercial"
              description="Los clientes en segmento RIESGO o sin órdenes en los últimos 30 días aparecerán aquí."
            />
          ) : (
            <ul className="space-y-2">
              {alertsQuery.data?.map((c) => (
                <li
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-3 border border-[var(--status-warning)]/45 bg-[var(--status-warning-soft)] p-3.5 rounded-sm text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <AlertTriangle className="h-4 w-4 text-[var(--status-warning)]" />
                    <div>
                      <p className="font-semibold">{c.name}</p>
                      <p className="text-[var(--ink-ash)]">
                        {c.code} · Última orden: {c.lastOrderAt ? new Date(c.lastOrderAt).toLocaleDateString('es-EC') : 'Nunca'}
                      </p>
                    </div>
                  </div>
                  <Badge tone={c.segment === 'RIESGO' ? 'critical' : 'warning'} mono>{c.segment}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      ) : null}

      {/* Drawer Vista Cliente 360° */}
      <Drawer
        open={Boolean(selectedCustomerId)}
        title={c360Query.data?.name ?? 'Cliente 360°'}
        subtitle={c360Query.data ? `${c360Query.data.code} · ${c360Query.data.segment}` : undefined}
        onClose={() => setSelectedCustomerId(null)}
      >
        {c360Query.data ? (
          <div className="space-y-5 text-xs">
            <div>
              <p className="font-semibold text-[var(--ink-parchment)] mb-2">
                Órdenes ERP ({c360Query.data.salesOrders.length})
              </p>
              {c360Query.data.salesOrders.length === 0 ? (
                <p className="text-[var(--ink-muted)]">Sin compras aún.</p>
              ) : (
                <ul className="space-y-1.5">
                  {c360Query.data.salesOrders.map((o) => (
                    <li key={o.id} className="flex items-center justify-between border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-2.5 rounded-sm">
                      <span className="font-telemetry">{o.orderNumber}</span>
                      <span className="font-telemetry text-[var(--accent-aurea)]">${Number(o.totalAmount).toFixed(2)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <p className="font-semibold text-[var(--ink-parchment)] mb-2">
                Oportunidades ({c360Query.data.opportunities.length})
              </p>
              <ul className="space-y-1.5">
                {c360Query.data.opportunities.map((o) => (
                  <li key={o.id} className="flex items-center justify-between border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-2.5 rounded-sm">
                    <span>{o.title}</span>
                    <Badge tone="aurea" mono>{o.stage}</Badge>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="font-semibold text-[var(--ink-parchment)] mb-2">
                Interacciones ({c360Query.data.interactions.length})
              </p>
              <p className="text-[var(--ink-muted)]">
                {c360Query.data.interactions.length === 0 ? 'Sin tickets ni llamadas registradas.' : `${c360Query.data.interactions.length} registradas.`}
              </p>
            </div>
          </div>
        ) : (
          <p className="text-xs text-[var(--ink-muted)]">Cargando vista 360°...</p>
        )}
      </Drawer>
    </div>
  );
}
