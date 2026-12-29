'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  Bot,
  Boxes,
  ChevronLeft,
  ChevronRight,
  Command,
  FileSearch,
  FlaskConical,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Presentation,
  Radio,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-provider';
import { useTheme } from '@/lib/theme/theme-provider';
import { useRealtime } from '@/lib/realtime/realtime-provider';
import { canAccessRoute, isReadOnlyAuditor } from '@/lib/rbac/permissions';
import { Badge, Button } from '@/components/ui/primitives';
import { Drawer, Modal } from '@/components/ui/overlays';
import { PageTransition } from '@/components/motion/transitions';
import type { Role } from '@/types/api';

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  group: 'Operación' | 'Inteligencia' | 'Gobernanza';
}

const NAV_ITEMS: ReadonlyArray<NavItem> = [
  { href: '/dashboard', label: 'Centro Gerencial', icon: LayoutDashboard, group: 'Operación' },
  { href: '/twin', label: 'Digital Twin 2D/3D', icon: Radio, group: 'Operación' },
  { href: '/approvals', label: 'Aprobaciones SoD', icon: ShieldCheck, group: 'Operación' },
  { href: '/erp', label: 'ERP Multi-Sede', icon: Boxes, group: 'Operación' },
  { href: '/scm', label: 'Abastecimiento SCM', icon: Truck, group: 'Operación' },
  { href: '/crm', label: 'CRM 360°', icon: Users, group: 'Operación' },
  { href: '/ai', label: 'Asistente IA', icon: Bot, group: 'Inteligencia' },
  { href: '/presentation', label: 'Modo Presentación', icon: Presentation, group: 'Inteligencia' },
  { href: '/settings/rules', label: 'Reglas e Identidad', icon: SlidersHorizontal, group: 'Gobernanza' },
  { href: '/audit', label: 'Auditoría Inmutable', icon: FileSearch, group: 'Gobernanza' },
  { href: '/chaos', label: 'Chaos Simulator', icon: FlaskConical, group: 'Gobernanza' },
];

const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: 'Super Admin',
  GERENTE_GENERAL: 'Gerente General',
  GERENTE_SEDE: 'Gerente de Sede',
  OPERADOR_BODEGA: 'Operador Bodega',
  VENDEDOR_CRM: 'Vendedor CRM',
  AUDITOR: 'Auditor (Lectura)',
};

