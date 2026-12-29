'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Fingerprint, ShieldAlert, XCircle } from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-provider';
import { useRealtime } from '@/lib/realtime/realtime-provider';
import { decideApproval, fetchApprovals } from '@/lib/api/approvals';
import { canDecideApproval, isReadOnlyAuditor } from '@/lib/rbac/permissions';
import { ApiError } from '@/lib/api/client';
import { useToast } from '@/components/ui/toast';
import { Badge, Button, PageHeading, Panel } from '@/components/ui/primitives';
import { EmptyState, ErrorBanner, Modal, Skeleton } from '@/components/ui/overlays';
import { springs } from '@/lib/motion-tokens';
import type { ApprovalRequestItem, ApprovalStatus } from '@/types/api';

const TYPE_LABELS: Record<ApprovalRequestItem['approvalType'], string> = {
  ORDEN_COMPRA: 'Orden de Compra',
  AJUSTE_MERMA: 'Ajuste / Merma > 5%',
  LIBERACION_CUARENTENA: 'Liberación de Cuarentena',
};

export function ApprovalsView() {
  const { user } = useAuth();
  const { lastApprovalUpdate } = useRealtime();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<ApprovalStatus | 'ALL'>('ALL');
  const [decisionTarget, setDecisionTarget] = useState<{
    item: ApprovalRequestItem;
    decision: 'APROBADA' | 'RECHAZADA';
  } | null>(null);
  const [note, setNote] = useState('');

  const approvalsQuery = useQuery({
    queryKey: ['approvals', statusFilter],
    queryFn: () => fetchApprovals(statusFilter === 'ALL' ? undefined : statusFilter),
    enabled: Boolean(user),
  });

  const decideMutation = useMutation({
    mutationFn: ({
      id,
      decision,
      decisionNote,
    }: {
      id: string;
      decision: 'APROBADA' | 'RECHAZADA';
      decisionNote?: string;
    }) =>
      decideApproval(id, {
        decision,
        verificationMethod: 'WEB',
        decisionNote: decisionNote?.trim() || undefined,
      }),
    onSuccess: (updated) => {
      pushToast({
        tone: updated.status === 'APROBADA' ? 'success' : 'warning',
        title: `Solicitud ${updated.approvalCode}: ${updated.status}`,
        description: `Decisión registrada vía ${updated.verificationMethod ?? 'WEB'}.`,
      });
      setDecisionTarget(null);
      setNote('');
      void queryClient.invalidateQueries({ queryKey: ['approvals'] });
      void queryClient.invalidateQueries({ queryKey: ['scm-pos'] });
      void queryClient.invalidateQueries({ queryKey: ['erp-batches'] });
    },
    onError: (err) => {
      pushToast({
        tone: 'error',
        title: 'Decisión rechazada por el backend',
        description: err instanceof ApiError ? err.message : 'Error inesperado',
        traceId: err instanceof ApiError ? err.trace_id : undefined,
      });
      setDecisionTarget(null);
    },
  });

  const canAct = canDecideApproval(user?.role);

  return (
    <div className="space-y-6">
      <PageHeading
        title="Bandeja de Aprobaciones y Firma Biométrica"
        subtitle="Segregación de Funciones (SoD) estricta: quien crea una solicitud no puede aprobarla. Escucha approval.updated desde bio-01 en vivo."
        actions={
          <select
            aria-label="Filtrar estado de aprobación"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as ApprovalStatus | 'ALL')}
            className="h-9 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-3 text-xs text-[var(--ink-parchment)]"
          >
            <option value="ALL">Todos los estados</option>
            <option value="PENDIENTE">Pendientes</option>
            <option value="APROBADA">Aprobadas</option>
            <option value="RECHAZADA">Rechazadas</option>
          </select>
        }
      />

      {approvalsQuery.isError ? (
        <ErrorBanner
          title="No se pudo cargar la bandeja de aprobaciones"
          message={approvalsQuery.error instanceof ApiError ? approvalsQuery.error.message : 'Error de red'}
          traceId={approvalsQuery.error instanceof ApiError ? approvalsQuery.error.trace_id : undefined}
          onRetry={() => void approvalsQuery.refetch()}
        />
      ) : null}

      <AnimatePresence>
        {lastApprovalUpdate?.verification_method === 'BIOMETRIC_PHYSICAL' ? (
          <motion.div
            key={lastApprovalUpdate.approval_id + (lastApprovalUpdate.decided_at ?? '')}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={springs.gentle}
            className="border border-[var(--status-optimal)]/50 bg-[var(--status-optimal-soft)] p-4 rounded-sm flex items-center gap-3"
          >
            <Fingerprint className="h-6 w-6 text-[var(--status-optimal)] shrink-0" />
            <div className="text-xs">
              <p className="font-semibold text-[var(--ink-parchment)]">
                APROBADA (HUELLA VERIFICADA): {lastApprovalUpdate.approval_id}
              </p>
              <p className="text-[var(--ink-ash)]">
                Firmante: {lastApprovalUpdate.decided_by ?? 'Usuario autorizado'} ·{' '}
                {lastApprovalUpdate.decided_at
                  ? new Date(lastApprovalUpdate.decided_at).toLocaleString('es-EC')
                  : 'ahora'}
              </p>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {approvalsQuery.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      ) : (approvalsQuery.data ?? []).length === 0 ? (
        <EmptyState
          title="No hay solicitudes en este filtro"
          description="Las órdenes de compra > USD 2,000, mermas > 5% y liberaciones de cuarentena aparecerán aquí automáticamente."
        />
      ) : (
        <div className="space-y-4">
          {(approvalsQuery.data ?? []).map((item) => {
            const isSelfRequest = user?.id === item.requestedBy;
            const isBioSigned = item.verificationMethod === 'BIOMETRIC_PHYSICAL';

            return (
              <Panel
                key={item.id}
                className={`p-5 ${
                  item.status === 'PENDIENTE'
                    ? 'border-[var(--accent-aurea)]/45'
                    : isBioSigned
                      ? 'border-[var(--status-optimal)]/55'
                      : ''
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-telemetry text-sm font-semibold text-[var(--ink-parchment)]">
                        {item.approvalCode}
                      </span>
                      <Badge tone="neutral">{TYPE_LABELS[item.approvalType]}</Badge>
                      <Badge tone="aurea" mono>{item.siteId}</Badge>
                      <Badge
                        tone={
                          item.status === 'APROBADA'
                            ? 'optimal'
                            : item.status === 'RECHAZADA'
                              ? 'critical'
                              : 'warning'
                        }
                        mono
                      >
                        {isBioSigned ? 'APROBADA (HUELLA VERIFICADA)' : item.status}
                      </Badge>
                    </div>

                    <p className="mt-2 text-sm text-[var(--ink-parchment)] leading-relaxed">
                      {item.reason}
                    </p>

                    <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-xs text-[var(--ink-ash)]">
                      {item.amountUsd !== null && item.amountUsd !== undefined ? (
                        <span>
                          Monto:{' '}
                          <span className="font-telemetry font-semibold text-[var(--ink-parchment)]">
                            ${Number(item.amountUsd).toLocaleString('es-EC', { minimumFractionDigits: 2 })}
                          </span>
                        </span>
                      ) : null}
                      <span>
                        Solicitó: <strong className="text-[var(--ink-parchment)]">{item.requester?.fullName ?? item.requestedBy}</strong>
                      </span>
                      {item.decider ? (
                        <span>
                          Decidió: <strong className="text-[var(--ink-parchment)]">{item.decider.fullName}</strong> ({item.verificationMethod})
                        </span>
                      ) : null}
                      {item.decidedAt ? (
                        <span className="font-telemetry">{new Date(item.decidedAt).toLocaleString('es-EC')}</span>
                      ) : null}
                    </div>

                    {item.status === 'PENDIENTE' ? (
                      <div className="mt-3 inline-flex items-center gap-2 border border-[var(--accent-aurea)]/35 bg-[var(--accent-aurea-soft)] px-3 py-1.5 rounded-sm text-xs text-[var(--accent-aurea)]">
                        <Fingerprint className="h-4 w-4 animate-pulse" />
                        Esperando Firma Biométrica en Terminal bio-01 (R-BIO-03) o decisión gerencial
                      </div>
                    ) : null}

                    {item.status === 'PENDIENTE' && isSelfRequest ? (
                      <div className="mt-2 flex items-center gap-2 text-xs text-[var(--status-critical)]">
                        <ShieldAlert className="h-4 w-4 shrink-0" />
                        <span>
                          Segregación de Funciones (SoD): fuiste el creador de esta solicitud y no puedes auto-aprobarla.
                        </span>
                      </div>
                    ) : null}
                  </div>

                  {item.status === 'PENDIENTE' && !isReadOnlyAuditor(user?.role) && canAct ? (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button
                        size="sm"
                        variant={isSelfRequest ? 'secondary' : 'optimal'}
                        onClick={() => setDecisionTarget({ item, decision: 'APROBADA' })}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {isSelfRequest ? 'Probar rechazo SoD (403)' : 'Aprobar'}
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => setDecisionTarget({ item, decision: 'RECHAZADA' })}
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Rechazar
                      </Button>
                    </div>
                  ) : null}
                </div>
              </Panel>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(decisionTarget)}
        title={
          decisionTarget
            ? `${decisionTarget.decision === 'APROBADA' ? 'Aprobar' : 'Rechazar'} ${decisionTarget.item.approvalCode}`
            : 'Confirmar decisión'
        }
        description="Esta decisión quedará registrada de forma permanente en la bitácora de auditoría con su código de trazabilidad."
        onClose={() => {
          setDecisionTarget(null);
          setNote('');
        }}
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="decisionNote" className="block text-xs font-medium text-[var(--ink-ash)] mb-1.5">
              Nota de decisión (opcional)
            </label>
            <textarea
              id="decisionNote"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ej. Aprobado tras verificación de cotización"
              className="w-full rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] p-2.5 text-sm text-[var(--ink-parchment)]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setDecisionTarget(null)}>
              Cancelar
            </Button>
            <Button
              variant={decisionTarget?.decision === 'APROBADA' ? 'primary' : 'danger'}
              disabled={decideMutation.isPending}
              onClick={() => {
                if (!decisionTarget) return;
                decideMutation.mutate({
                  id: decisionTarget.item.approvalCode,
                  decision: decisionTarget.decision,
                  decisionNote: note,
                });
              }}
            >
              {decideMutation.isPending
                ? 'Registrando...'
                : decisionTarget?.decision === 'APROBADA'
                  ? 'Confirmar aprobación'
                  : 'Confirmar rechazo'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
