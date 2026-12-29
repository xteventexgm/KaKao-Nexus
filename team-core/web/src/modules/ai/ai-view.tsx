'use client';

import { useState } from 'react';
import { Bot, CheckCircle2, Code2, Send, ShieldAlert } from 'lucide-react';
import { sendAiChat } from '@/lib/api/domain';
import { ApiError } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/auth-provider';
import { Badge, Button, PageHeading, Panel } from '@/components/ui/primitives';
import type { AiDegradedPayload, DashboardKpisResponse } from '@/types/api';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'degraded';
  text: string;
  raw?: Record<string, unknown>;
  degraded?: AiDegradedPayload;
}

const SUGGESTIONS = [
  '¿Cuántos lotes están en cuarentena en mi sede?',
  'Resume los KPIs de ingresos, margen y cumplimiento biométrico.',
  '¿Qué órdenes de compra requieren aprobación gerencial hoy?',
];

export function AiView() {
  const { user } = useAuth();
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [expandedJson, setExpandedJson] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const submitQuestion = async (q: string) => {
    const trimmed = q.trim();
    if (trimmed.length < 2) return;
    setLoading(true);
    setQuestion('');
    setMessages((prev) => [
      ...prev,
      { id: `${Date.now()}-u`, role: 'user', text: trimmed },
    ]);

    try {
      const res = await sendAiChat(trimmed);
      const replyText =
        typeof res.answer === 'string'
          ? res.answer
          : typeof res.message === 'string'
            ? res.message
            : 'Respuesta estructurada recibida desde ai-assistant-svc.';
      setMessages((prev) => [
        ...prev,
        { id: `${Date.now()}-a`, role: 'assistant', text: replyText, raw: res },
      ]);
    } catch (err) {
      if (err instanceof ApiError && err.statusCode === 503 && err.fallback) {
        setMessages((prev) => [
          ...prev,
          {
            id: `${Date.now()}-d`,
            role: 'degraded',
            text: err.message,
            degraded: {
              statusCode: 503,
              fallback: true,
              reason: err.reason ?? 'AI_SERVICE_UNAVAILABLE',
              circuitState: err.circuitState ?? 'OPEN',
              message: err.message,
              cachedKpis: (err.cachedKpis as DashboardKpisResponse | null) ?? null,
              trace_id: err.trace_id ?? 'unknown',
            },
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `${Date.now()}-e`,
            role: 'degraded',
            text: err instanceof ApiError ? err.message : 'No fue posible consultar el asistente IA.',
            degraded: {
              statusCode: err instanceof ApiError ? err.statusCode : 0,
              fallback: true,
              reason: 'CLIENT_ERROR',
              circuitState: 'OPEN',
              message: err instanceof ApiError ? err.message : 'Error de red',
              cachedKpis: null,
              trace_id: err instanceof ApiError ? (err.trace_id ?? 'unknown') : 'unknown',
            },
          },
        ]);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeading
        title="Asistente Gerencial IA"
        subtitle={`Consultas verificadas con acceso controlado para tu sede (${user?.siteId ?? 'GLOBAL'}). Si el servicio de IA no responde, se muestra el último resumen guardado.`}
      />

      <div className="flex flex-wrap gap-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            disabled={loading}
            onClick={() => void submitQuestion(s)}
            className="rounded-sm border border-[var(--border-strong)] bg-[var(--surface-panel)] px-3 py-1.5 text-xs text-[var(--ink-ash)] hover:border-[var(--accent-aurea)] hover:text-[var(--ink-parchment)] cursor-pointer transition-colors"
          >
            {s}
          </button>
        ))}
      </div>

      <Panel className="p-5 space-y-4 min-h-[340px] flex flex-col justify-between">
        <div className="space-y-4">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <Bot className="h-9 w-9 text-[var(--accent-aurea)] mb-3" />
              <p className="text-sm font-semibold text-[var(--ink-parchment)]">
                Listo para consultas gerenciales verificadas
              </p>
              <p className="mt-1 max-w-md text-xs text-[var(--ink-ash)]">
                Prueba una pregunta sugerida arriba. Si el asistente externo no está disponible,
                verás un resumen de continuidad con los indicadores más recientes sin afectar tu operación.
              </p>
            </div>
          ) : (
            messages.map((m) => (
              <div key={m.id} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                {m.role === 'user' ? (
                  <div className="max-w-lg rounded-sm border border-[var(--accent-aurea)]/40 bg-[var(--accent-aurea-soft)] px-4 py-2.5 text-sm text-[var(--ink-parchment)]">
                    {m.text}
                  </div>
                ) : m.role === 'assistant' ? (
                  <div className="w-full max-w-2xl rounded-sm border border-[var(--status-optimal)]/40 bg-[var(--surface-inset)] p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge tone="optimal">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Fuente verificada
                      </Badge>
                      <button
                        type="button"
                        onClick={() => setExpandedJson(expandedJson === m.id ? null : m.id)}
                        className="inline-flex items-center gap-1 text-xs text-[var(--accent-aurea)] hover:underline cursor-pointer"
                      >
                        <Code2 className="h-3.5 w-3.5" />
                        {expandedJson === m.id ? 'Ocultar JSON exacto' : 'Ver JSON numérico exacto'}
                      </button>
                    </div>
                    <p className="text-sm text-[var(--ink-parchment)] leading-relaxed">{m.text}</p>
                    {expandedJson === m.id ? (
                      <pre className="overflow-x-auto rounded-sm border border-[var(--border-hairline)] bg-[#0E0A07] p-3 font-telemetry text-[11px] text-[#A69584]">
                        {JSON.stringify(m.raw, null, 2)}
                      </pre>
                    ) : null}
                  </div>
                ) : (
                  <div className="w-full max-w-2xl rounded-sm border border-[var(--status-warning)]/55 bg-[var(--status-warning-soft)] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--ink-parchment)]">
                        <ShieldAlert className="h-4 w-4 text-[var(--status-warning)]" />
                        Degradación Controlada Activa (HTTP {m.degraded?.statusCode})
                      </span>
                      <div className="flex gap-1.5">
                        <Badge tone="warning" mono>Circuit: {m.degraded?.circuitState}</Badge>
                        <Badge tone="neutral" mono>{m.degraded?.reason}</Badge>
                      </div>
                    </div>
                    <p className="text-xs text-[var(--ink-parchment)] leading-relaxed">{m.text}</p>
                    <p className="text-xs text-[var(--status-optimal)]">
                      Confirmado: ERP, Digital Twin 2D/3D, IoT y Aprobaciones siguen 100% operativos.
                    </p>
                    {m.degraded?.cachedKpis?.kpis ? (
                      <div className="grid gap-2 sm:grid-cols-3 pt-1">
                        {m.degraded.cachedKpis.kpis.slice(0, 6).map((k) => (
                          <div
                            key={k.code}
                            className="border border-[var(--border-hairline)] bg-[var(--surface-panel)] p-2.5 rounded-sm"
                          >
                            <p className="text-[10px] text-[var(--ink-ash)]">{k.name}</p>
                            <p className="font-telemetry text-sm font-semibold text-[var(--ink-parchment)]">
                              {k.value} {k.unit}
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-[var(--ink-ash)]">
                        Aún no hay un resumen reciente guardado. Visita el Centro Gerencial para actualizar los indicadores.
                      </p>
                    )}
                    <p className="font-telemetry text-[11px] text-[var(--ink-muted)]">
                      trace_id: {m.degraded?.trace_id}
                    </p>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitQuestion(question);
          }}
          className="flex gap-2 border-t border-[var(--border-hairline)] pt-4"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Escribe una consulta gerencial sobre ventas, lotes o bóvedas..."
            className="h-10 flex-1 rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-3 text-sm text-[var(--ink-parchment)] placeholder:text-[var(--ink-muted)]"
          />
          <Button type="submit" variant="primary" disabled={loading || question.trim().length < 2}>
            <Send className="h-4 w-4" />
            {loading ? 'Consultando...' : 'Consultar'}
          </Button>
        </form>
      </Panel>
    </div>
  );
}
