'use client';

import { createContext, useCallback, useContext, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, CheckCircle2, Copy, Info, X, XCircle } from 'lucide-react';
import { createUuid } from '@/lib/api/client';
import { motionTokens, springs } from '@/lib/motion-tokens';

export type ToastTone = 'success' | 'error' | 'warning' | 'info';

export interface ToastInput {
  tone: ToastTone;
  title: string;
  description?: string;
  traceId?: string;
  durationMs?: number;
}

interface ToastItem extends ToastInput {
  id: string;
}

interface ToastContextValue {
  pushToast: (toast: ToastInput) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const toneStyle: Record<ToastTone, { border: string; icon: React.ReactNode }> = {
  success: {
    border: 'border-l-[var(--status-optimal)]',
    icon: <CheckCircle2 className="h-4 w-4 text-[var(--status-optimal)] shrink-0" />,
  },
  error: {
    border: 'border-l-[var(--status-critical)]',
    icon: <XCircle className="h-4 w-4 text-[var(--status-critical)] shrink-0" />,
  },
  warning: {
    border: 'border-l-[var(--status-warning)]',
    icon: <AlertTriangle className="h-4 w-4 text-[var(--status-warning)] shrink-0" />,
  },
  info: {
    border: 'border-l-[var(--accent-aurea)]',
    icon: <Info className="h-4 w-4 text-[var(--accent-aurea)] shrink-0" />,
  },
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: ToastInput) => {
      const id = createUuid();
      setToasts((prev) => [...prev.slice(-4), { ...toast, id }]);
      const ttl = toast.durationMs ?? (toast.tone === 'error' ? 7500 : 4500);
      window.setTimeout(() => {
        dismissToast(id);
      }, ttl);
    },
    [dismissToast],
  );

  return (
    <ToastContext value={{ pushToast, dismissToast }}>
      {children}
      <div
        aria-live="polite"
        aria-label="Notificaciones"
        className="print-hide fixed bottom-4 right-4 z-[90] flex w-[min(420px,calc(100vw-2rem))] flex-col gap-2 pointer-events-none"
      >
        <AnimatePresence mode="sync">
          {toasts.map((t) => {
            const style = toneStyle[t.tone];
            return (
              <motion.div
                key={t.id}
                layout
                initial={{ opacity: 0, x: motionTokens.distance.xl, scale: motionTokens.scale.subtle }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: motionTokens.distance.xl, scale: motionTokens.scale.subtle }}
                transition={springs.snappy}
                className={`pointer-events-auto border border-[var(--border-strong)] border-l-4 ${style.border} bg-[var(--surface-elevated)] p-3.5 text-[var(--ink-parchment)]`}
              >
                <div className="flex items-start gap-2.5">
                  <div className="mt-0.5">{style.icon}</div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold leading-snug">{t.title}</p>
                    {t.description ? (
                      <p className="mt-0.5 text-xs text-[var(--ink-ash)] leading-relaxed">{t.description}</p>
                    ) : null}
                    {t.traceId ? (
                      <button
                        type="button"
                        onClick={() => navigator.clipboard?.writeText(t.traceId!)}
                        className="mt-1.5 inline-flex items-center gap-1.5 font-telemetry text-[11px] text-[var(--accent-aurea)] hover:underline"
                      >
                        <Copy className="h-3 w-3" />
                        trace_id: {t.traceId.slice(0, 18)}
                      </button>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => dismissToast(t.id)}
                    aria-label="Cerrar notificación"
                    className="p-0.5 text-[var(--ink-muted)] hover:text-[var(--ink-parchment)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast debe usarse dentro de ToastProvider');
  return ctx;
}