export function PortalShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading, logout, traceLogs, clearTraceLogs } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { mode, alerts } = useRealtime();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState('');
  const [traceDrawerOpen, setTraceDrawerOpen] = useState(false);

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace('/login');
    }
  }, [isLoading, user, router]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const visibleNav = useMemo(() => {
    if (!user) return [];
    return NAV_ITEMS.filter((item) => canAccessRoute(user.role, item.href));
  }, [user]);

  const filteredCommands = useMemo(() => {
    const q = commandQuery.trim().toLowerCase();
    const list = visibleNav;
    if (!q) return list;
    return list.filter((i) => i.label.toLowerCase().includes(q) || i.href.toLowerCase().includes(q));
  }, [visibleNav, commandQuery]);

  const unreadAlerts = useMemo(() => alerts.filter((a) => !a.acknowledged).length, [alerts]);

  if (isLoading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--surface-vault)] text-[var(--ink-ash)]">
        <div className="flex items-center gap-3 text-sm">
          <img
            src="/assets/brand/aurea-kakao-mark.svg"
            alt="Aurea Kakao"
            className="h-8 w-8 animate-pulse"
          />
          <span>Preparando sesión segura...</span>
        </div>
      </div>
    );
  }

  const connectionBadge =
    mode === 'WS_LIVE'
      ? { label: 'EN VIVO WS', tone: 'optimal' as const }
      : mode === 'SSE_FALLBACK'
        ? { label: 'RESPALDO SSE', tone: 'warning' as const }
        : mode === 'RECONNECTING'
          ? { label: 'RECONECTANDO', tone: 'warning' as const }
          : { label: 'SIN ENLACE', tone: 'critical' as const };

  const routeAllowed = canAccessRoute(user.role, pathname);
  const logoSrc =
    theme === 'light'
      ? '/assets/brand/aurea-kakao-logo-dark.svg'
      : '/assets/brand/aurea-kakao-logo.svg';

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-[var(--border-hairline)] px-4">
        <Link href={visibleNav[0]?.href ?? '/twin'} className="flex items-center gap-2.5 min-w-0">
          {collapsed ? (
            <img src="/assets/brand/aurea-kakao-mark.svg" alt="KAKAO NEXUS" className="h-8 w-8 shrink-0" />
          ) : (
            <img src={logoSrc} alt="KAKAO NEXUS" className="h-9 w-auto shrink-0" />
          )}
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Cerrar menú"
          className="lg:hidden p-1 text-[var(--ink-muted)] hover:text-[var(--ink-parchment)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav aria-label="Navegación principal" className="flex-1 overflow-y-auto py-4 px-2.5 space-y-5">
        {(['Operación', 'Inteligencia', 'Gobernanza'] as const).map((group) => {
          const items = visibleNav.filter((i) => i.group === group);
          if (items.length === 0) return null;
          return (
            <div key={group}>
              {!collapsed ? (
                <p className="px-2.5 mb-1.5 text-[11px] font-medium text-[var(--ink-muted)]">
                  {group}
                </p>
              ) : null}
              <ul className="space-y-0.5">
                {items.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        title={collapsed ? item.label : undefined}
                        className={`flex items-center gap-2.5 rounded-sm px-2.5 py-2 text-sm transition-colors ${
                          active
                            ? 'bg-[var(--accent-aurea-soft)] text-[var(--accent-aurea)] font-medium border-l-2 border-[var(--accent-aurea)]'
                            : 'text-[var(--ink-ash)] hover:bg-[var(--surface-elevated)] hover:text-[var(--ink-parchment)] border-l-2 border-transparent'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        {!collapsed ? <span className="truncate">{item.label}</span> : null}
                        {!collapsed && item.href === '/twin' && unreadAlerts > 0 ? (
                          <span className="ml-auto font-telemetry text-[11px] text-[var(--status-critical)]">
                            {unreadAlerts}
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-[var(--border-hairline)] p-3 space-y-2">
        {!collapsed ? (
          <div className="px-2 py-1.5 bg-[var(--surface-inset)] border border-[var(--border-hairline)] rounded-sm">
            <p className="text-xs font-semibold text-[var(--ink-parchment)] truncate">{user.fullName}</p>
            <p className="text-[11px] text-[var(--ink-ash)] truncate">{ROLE_LABELS[user.role]}</p>
            <p className="mt-0.5 font-telemetry text-[11px] text-[var(--accent-aurea)]">
              {user.siteId ?? 'GLOBAL'}
            </p>
          </div>
        ) : null}
        <div className="flex items-center justify-between gap-1">
          <button
            type="button"
            onClick={() => {
              logout();
              router.replace('/login');
            }}
            className="flex flex-1 items-center justify-center gap-2 rounded-sm border border-[var(--border-hairline)] px-2.5 py-1.5 text-xs text-[var(--ink-ash)] hover:border-[var(--status-critical)]/50 hover:text-[var(--status-critical)] transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            {!collapsed ? <span>Salir</span> : null}
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expandir barra lateral' : 'Contraer barra lateral'}
            className="hidden lg:flex h-7 w-7 items-center justify-center rounded-sm border border-[var(--border-hairline)] text-[var(--ink-muted)] hover:text-[var(--ink-parchment)] cursor-pointer"
          >
            {collapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[var(--surface-vault)] text-[var(--ink-parchment)] print:block print:min-h-0 print:bg-white">
      {/* Sidebar desktop */}
      <aside
        className={`print-hide hidden lg:flex flex-col shrink-0 border-r border-[var(--border-hairline)] bg-[var(--surface-panel)] transition-[width] duration-200 ${
          collapsed ? 'w-[68px]' : 'w-[248px]'
        }`}
      >
        {renderSidebarContent()}
      </aside>

      {/* Sidebar mobile */}
      {mobileOpen ? (
        <div className="print-hide fixed inset-0 z-[60] flex lg:hidden">
          <div
            onClick={() => setMobileOpen(false)}
            className="absolute inset-0 bg-[#0A0705]/70"
          />
          <aside className="relative z-10 w-[260px] bg-[var(--surface-panel)] border-r border-[var(--border-strong)]">
            {renderSidebarContent()}
          </aside>
        </div>
      ) : null}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="print-hide sticky top-0 z-40 flex h-14 items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--surface-panel)]/95 px-4 lg:px-6 backdrop-blur-sm">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Abrir navegación"
              className="lg:hidden p-1.5 text-[var(--ink-ash)] hover:text-[var(--ink-parchment)]"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Badge tone={connectionBadge.tone} mono>
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  mode === 'WS_LIVE'
                    ? 'bg-[var(--status-optimal)]'
                    : mode === 'SSE_FALLBACK' || mode === 'RECONNECTING'
                      ? 'bg-[var(--status-warning)]'
                      : 'bg-[var(--status-critical)]'
                }`}
              />
              {connectionBadge.label}
            </Badge>
            <Badge tone="aurea" mono className="hidden sm:inline-flex">
              {user.siteId ?? 'GLOBAL'}
            </Badge>
            {isReadOnlyAuditor(user.role) ? (
              <Badge tone="warning">Modo Auditoría — Solo Lectura</Badge>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="hidden sm:inline-flex items-center gap-2 rounded-sm border border-[var(--border-hairline)] bg-[var(--surface-inset)] px-2.5 py-1 text-xs text-[var(--ink-ash)] hover:border-[var(--border-strong)] cursor-pointer"
            >
              <Command className="h-3.5 w-3.5" />
              <span>Buscar vista</span>
              <span className="font-telemetry text-[10px] text-[var(--ink-muted)]">Ctrl+K</span>
            </button>

            <button
              type="button"
              onClick={() => setTraceDrawerOpen(true)}
              aria-label="Inspector de trazas HTTP"
              className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-[var(--border-hairline)] px-2.5 text-xs text-[var(--ink-ash)] hover:border-[var(--border-strong)] hover:text-[var(--ink-parchment)] cursor-pointer"
            >
              <Activity className="h-3.5 w-3.5" />
              <span className="hidden md:inline font-telemetry">{traceLogs.length}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Activar modo auditorio claro' : 'Activar modo oscuro'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-[var(--border-hairline)] text-[var(--ink-ash)] hover:border-[var(--border-strong)] hover:text-[var(--ink-parchment)] cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="print-reset-main flex-1 px-4 py-6 lg:px-8 max-w-[1600px] w-full mx-auto">
          {routeAllowed ? (
            <PageTransition>{children}</PageTransition>
          ) : (
            <div className="border border-[var(--status-critical)]/45 bg-[var(--status-critical-soft)] p-8 rounded-sm max-w-xl mx-auto mt-10">
              <h1 className="font-display text-2xl text-[var(--ink-parchment)]">
                Acceso restringido por RBAC
              </h1>
              <p className="mt-2 text-sm text-[var(--ink-ash)]">
                Tu rol actual (<span className="font-telemetry text-[var(--ink-parchment)]">{user.role}</span>)
                no tiene permisos para consultar <span className="font-telemetry">{pathname}</span>. No se
                ejecutó ninguna petición no autorizada contra el backend.
              </p>
              <div className="mt-5">
                <Button variant="primary" onClick={() => router.replace(visibleNav[0]?.href ?? '/twin')}>
                  Ir a vista permitida
                </Button>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Command Palette Ctrl+K */}
      <Modal
        open={commandOpen}
        title="Navegación rápida"
        description="Salta entre módulos permitidos para tu rol actual"
        onClose={() => {
          setCommandOpen(false);
          setCommandQuery('');
        }}
      >
        <input
          type="text"
          value={commandQuery}
          onChange={(e) => setCommandQuery(e.target.value)}
          placeholder="Escribe módulo (ej. Digital Twin, Chaos, ERP)..."
          className="w-full rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-3 py-2 text-sm text-[var(--ink-parchment)] placeholder:text-[var(--ink-muted)] mb-3"
        />
        <ul className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] rounded-sm">
          {filteredCommands.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <button
                  type="button"
                  onClick={() => {
                    router.push(item.href);
                    setCommandOpen(false);
                    setCommandQuery('');
                  }}
                  className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-sm hover:bg-[var(--accent-aurea-soft)] cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 text-[var(--accent-aurea)]" />
                    <span>{item.label}</span>
                  </span>
                  <span className="font-telemetry text-[11px] text-[var(--ink-muted)]">{item.href}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Modal>

      {/* Trace Inspector Drawer */}
      <Drawer
        open={traceDrawerOpen}
        title="Inspector técnico X-Trace-Id"
        subtitle="Últimas peticiones REST hacia /api/v1"
        onClose={() => setTraceDrawerOpen(false)}
      >
        <div className="flex items-center justify-between mb-4">
          <p className="text-xs text-[var(--ink-ash)]">
            Útil para correlacionar logs JSON Pino en Grafana/Tempo.
          </p>
          <Button size="sm" variant="ghost" onClick={clearTraceLogs}>
            Limpiar
          </Button>
        </div>
        {traceLogs.length === 0 ? (
          <p className="text-xs text-[var(--ink-muted)] border border-dashed border-[var(--border-strong)] p-6 text-center rounded-sm">
            Aún no hay trazas capturadas en esta sesión.
          </p>
        ) : (
          <ul className="space-y-2">
            {traceLogs.map((entry) => (
              <li
                key={entry.id}
                className="border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-3 rounded-sm text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-telemetry font-semibold text-[var(--ink-parchment)]">
                    {entry.method} {entry.path}
                  </span>
                  <Badge
                    mono
                    tone={
                      entry.status >= 200 && entry.status < 300
                        ? 'optimal'
                        : entry.status === 503
                          ? 'warning'
                          : 'critical'
                    }
                  >
                    {entry.status || 'NET'}
                  </Badge>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 font-telemetry text-[11px] text-[var(--ink-ash)]">
                  <button
                    type="button"
                    onClick={() => navigator.clipboard?.writeText(entry.traceId)}
                    className="hover:text-[var(--accent-aurea)] cursor-pointer"
                  >
                    {entry.traceId}
                  </button>
                  <span>{entry.durationMs} ms</span>
                </div>
                {entry.replayed ? (
                  <p className="mt-1 text-[11px] text-[var(--accent-aurea)] font-telemetry">
                    X-Idempotency-Replayed: true
                  </p>
                ) : null}
                {entry.error ? (
                  <p className="mt-1 text-[11px] text-[var(--status-critical)]">{entry.error}</p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Drawer>
    </div>
  );
}
