'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Bot, Flame, RotateCcw, Repeat2, ShieldAlert, Zap } from 'lucide-react';
import {
  resetChaosDemo,
  runChaosConcurrency,
  runChaosIdempotency,
  sendAiChat,
  toggleChaosAiCircuit,
  toggleChaosOutboxFailure,
} from '@/lib/api/domain';
import { ApiError } from '@/lib/api/client';
import { useToast } from '@/components/ui/toast';
import { Badge, Button, PageHeading, Panel, PanelHeader } from '@/components/ui/primitives';
import type {
  ChaosConcurrencyResult,
  ChaosIdempotencyResult,
  CircuitState,
} from '@/types/api';

export function ChaosView({ compact = false }: { compact?: boolean }) {
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const [concResult, setConcResult] = useState<ChaosConcurrencyResult | null>(null);
  const [idempResult, setIdempResult] = useState<ChaosIdempotencyResult | null>(null);
  const [outboxFailed, setOutboxFailed] = useState(false);
  const [circuitState, setCircuitState] = useState<CircuitState>('CLOSED');
  const [aiProbeResult, setAiProbeResult] = useState<string | null>(null);

  const concMut = useMutation({
    mutationFn: runChaosConcurrency,
    onSuccess: (res) => {
      setConcResult(res);
      pushToast({
        tone: 'success',
        title: `Concurrencia verificada: ${res.succeeded}×201 / ${res.conflicts}×409`,
        description: `Stock final exacto: ${res.finalStock} (sin sobreventa).`,
      });
      void queryClient.invalidateQueries({ queryKey: ['erp-batches'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-kpis'] });
    },
    onError: (err) => {
      pushToast({
        tone: 'error',
        title: 'Error en prueba de concurrencia',
        description: err instanceof ApiError ? err.message : 'Error',
      });
    },
  });

  const idempMut = useMutation({
    mutationFn: runChaosIdempotency,
    onSuccess: (res) => {
      setIdempResult(res);
      pushToast({
        tone: 'success',
        title: `Idempotencia verificada (${res.kardexMovementsCreated} movimiento)`,
        description: `firstReplayed=${res.firstReplayed}, secondReplayed=${res.secondReplayed}`,
      });
    },
  });

  const outboxMut = useMutation({
    mutationFn: (enabled: boolean) => toggleChaosOutboxFailure(enabled),
    onSuccess: (res) => {
      setOutboxFailed(res.failureSimulationEnabled);
      pushToast({
        tone: res.failureSimulationEnabled ? 'warning' : 'success',
        title: res.failureSimulationEnabled
          ? 'Fallo DLQ activado en InvoiceConsumer'
          : 'Consumidor de facturación restaurado',
      });
    },
  });

  const circuitMut = useMutation({
    mutationFn: (state: CircuitState) => toggleChaosAiCircuit(state),
    onSuccess: (res) => {
      setCircuitState(res.circuitState);
      pushToast({
        tone: res.circuitState === 'CLOSED' ? 'success' : 'warning',
        title: `Circuit Breaker IA: ${res.circuitState}`,
      });
    },
  });

  const resetMut = useMutation({
    mutationFn: resetChaosDemo,
    onSuccess: () => {
      setConcResult(null);
      setIdempResult(null);
      setOutboxFailed(false);
      setCircuitState('CLOSED');
      setAiProbeResult(null);
      pushToast({
        tone: 'success',
        title: 'Escenario demo restaurado (1 clic)',
        description: 'QR-DEMO-CONC-001 (stock=5), BOD-MCH-A desbloqueada, APR-2027-0042 PENDIENTE.',
      });
      void queryClient.invalidateQueries();
    },
  });

  const probeAi = async () => {
    try {
      await sendAiChat('Estado general de bóvedas');
      setAiProbeResult('HTTP 200 — ai-assistant-svc respondió en vivo.');
    } catch (err) {
      if (err instanceof ApiError) {
        setAiProbeResult(
          `HTTP ${err.statusCode} · fallback=${String(err.fallback)} · circuit=${err.circuitState ?? '?'} · reason=${err.reason ?? '?'}`,
        );
      }
    }
  };

  return (
    <div className="space-y-5">
      {!compact ? (
        <PageHeading
          title="Chaos & Defense Simulator"
          subtitle="Demostración en vivo (30 segundos) de los 5 escenarios de resiliencia exclusivamente para SUPER_ADMIN."
          actions={
            <Button
              variant="primary"
              disabled={resetMut.isPending}
              onClick={() => resetMut.mutate()}
            >
              <RotateCcw className="h-4 w-4" />
              {resetMut.isPending ? 'Restaurando...' : 'Reset Demo (1 clic)'}
            </Button>
          }
        />
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        {/* 1. Concurrencia */}
        <Panel>
          <PanelHeader
            title="1. Concurrencia de Inventario (FOR UPDATE)"
            description="20 compras simultáneas sobre QR-DEMO-CONC-001 (stock = 5) → 5 éxitos / 15 conflictos."
            actions={
              <Button size="sm" variant="primary" disabled={concMut.isPending} onClick={() => concMut.mutate()}>
                <Zap className="h-3.5 w-3.5" />
                Lanzar 20 compras
              </Button>
            }
          />
          <div className="p-5">
            {concResult ? (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <Badge tone="optimal" mono>201 Éxito: {concResult.succeeded}</Badge>
                  <Badge tone="critical" mono>409 Conflicto: {concResult.conflicts}</Badge>
                  <Badge tone="aurea" mono>Stock final: {concResult.finalStock}</Badge>
                </div>
                <div className="h-[150px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={[
                        { name: '201 Aceptadas', count: concResult.succeeded },
                        { name: '409 Rechazadas', count: concResult.conflicts },
                      ]}
                    >
                      <XAxis dataKey="name" tick={{ fill: 'var(--ink-ash)', fontSize: 11 }} />
                      <YAxis tick={{ fill: 'var(--ink-ash)', fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="count" radius={[2, 2, 0, 0]}>
                        <Cell fill="#3CD099" />
                        <Cell fill="#E35A5A" />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[var(--ink-muted)]">
                Pulsa &ldquo;Lanzar 20 compras&rdquo; para demostrar el bloqueo pesimista PostgreSQL.
              </p>
            )}
          </div>
        </Panel>

        {/* 2. Idempotencia */}
        <Panel>
          <PanelHeader
            title="2. Idempotencia (Idempotency-Key)"
            description="Envía la misma venta dos veces con idéntica clave → 1 solo movimiento en kardex."
            actions={
              <Button size="sm" variant="secondary" disabled={idempMut.isPending} onClick={() => idempMut.mutate()}>
                <Repeat2 className="h-3.5 w-3.5" />
                Probar replay
              </Button>
            }
          />
          <div className="p-5 text-xs">
            {idempResult ? (
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2">
                  <Badge tone="optimal" mono>firstReplayed: {String(idempResult.firstReplayed)}</Badge>
                  <Badge tone="warning" mono>secondReplayed: {String(idempResult.secondReplayed)}</Badge>
                  <Badge tone="aurea" mono>kardex: {idempResult.kardexMovementsCreated}</Badge>
                </div>
                <p className="font-telemetry text-[11px] text-[var(--ink-ash)] break-all">
                  key: {idempResult.idempotencyKey}
                </p>
                <p className="text-[var(--status-optimal)]">
                  sameOrderId: {String(idempResult.sameOrderId)} — consistencia verificada.
                </p>
              </div>
            ) : (
              <p className="text-[var(--ink-muted)]">
                Verifica que reintentos de red jamás dupliquen facturas ni descuentos.
              </p>
            )}
          </div>
        </Panel>

        {/* 3. Outbox / DLQ */}
        <Panel>
          <PanelHeader
            title="3. Fallo Parcial Outbox → DLQ → Compensación"
            description="Alterna fallo simulado en consumidor de facturación RabbitMQ."
            actions={
              <Button
                size="sm"
                variant={outboxFailed ? 'optimal' : 'danger'}
                disabled={outboxMut.isPending}
                onClick={() => outboxMut.mutate(!outboxFailed)}
              >
                <Flame className="h-3.5 w-3.5" />
                {outboxFailed ? 'Desactivar fallo' : 'Activar fallo DLQ'}
              </Button>
            }
          />
          <div className="p-5 text-xs space-y-2">
            <Badge tone={outboxFailed ? 'critical' : 'optimal'} mono>
              failureSimulationEnabled: {String(outboxFailed)}
            </Badge>
            <p className="text-[var(--ink-ash)] leading-relaxed">
              Con fallo activo: <code>erp.invoice.requested</code> reintenta 3 veces → <code>erp.invoice.dlq</code> →
              devuelve stock bajo <code>FOR UPDATE</code> y marca la venta como <code>COMPENSADA</code>.
            </p>
          </div>
        </Panel>

        {/* 4. Circuit Breaker IA */}
        <Panel>
          <PanelHeader
            title="4. Circuit Breaker IA (Degradación Controlada)"
            description="Fuerza el estado del circuito hacia ai-assistant-svc (:8001)."
          />
          <div className="p-5 space-y-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              {(['CLOSED', 'OPEN', 'HALF_OPEN'] as CircuitState[]).map((st) => (
                <Button
                  key={st}
                  size="sm"
                  variant={circuitState === st ? 'primary' : 'secondary'}
                  onClick={() => circuitMut.mutate(st)}
                >
                  {st}
                </Button>
              ))}
              <Button size="sm" variant="ghost" onClick={() => void probeAi()}>
                <Bot className="h-3.5 w-3.5" />
                Probar /ai/chat
              </Button>
            </div>
            {aiProbeResult ? (
              <div className="border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-2.5 font-telemetry text-[11px] text-[var(--accent-aurea)] rounded-sm">
                <ShieldAlert className="inline h-3.5 w-3.5 mr-1.5" />
                {aiProbeResult}
              </div>
            ) : null}
          </div>
        </Panel>
      </div>
    </div>
  );
}
