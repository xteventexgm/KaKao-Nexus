'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, ExternalLink, ShieldAlert } from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-provider';
import { fetchAuditLogs } from '@/lib/api/domain';
import { downloadDocumentBlob, fetchDocuments } from '@/lib/api/scm';
import { apiFetch, ApiError } from '@/lib/api/client';
import { isReadOnlyAuditor } from '@/lib/rbac/permissions';
import { APP_CONFIG } from '@/lib/config';
import { useToast } from '@/components/ui/toast';
import { Badge, Button, PageHeading, Panel, PanelHeader } from '@/components/ui/primitives';
import { Drawer, EmptyState, ErrorBanner, Skeleton, TabsNav } from '@/components/ui/overlays';
import type { AuditLogItem } from '@/types/api';

type AuditTab = 'logs' | 'documents';

export function AuditView() {
  const { user, accessToken } = useAuth();
  const { pushToast } = useToast();

  const [tab, setTab] = useState<AuditTab>('logs');
  const [siteId, setSiteId] = useState('');
  const [action, setAction] = useState('');
  const [entityType, setEntityType] = useState('');
  const [traceId, setTraceId] = useState('');
  const [selected, setSelected] = useState<AuditLogItem | null>(null);

  const query = useQuery({
    queryKey: ['audit-logs', siteId, action, entityType, traceId],
    queryFn: () =>
      fetchAuditLogs({
        site_id: siteId || undefined,
        action: action || undefined,
        entity_type: entityType || undefined,
        trace_id: traceId || undefined,
        limit: 80,
      }),
    enabled: tab === 'logs',
  });

  const docsQuery = useQuery({
    queryKey: ['audit-documents', siteId, entityType],
    queryFn: () =>
      fetchDocuments({
        site_id: siteId || undefined,
        entity_type: entityType || undefined,
        limit: 80,
      }),
    enabled: tab === 'documents',
  });

  const handleDownload = async (id: string, name: string, expectedSha: string) => {
    if (!accessToken) return;
    try {
      const { blob, sha256Header } = await downloadDocumentBlob(id, accessToken);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      a.click();
      URL.revokeObjectURL(url);
      pushToast({
        tone: 'success',
        title: 'Evidencia descargada',
        description: sha256Header && sha256Header === expectedSha ? 'Hash SHA-256 verificado.' : name,
      });
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Error descargando evidencia',
        description: err instanceof Error ? err.message : 'Error',
      });
    }
  };

  const testAuditor403 = async () => {
    try {
      await apiFetch('/documents/upload', { method: 'POST', body: JSON.stringify({}) });
    } catch (err) {
      if (err instanceof ApiError && err.statusCode === 403) {
        pushToast({
          tone: 'success',
          title: 'Cumplimiento verificado: HTTP 403 auditado',
          description: 'El backend bloqueó la mutación y registró ACCESS_DENIED en audit_logs.',
          traceId: err.trace_id,
        });
        void query.refetch();
      }
    }
  };

  return (
    <div className="space-y-6">
      <PageHeading
        title="Bitácora de Auditoría Inmutable"
        subtitle="Registro append-only de mutaciones críticas, firmas biométricas, reglas dinámicas y rechazos 403."
        actions={
          isReadOnlyAuditor(user?.role) ? (
            <Button size="sm" variant="secondary" onClick={() => void testAuditor403()}>
              <ShieldAlert className="h-3.5 w-3.5 text-[var(--status-warning)]" />
              Probar rechazo 403 auditado
            </Button>
          ) : null
        }
      />

      <TabsNav
        tabs={[
          { id: 'logs', label: 'Bitácora Inmutable', count: query.data?.total },
          { id: 'documents', label: 'Evidencias SHA-256', count: docsQuery.data?.total },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === 'logs' ? (
        <>
          <Panel className="p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <select
          value={siteId}
          onChange={(e) => setSiteId(e.target.value)}
          className="h-9 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-2.5 text-xs font-telemetry"
        >
          <option value="">Todas las sedes</option>
          <option value="SEDE-MCH">SEDE-MCH</option>
          <option value="SEDE-GYE">SEDE-GYE</option>
          <option value="SEDE-UIO">SEDE-UIO</option>
        </select>
        <input
          value={action}
          onChange={(e) => setAction(e.target.value)}
          placeholder="action (ej. ACCESS_DENIED)"
          className="h-9 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-3 text-xs font-telemetry"
        />
        <input
          value={entityType}
          onChange={(e) => setEntityType(e.target.value)}
          placeholder="entity_type (ej. sales_orders)"
          className="h-9 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-3 text-xs font-telemetry"
        />
        <input
          value={traceId}
          onChange={(e) => setTraceId(e.target.value)}
          placeholder="trace_id exacto"
          className="h-9 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-3 text-xs font-telemetry"
        />
      </Panel>

      {query.isError ? (
        <ErrorBanner
          title="No se pudo consultar audit_logs"
          message={query.error instanceof ApiError ? query.error.message : 'Error de red'}
          traceId={query.error instanceof ApiError ? query.error.trace_id : undefined}
          onRetry={() => void query.refetch()}
        />
      ) : null}

      <Panel className="overflow-x-auto">
        <PanelHeader
          title={`Eventos registrados (${query.data?.total ?? 0})`}
          description="Clic en cualquier fila para inspeccionar el diff beforeJson vs afterJson."
        />
        {query.isLoading ? (
          <div className="p-5"><Skeleton className="h-56" /></div>
        ) : (query.data?.items ?? []).length === 0 ? (
          <div className="p-5">
            <EmptyState title="Sin eventos que coincidan" description="Ajusta los filtros para consultar otros registros." />
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--ink-ash)]">
              <tr>
                <th className="px-4 py-2.5">Fecha</th>
                <th className="px-4 py-2.5">Acción</th>
                <th className="px-4 py-2.5">Rol</th>
                <th className="px-4 py-2.5">Sede</th>
                <th className="px-4 py-2.5">Entidad</th>
                <th className="px-4 py-2.5">trace_id</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {query.data?.items.map((log) => {
                const isDenied = log.action === 'ACCESS_DENIED' || log.action.includes('BLOCKED');
                const isBio = log.action.includes('BIOMETRIC');
                return (
                  <tr
                    key={log.id}
                    onClick={() => setSelected(log)}
                    className={`cursor-pointer hover:bg-[var(--surface-elevated)]/60 ${
                      isDenied ? 'bg-[var(--status-critical-soft)]' : ''
                    }`}
                  >
                    <td className="px-4 py-2.5 font-telemetry text-[11px] text-[var(--ink-ash)]">
                      {new Date(log.createdAt).toLocaleString('es-EC')}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge
                        tone={isDenied ? 'critical' : isBio ? 'aurea' : 'neutral'}
                        mono
                      >
                        {log.action}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 font-telemetry text-[11px]">{log.role ?? '—'}</td>
                    <td className="px-4 py-2.5 font-telemetry text-[11px]">{log.siteId ?? 'GLOBAL'}</td>
                    <td className="px-4 py-2.5 font-telemetry text-[11px] text-[var(--ink-ash)]">
                      {log.entityType}
                    </td>
                    <td className="px-4 py-2.5 font-telemetry text-[11px] text-[var(--accent-aurea)]">
                      {log.traceId ? log.traceId.slice(0, 14) : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Panel>
        </>
      ) : (
        <Panel className="overflow-x-auto">
          <PanelHeader
            title={`Evidencias documentales (${docsQuery.data?.total ?? 0})`}
            description="Inspección y descarga con verificación del header X-Content-SHA256."
          />
          {docsQuery.isLoading ? (
            <div className="p-5"><Skeleton className="h-44" /></div>
          ) : (docsQuery.data?.items ?? []).length === 0 ? (
            <div className="p-5">
              <EmptyState title="Sin evidencias registradas" description="Las fotos y guías SHA-256 subidas en SCM aparecerán aquí." />
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--ink-ash)]">
                <tr>
                  <th className="px-4 py-2.5">Archivo</th>
                  <th className="px-4 py-2.5">Entidad</th>
                  <th className="px-4 py-2.5">Sede</th>
                  <th className="px-4 py-2.5">Subido por</th>
                  <th className="px-4 py-2.5">SHA-256</th>
                  <th className="px-4 py-2.5 text-right">Descarga</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {docsQuery.data?.items.map((doc) => (
                  <tr key={doc.id}>
                    <td className="px-4 py-2.5 font-semibold">{doc.originalName}</td>
                    <td className="px-4 py-2.5 font-telemetry text-[11px]">{doc.entityType ?? '—'}</td>
                    <td className="px-4 py-2.5 font-telemetry text-[11px]">{doc.siteId ?? 'GLOBAL'}</td>
                    <td className="px-4 py-2.5 text-[var(--ink-ash)]">{doc.uploader?.fullName ?? '—'}</td>
                    <td className="px-4 py-2.5 font-telemetry text-[11px] text-[var(--accent-aurea)]" title={doc.sha256Hash}>
                      {doc.sha256Hash.slice(0, 18)}…
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void handleDownload(doc.id, doc.originalName, doc.sha256Hash)}
                      >
                        <Download className="h-3.5 w-3.5" />
                        Descargar
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>
      )}

      <Drawer
        open={Boolean(selected)}
        title={selected?.action ?? 'Detalle de auditoría'}
        subtitle={selected?.traceId ?? undefined}
        onClose={() => setSelected(null)}
      >
        {selected ? (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-2 border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-3 rounded-sm">
              <div><span className="text-[var(--ink-muted)]">Actor:</span> <span className="font-telemetry">{selected.actorId ?? '—'}</span></div>
              <div><span className="text-[var(--ink-muted)]">Rol:</span> <span className="font-telemetry">{selected.role ?? '—'}</span></div>
              <div><span className="text-[var(--ink-muted)]">Entidad:</span> <span className="font-telemetry">{selected.entityType}</span></div>
              <div><span className="text-[var(--ink-muted)]">Sede:</span> <span className="font-telemetry">{selected.siteId ?? 'GLOBAL'}</span></div>
            </div>
            {selected.traceId ? (
              <a
                href={`${APP_CONFIG.grafanaUrl}/explore`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-[var(--accent-aurea)] hover:underline"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Correlacionar traza en Grafana / Tempo
              </a>
            ) : null}
            <div>
              <p className="font-semibold text-[var(--ink-ash)] mb-1">beforeJson</p>
              <pre className="overflow-x-auto rounded-sm border border-[var(--border-hairline)] bg-[#0E0A07] p-3 font-telemetry text-[11px] text-[#A69584]">
                {JSON.stringify(selected.beforeJson ?? null, null, 2)}
              </pre>
            </div>
            <div>
              <p className="font-semibold text-[var(--status-optimal)] mb-1">afterJson</p>
              <pre className="overflow-x-auto rounded-sm border border-[var(--border-hairline)] bg-[#0E0A07] p-3 font-telemetry text-[11px] text-[#F4EDE2]">
                {JSON.stringify(selected.afterJson ?? null, null, 2)}
              </pre>
            </div>
          </div>
        ) : null}
      </Drawer>
    </div>
  );
}
