'use client';

import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, Copy, Inbox, X } from 'lucide-react';
import { motionTokens, springs } from '@/lib/motion-tokens';
import { Button } from '@/components/ui/primitives';

export function Modal({
  open,
  title,
  description,
  onClose,
  children,
  maxWidthClass = 'max-w-lg',
}: {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidthClass?: string;
}) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusables = () =>
      Array.from(
        panelRef.current?.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      ).filter((el) => !el.hasAttribute('disabled'));

    const first = focusables()[0];
    first?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab') {
        const list = focusables();
        if (list.length === 0) return;
        const firstEl = list[0];
        const lastEl = list[list.length - 1];
        if (e.shiftKey && document.activeElement === firstEl) {
          e.preventDefault();
          lastEl.focus();
        } else if (!e.shiftKey && document.activeElement === lastEl) {
          e.preventDefault();
          firstEl.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <div key="modal-root" className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <motion.div
            key="modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: motionTokens.duration.fast }}
            onClick={onClose}
            className="absolute inset-0 bg-[#0A0705]/75 backdrop-blur-[2px]"
          />
          <motion.div
            key="modal-panel"
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ opacity: 0, scale: motionTokens.scale.press, y: motionTokens.distance.sm }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: motionTokens.scale.press, y: motionTokens.distance.sm }}
            transition={springs.gentle}
            className={`relative z-10 w-full ${maxWidthClass} max-h-[90vh] overflow-y-auto border border-[var(--border-strong)] bg-[var(--surface-elevated)] rounded-sm`}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-hairline)] px-5 py-4">
              <div>
                <h3 className="text-base font-semibold text-[var(--ink-parchment)]">{title}</h3>
                {description ? (
                  <p className="mt-0.5 text-xs text-[var(--ink-ash)]">{description}</p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar diálogo"
                className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink-parchment)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5">{children}</div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}

export function Drawer({
  open,
  title,
  subtitle,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <div key="drawer-root" className="fixed inset-0 z-[65] flex justify-end">
          <motion.div
            key="drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: motionTokens.duration.fast }}
            onClick={onClose}
            className="absolute inset-0 bg-[#0A0705]/60"
          />
          <motion.aside
            key="drawer-panel"
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={springs.gentle}
            className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-[var(--border-strong)] bg-[var(--surface-panel)]"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-hairline)] px-5 py-4">
              <div>
                <h3 className="text-base font-semibold text-[var(--ink-parchment)]">{title}</h3>
                {subtitle ? (
                  <p className="mt-0.5 text-xs text-[var(--ink-ash)] font-telemetry">{subtitle}</p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar panel"
                className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink-parchment)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">{children}</div>
          </motion.aside>
        </div>
      ) : null}
    </AnimatePresence>
  );
}

export function ErrorBanner({
  title,
  message,
  traceId,
  onRetry,
}: {
  title: string;
  message: string;
  traceId?: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="border border-[var(--status-critical)]/45 border-l-4 border-l-[var(--status-critical)] bg-[var(--status-critical-soft)] p-4 rounded-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <AlertCircle className="h-4 w-4 text-[var(--status-critical)] mt-0.5 shrink-0" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[var(--ink-parchment)]">{title}</p>
            <p className="mt-1 text-xs text-[var(--ink-ash)] leading-relaxed">{message}</p>
            {traceId ? (
              <button
                type="button"
                onClick={() => navigator.clipboard?.writeText(traceId)}
                className="mt-2 inline-flex items-center gap-1.5 font-telemetry text-[11px] text-[var(--accent-aurea)] hover:underline"
              >
                <Copy className="h-3 w-3" />
                Copiar trace_id: {traceId}
              </button>
            ) : null}
          </div>
        </div>
        {onRetry ? (
          <Button size="sm" variant="secondary" onClick={onRetry}>
            Reintentar
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center border border-dashed border-[var(--border-strong)] bg-[var(--surface-inset)]/60 px-6 py-12 text-center rounded-sm">
      <div className="mb-3 text-[var(--ink-muted)]">
        {icon ?? <Inbox className="h-8 w-8 stroke-[1.5]" />}
      </div>
      <p className="text-sm font-semibold text-[var(--ink-parchment)]">{title}</p>
      <p className="mt-1 max-w-md text-xs text-[var(--ink-ash)] leading-relaxed">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-sm bg-[var(--surface-elevated)] ${className ?? 'h-6 w-full'}`}
    />
  );
}

export function TabsNav<T extends string>({
  tabs,
  active,
  onChange,
}: {
  tabs: ReadonlyArray<{ id: T; label: string; count?: number }>;
  active: T;
  onChange: (id: T) => void;
}) {
  return (
    <div
      role="tablist"
      className="flex flex-wrap items-center gap-1 border-b border-[var(--border-hairline)] mb-5"
    >
      {tabs.map((tab) => {
        const isActive = tab.id === active;
        return (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={`relative px-3.5 py-2.5 text-sm transition-colors cursor-pointer whitespace-nowrap ${
              isActive
                ? 'text-[var(--ink-parchment)] font-semibold'
                : 'text-[var(--ink-ash)] hover:text-[var(--ink-parchment)]'
            }`}
          >
            <span>{tab.label}</span>
            {typeof tab.count === 'number' ? (
              <span className="ml-1.5 font-telemetry text-[11px] text-[var(--ink-muted)]">
                {tab.count}
              </span>
            ) : null}
            {isActive ? (
              <motion.span
                layoutId="tab-underline"
                transition={springs.snappy}
                className="absolute inset-x-0 bottom-[-1px] h-[2px] bg-[var(--accent-aurea)]"
              />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
