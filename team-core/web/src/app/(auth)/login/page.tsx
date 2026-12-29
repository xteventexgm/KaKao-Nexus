'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useReducedMotion } from 'motion/react';
import { ChevronDown, ChevronUp, KeyRound, Play, Presentation, Shield } from 'lucide-react';
import { useAuth } from '@/lib/auth/auth-provider';
import { useToast } from '@/components/ui/toast';
import { APP_CONFIG } from '@/lib/config';
import { DEMO_USERS, getDefaultRoute } from '@/lib/rbac/permissions';
import { ApiError } from '@/lib/api/client';
import { Badge, Button } from '@/components/ui/primitives';
import { ThreeErrorBoundary } from '@/components/three/three-error-boundary';

const CacaoHero3D = dynamic(
  () => import('@/components/three/cacao-hero-3d').then((m) => m.CacaoHero3D),
  { ssr: false, loading: () => <div className="h-[240px] w-full bg-[#120D0A]/40 rounded-sm" /> },
);

const loginSchema = z.object({
  email: z.string().email('Ingresa un correo institucional válido'),
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const { pushToast } = useToast();
  const prefersReduced = useReducedMotion();

  const [demoOpen, setDemoOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<{ message: string; traceId?: string } | null>(null);
  const [showIntro, setShowIntro] = useState(false);

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const executeLogin = async (email: string, password: string) => {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const user = await login(email, password);
      pushToast({
        tone: 'success',
        title: `Bienvenido, ${user.fullName}`,
        description: `Sesión iniciada como ${user.role} (${user.siteId ?? 'GLOBAL'}).`,
      });
      router.replace(getDefaultRoute(user.role));
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg({ message: err.message, traceId: err.trace_id });
      } else {
        setErrorMsg({ message: 'No fue posible iniciar sesión. Verifica el estado del backend.' });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--surface-vault)] text-[var(--ink-parchment)] grid lg:grid-cols-[1.15fr_0.85fr]">
      {/* Columna izquierda editorial + video intro + 3D */}
      <section className="relative flex flex-col justify-between overflow-hidden border-b lg:border-b-0 lg:border-r border-[var(--border-hairline)] bg-[#120D0A] p-8 lg:p-12">
        <img
          src="/assets/images/cacao-el-oro-hero.png"
          alt="Cacao fino de aroma de El Oro"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#120D0A] via-[#120D0A]/65 to-[#120D0A]/45" />

        <div className="relative z-10 flex items-center justify-between gap-4">
          <img src="/assets/brand/aurea-kakao-logo.svg" alt="KAKAO NEXUS — Aurea Kakao S.A." className="h-10 w-auto" />
          <Link href="/presentation">
            <Button size="sm" variant="secondary">
              <Presentation className="h-3.5 w-3.5" />
              Modo Presentación
            </Button>
          </Link>
        </div>

        <div className="relative z-10 my-10 max-w-xl">
          <h1 className="font-display text-4xl lg:text-5xl font-medium tracking-tight text-[#F4EDE2] leading-[1.08]">
            Del grano fino de El Oro a la decisión gerencial verificable.
          </h1>
          <p className="mt-4 text-sm lg:text-base text-[#A69584] leading-relaxed max-w-lg">
            Centro de mando multi-sede para Machala, Guayaquil y Quito. Telemetría climática en vivo,
            firma biométrica física en terminal <span className="font-telemetry text-[#F4EDE2]">bio-01</span>,
            trazabilidad finca-a-barra y resiliencia transaccional demostrable.
          </p>

          <div className="mt-6 grid grid-cols-3 gap-4 border-t border-[#2E221B] pt-5 max-w-md">
            <div>
              <p className="font-telemetry text-xl font-semibold text-[#C99438]">3</p>
              <p className="text-xs text-[#A69584]">Sedes operativas</p>
            </div>
            <div>
              <p className="font-telemetry text-xl font-semibold text-[#3CD099]">5</p>
              <p className="text-xs text-[#A69584]">Bóvedas gemelas</p>
            </div>
            <div>
              <p className="font-telemetry text-xl font-semibold text-[#F4EDE2]">10</p>
              <p className="text-xs text-[#A69584]">KPIs en vivo</p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Button variant="secondary" size="sm" onClick={() => setShowIntro(true)}>
              <Play className="h-3.5 w-3.5 text-[#C99438]" />
              Reproducir intro institucional
            </Button>
          </div>
        </div>

        <div className="relative z-10 hidden sm:flex items-end justify-between gap-4 border-t border-[#2E221B]/80 pt-5">
          <div className="text-xs text-[#A69584]">
            <p className="font-telemetry text-[#3CD099]">SEDE-MCH / SEDE-GYE / SEDE-UIO</p>
            <p className="mt-1">Aurea Kakao S.A. — Sistema de Información Gerencial (UTMACH)</p>
          </div>
          <div className="w-[180px] h-[140px] shrink-0">
            <ThreeErrorBoundary
              fallback={
                <img
                  src="/assets/brand/aurea-kakao-mark.svg"
                  alt="Isotipo Aurea Kakao"
                  className="h-24 w-24 mx-auto opacity-80"
                />
              }
            >
              <CacaoHero3D model="pod" className="h-[140px] w-[180px]" />
            </ThreeErrorBoundary>
          </div>
        </div>

        {showIntro ? (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#120D0A]/96 p-6">
            <div className="w-full max-w-2xl border border-[#2E221B] bg-[#1B1410] p-3 rounded-sm">
              {prefersReduced ? (
                <img
                  src="/assets/video/intro-poster.webp"
                  alt="Portada institucional Aurea Kakao S.A."
                  className="w-full aspect-video object-cover rounded-sm"
                />
              ) : (
                <video
                  autoPlay
                  muted
                  playsInline
                  controls
                  poster="/assets/video/intro-poster.webp"
                  onEnded={() => setShowIntro(false)}
                  className="w-full aspect-video rounded-sm bg-[#120D0A]"
                >
                  <source src="/assets/video/kakao-nexus-intro.webm" type="video/webm" />
                  <source src="/assets/video/kakao-nexus-intro.mp4" type="video/mp4" />
                </video>
              )}
              <div className="mt-3 flex items-center justify-between">
                <span className="text-xs text-[#A69584]">
                  Intro institucional KAKAO NEXUS (7 s, silenciado por defecto)
                </span>
                <Button size="sm" variant="primary" onClick={() => setShowIntro(false)}>
                  Saltar intro
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </section>

      {/* Columna derecha: formulario autenticado */}
      <section className="flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-14 bg-[var(--surface-vault)]">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8">
            <h2 className="font-display text-3xl font-medium text-[var(--ink-parchment)]">
              Ingresar al Centro de Mando
            </h2>
            <p className="mt-1.5 text-sm text-[var(--ink-ash)]">
              Autenticación JWT con aislamiento estricto de sede y segregación de funciones (SoD).
            </p>
          </div>

          <form
            onSubmit={form.handleSubmit((vals) => executeLogin(vals.email, vals.password))}
            className="space-y-4 border border-[var(--border-hairline)] bg-[var(--surface-panel)] p-6 rounded-sm"
          >
            <div>
              <label htmlFor="email" className="block text-xs font-medium text-[var(--ink-ash)] mb-1.5">
                Correo corporativo
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="gerencia@aureakakao.ec"
                {...form.register('email')}
                className="w-full rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-3 py-2 text-sm text-[var(--ink-parchment)] placeholder:text-[var(--ink-muted)]"
              />
              {form.formState.errors.email ? (
                <p className="mt-1 text-xs text-[var(--status-critical)]">
                  {form.formState.errors.email.message}
                </p>
              ) : null}
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-medium text-[var(--ink-ash)] mb-1.5">
                Contraseña
              </label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••••••"
                {...form.register('password')}
                className="w-full rounded-sm border border-[var(--border-strong)] bg-[var(--surface-inset)] px-3 py-2 text-sm text-[var(--ink-parchment)] placeholder:text-[var(--ink-muted)]"
              />
              {form.formState.errors.password ? (
                <p className="mt-1 text-xs text-[var(--status-critical)]">
                  {form.formState.errors.password.message}
                </p>
              ) : null}
            </div>

            {errorMsg ? (
              <div
                role="alert"
                className="border border-[var(--status-critical)]/45 bg-[var(--status-critical-soft)] p-3 rounded-sm text-xs"
              >
                <p className="font-semibold text-[var(--ink-parchment)]">{errorMsg.message}</p>
                {errorMsg.traceId ? (
                  <p className="mt-1 font-telemetry text-[11px] text-[var(--accent-aurea)]">
                    trace_id: {errorMsg.traceId}
                  </p>
                ) : null}
              </div>
            ) : null}

            <Button type="submit" variant="primary" size="lg" className="w-full" disabled={submitting}>
              <KeyRound className="h-4 w-4" />
              {submitting ? 'Verificando credenciales...' : 'Iniciar sesión'}
            </Button>
          </form>

          {APP_CONFIG.enableDemoSwitcher ? (
            <div className="mt-5 border border-[var(--border-hairline)] bg-[var(--surface-panel)] rounded-sm">
              <button
                type="button"
                onClick={() => setDemoOpen((o) => !o)}
                className="flex w-full items-center justify-between px-4 py-3 text-xs font-medium text-[var(--ink-parchment)] cursor-pointer hover:bg-[var(--surface-elevated)]"
              >
                <span className="flex items-center gap-2">
                  <Shield className="h-3.5 w-3.5 text-[var(--accent-aurea)]" />
                  Acceso Rápido Demo (Solo Desarrollo)
                </span>
                {demoOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>

              {demoOpen ? (
                <div className="border-t border-[var(--border-hairline)] p-3 space-y-1.5">
                  <p className="text-[11px] text-[var(--ink-ash)] px-1 pb-1">
                    Cuentas precargadas para demostración con clave común{' '}
                    <span className="font-telemetry text-[var(--ink-parchment)]">KakaoNexusDemo2026!</span>
                  </p>
                  {DEMO_USERS.map((u) => (
                    <button
                      key={u.email}
                      type="button"
                      disabled={submitting}
                      onClick={() => {
                        form.setValue('email', u.email);
                        form.setValue('password', 'KakaoNexusDemo2026!');
                        void executeLogin(u.email, 'KakaoNexusDemo2026!');
                      }}
                      className="flex w-full items-start justify-between gap-2 rounded-sm border border-[var(--border-hairline)] bg-[var(--surface-inset)] px-3 py-2 text-left hover:border-[var(--accent-aurea)] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[var(--ink-parchment)]">{u.label}</p>
                        <p className="text-[11px] text-[var(--ink-ash)] leading-snug">{u.note}</p>
                      </div>
                      <Badge tone="aurea" mono className="shrink-0">
                        {u.siteId ?? 'GLOBAL'}
                      </Badge>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}
