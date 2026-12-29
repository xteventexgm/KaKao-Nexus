'use client';

import clsx from 'clsx';
import { motion } from 'motion/react';
import { motionTokens, springs } from '@/lib/motion-tokens';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'optimal';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--accent-aurea)] text-[#120D0A] border border-[var(--accent-aurea)] hover:bg-[var(--accent-aurea-hover)] font-semibold',
  secondary:
    'bg-[var(--surface-elevated)] text-[var(--ink-parchment)] border border-[var(--border-strong)] hover:border-[var(--accent-aurea)]',
  ghost:
    'bg-transparent text-[var(--ink-ash)] border border-transparent hover:bg-[var(--surface-elevated)] hover:text-[var(--ink-parchment)]',
  danger:
    'bg-[var(--status-critical-soft)] text-[var(--status-critical)] border border-[var(--status-critical)]/45 hover:bg-[var(--status-critical)] hover:text-[#FFFFFF]',
  optimal:
    'bg-[var(--status-optimal-soft)] text-[var(--status-optimal)] border border-[var(--status-optimal)]/45 hover:bg-[var(--status-optimal)] hover:text-[#120D0A]',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-9 px-4 text-sm gap-2',
  lg: 'h-11 px-5 text-sm gap-2',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  className,
  disabled,
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  return (
    <motion.button
      type={type}
      disabled={disabled}
      whileTap={disabled ? undefined : { scale: motionTokens.scale.press }}
      transition={springs.tactile}
      className={clsx(
        'inline-flex items-center justify-center rounded-sm transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap',
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
      {...(rest as React.ComponentPropsWithoutRef<typeof motion.button>)}
    >
      {children}
    </motion.button>
  );
}

export function Panel({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={clsx(
        'border border-[var(--border-hairline)] bg-[var(--surface-panel)] rounded-sm',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function PanelHeader({
  title,
  description,
  actions,
  className,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={clsx(
        'flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-hairline)] px-5 py-4',
        className,
      )}
    >
      <div className="min-w-0">
        <h2 className="text-base font-semibold text-[var(--ink-parchment)] leading-snug">{title}</h2>
        {description ? (
          <p className="mt-0.5 text-xs text-[var(--ink-ash)] leading-relaxed">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex items-center gap-2 shrink-0">{actions}</div> : null}
    </div>
  );
}

type BadgeTone = 'neutral' | 'aurea' | 'optimal' | 'warning' | 'critical';

const badgeToneClasses: Record<BadgeTone, string> = {
  neutral: 'bg-[var(--surface-elevated)] text-[var(--ink-ash)] border-[var(--border-strong)]',
  aurea: 'bg-[var(--accent-aurea-soft)] text-[var(--accent-aurea)] border-[var(--accent-aurea)]/40',
  optimal: 'bg-[var(--status-optimal-soft)] text-[var(--status-optimal)] border-[var(--status-optimal)]/40',
  warning: 'bg-[var(--status-warning-soft)] text-[var(--status-warning)] border-[var(--status-warning)]/40',
  critical: 'bg-[var(--status-critical-soft)] text-[var(--status-critical)] border-[var(--status-critical)]/40',
};

export function Badge({
  children,
  tone = 'neutral',
  mono = false,
  className,
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
  mono?: boolean;
  className?: string;
}) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-[11px] font-medium leading-tight whitespace-nowrap',
        badgeToneClasses[tone],
        mono && 'font-telemetry',
        className,
      )}
    >
      {children}
    </span>
  );
}

export function PageHeading({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-hairline)] pb-5 mb-6">
      <div className="min-w-0 max-w-3xl">
        <h1 className="font-display text-2xl sm:text-3xl font-medium tracking-tight text-[var(--ink-parchment)] leading-tight">
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-1.5 text-sm text-[var(--ink-ash)] leading-relaxed">{subtitle}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div> : null}
    </header>
  );
}
