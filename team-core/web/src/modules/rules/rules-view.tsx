'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Fingerprint, Save, Zap } from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-provider';
import { fetchRules, updateRule } from '@/lib/api/domain';
import { bindUserBiometric, fetchUsers } from '@/lib/api/auth';
import { canEditRules, canEnrollBiometric, canViewUsers } from '@/lib/rbac/permissions';
import { ApiError } from '@/lib/api/client';
import { useToast } from '@/components/ui/toast';
import { Badge, Button, PageHeading, Panel, PanelHeader } from '@/components/ui/primitives';
import { EmptyState, Modal, Skeleton } from '@/components/ui/overlays';
import type { AuthUserProfile, IotAlertRuleItem } from '@/types/api';

const SHA256_REGEX = /^sha256:[a-f0-9]{64}$/;

export function RulesAndUsersView() {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const editable = canEditRules(user?.role);
  const allowUsers = canViewUsers(user?.role);
  const allowEnroll = canEnrollBiometric(user?.role);

  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [enrollTarget, setEnrollTarget] = useState<AuthUserProfile | null>(null);
  const [empCode, setEmpCode] = useState('');
  const [tplHash, setTplHash] = useState('');
  const [deviceId, setDeviceId] = useState('bio-01');

  const rulesQuery = useQuery({ queryKey: ['iot-rules'], queryFn: fetchRules });
  const usersQuery = useQuery({
    queryKey: ['users-list'],
    queryFn: fetchUsers,
    enabled: allowUsers,
  });

  const updateMutation = useMutation({
    mutationFn: ({
      code,
      paramsJson,
      isActive,
    }: {
      code: string;
      paramsJson: Record<string, unknown>;
      isActive: boolean;
    }) => updateRule(code, { paramsJson, isActive }),
    onSuccess: (rule) => {
      pushToast({
        tone: 'success',
        title: `Regla ${rule.code} actualizada en caliente`,
        description: 'Los nuevos umbrales entraron en vigencia inmediatamente sin reiniciar el sistema.',
      });
      void queryClient.invalidateQueries({ queryKey: ['iot-rules'] });
    },
    onError: (err) => {
      pushToast({
        tone: 'error',
        title: 'No se pudo actualizar la regla',
        description: err instanceof ApiError ? err.message : 'Error inesperado',
        traceId: err instanceof ApiError ? err.trace_id : undefined,
      });
    },
  });

  const enrollMutation = useMutation({
    mutationFn: () => {
      if (!enrollTarget) throw new Error('Usuario requerido');
      if (!SHA256_REGEX.test(tplHash.trim())) {
        throw new Error('Formato inválido: debe coincidir exactamente con ^sha256:[a-f0-9]{64}$');
      }
      return bindUserBiometric(enrollTarget.id, {
        employeeCode: empCode.trim(),
        templateHash: tplHash.trim(),
        deviceId: deviceId.trim() || 'bio-01',
      });
    },
    onSuccess: (bio) => {
      pushToast({
        tone: 'success',
        title: `Hash biométrico vinculado (${bio.employeeCode})`,
        description: 'Solo se almacenó el digest SHA-256 (cero imágenes crudas).',
      });
      setEnrollTarget(null);
      setEmpCode('');
      setTplHash('');
      void queryClient.invalidateQueries({ queryKey: ['users-list'] });
    },
    onError: (err) => {
      pushToast({
        tone: 'error',
        title: 'Enrolamiento rechazado',
        description: err instanceof ApiError ? err.message : err instanceof Error ? err.message : 'Error',
      });
    },
  });

  const saveRuleFromRuleObj = (r: IotAlertRuleItem, overrideParams?: Record<string, unknown>) => {
    let params = overrideParams;
    if (!params) {
      const raw = drafts[r.code];
      if (raw) {
        try {
          params = JSON.parse(raw) as Record<string, unknown>;
        } catch {
          pushToast({ tone: 'error', title: `JSON inválido en ${r.code}` });
          return;
        }
      } else {
        params = r.paramsJson;
      }
    }
    updateMutation.mutate({ code: r.code, paramsJson: params, isActive: r.isActive });
  };

  return (
    <div className="space-y-6">
      <PageHeading
        title="Reglas Dinámicas IoT e Identidad"
        subtitle="Ajusta los umbrales ambientales y biométricos en tiempo real y administra el registro seguro de huellas dactilares."
      />

      {rulesQuery.isLoading ? (
        <Skeleton className="h-56" />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {(rulesQuery.data ?? []).map((rule) => {
            const textValue = drafts[rule.code] ?? JSON.stringify(rule.paramsJson, null, 2);
            return (
              <Panel key={rule.code} className="p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-telemetry text-sm font-semibold text-[var(--accent-aurea)]">
                        {rule.code}
                      </span>
                      <Badge
                        tone={
                          rule.severity === 'CRITICA'
                            ? 'critical'
                            : rule.severity === 'ALTA'
                              ? 'warning'
                              : 'neutral'
                        }
                        mono
                      >
                        {rule.severity}
                      </Badge>
                    </div>
                    <Badge tone={rule.isActive ? 'optimal' : 'neutral'}>
                      {rule.isActive ? 'Activa' : 'Inactiva'}
                    </Badge>
                  </div>
                  <h3 className="mt-2 text-sm font-semibold text-[var(--ink-parchment)]">{rule.name}</h3>
                  <p className="mt-0.5 text-xs text-[var(--ink-ash)]">{rule.description}</p>

                  <textarea
                    rows={5}
                    disabled={!editable}
                    value={textValue}
                    onChange={(e) => setDrafts((d) => ({ ...d, [rule.code]: e.target.value }))}
                    className="mt-3 w-full rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] p-2.5 font-telemetry text-xs text-[var(--ink-parchment)] disabled:opacity-70"
                  />
                </div>

                {editable ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={updateMutation.isPending}
                      onClick={() => saveRuleFromRuleObj(rule)}
                    >
                      <Save className="h-3.5 w-3.5" />
                      Guardar umbral
                    </Button>
                    {rule.code === 'R-CLIM-01' ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={updateMutation.isPending}
                        onClick={() => {
                          const next = { ...rule.paramsJson, tempMaxC: 19.0 };
                          setDrafts((d) => ({ ...d, 'R-CLIM-01': JSON.stringify(next, null, 2) }));
                          saveRuleFromRuleObj(rule, next);
                        }}
                      >
                        <Zap className="h-3.5 w-3.5 text-[var(--accent-aurea)]" />
                        Defensa rápida: 19 °C
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </Panel>
            );
          })}
        </div>
      )}

      {allowUsers ? (
        <Panel>
          <PanelHeader
            title="Usuarios y enrolamiento biométrico SHA-256"
            description="Regla de Oro Biométrica: jamás se almacenan imágenes ni templates crudos, únicamente digests ^sha256:[a-f0-9]{64}$."
          />
          <div className="overflow-x-auto">
            {(usersQuery.data ?? []).length === 0 ? (
              <div className="p-5">
                <EmptyState title="Sin usuarios cargados" description="No se recibieron registros de /users." />
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-hairline)] bg-[var(--surface-elevated)] text-[var(--ink-ash)]">
                  <tr>
                    <th className="px-4 py-2.5">Nombre</th>
                    <th className="px-4 py-2.5">Correo</th>
                    <th className="px-4 py-2.5">Rol</th>
                    <th className="px-4 py-2.5">Sede</th>
                    <th className="px-4 py-2.5">Biometría</th>
                    {allowEnroll ? <th className="px-4 py-2.5 text-right">Acción</th> : null}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {usersQuery.data?.map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-2.5 font-semibold">{u.fullName}</td>
                      <td className="px-4 py-2.5 font-telemetry text-[11px] text-[var(--ink-ash)]">{u.email}</td>
                      <td className="px-4 py-2.5"><Badge mono>{u.role}</Badge></td>
                      <td className="px-4 py-2.5 font-telemetry">{u.siteId ?? 'GLOBAL'}</td>
                      <td className="px-4 py-2.5">
                        {u.biometric?.isActive ? (
                          <Badge tone="optimal" mono>{u.biometric.employeeCode}</Badge>
                        ) : (
                          <Badge tone="neutral">Sin vincular</Badge>
                        )}
                      </td>
                      {allowEnroll ? (
                        <td className="px-4 py-2.5 text-right">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setEnrollTarget(u);
                              setEmpCode(u.biometric?.employeeCode ?? '');
                              setDeviceId(u.biometric?.deviceId ?? 'bio-01');
                            }}
                          >
                            <Fingerprint className="h-3.5 w-3.5" />
                            Enrolar hash
                          </Button>
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </Panel>
      ) : null}

      <Modal
        open={Boolean(enrollTarget)}
        title={`Vincular hash biométrico — ${enrollTarget?.fullName ?? ''}`}
        description="Solo formato sha256:<64 hex minúsculas>. Prohibido subir imágenes."
        onClose={() => setEnrollTarget(null)}
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="block text-[var(--ink-ash)] mb-1">Código de empleado</label>
            <input
              value={empCode}
              onChange={(e) => setEmpCode(e.target.value)}
              placeholder="EMP-GER-001"
              className="h-9 w-full rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-3 font-telemetry"
            />
          </div>
          <div>
            <label className="block text-[var(--ink-ash)] mb-1">templateHash (SHA-256)</label>
            <input
              value={tplHash}
              onChange={(e) => setTplHash(e.target.value)}
              placeholder="sha256:9f86d081884c7d659a2feaa0c55ad015..."
              className="h-9 w-full rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-3 font-telemetry"
            />
          </div>
          <div>
            <label className="block text-[var(--ink-ash)] mb-1">Terminal</label>
            <input
              value={deviceId}
              onChange={(e) => setDeviceId(e.target.value)}
              className="h-9 w-full rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-3 font-telemetry"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setEnrollTarget(null)}>Cancelar</Button>
            <Button
              variant="primary"
              disabled={enrollMutation.isPending}
              onClick={() => enrollMutation.mutate()}
            >
              Guardar hash
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
