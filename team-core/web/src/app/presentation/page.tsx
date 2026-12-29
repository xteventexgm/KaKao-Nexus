'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Home, Maximize2, MessageSquareText } from 'lucide-react';
import { motionTokens } from '@/lib/motion-tokens';
import { useAuth } from '@/lib/auth/auth-provider';
import { Badge, Button } from '@/components/ui/primitives';
import { DashboardView } from '@/modules/dashboard/dashboard-view';
import { TwinView } from '@/modules/twin/twin-view';
import { ChaosView } from '@/modules/chaos/chaos-view';

interface SlideMeta {
  id: number;
  title: string;
  subtitle: string;
  notes: string;
}

const SLIDES: ReadonlyArray<SlideMeta> = [
  { id: 1, title: 'KAKAO NEXUS', subtitle: 'Aurea Kakao S.A. — Machala, Guayaquil y Quito', notes: 'Apertura con video intro institucional y presentación del equipo.' },
  { id: 2, title: 'Del problema AS-IS al SIG TO-BE', subtitle: 'Trazabilidad, cadena climática y segregación de funciones', notes: 'Contrastamos hojas aisladas y aprobaciones informales contra ERP ACID + bio-01.' },
  { id: 3, title: 'Corredor Multi-Sede Ecuador', subtitle: 'Machala (Matriz) • Guayaquil (Planta) • Quito (Distribución)', notes: 'Mostrar las 3 sedes, 5 bóvedas y los 7 dispositivos IoT.' },
  { id: 4, title: 'Arquitectura Dual', subtitle: 'Core transaccional NestJS 11 + Flujo paralelo IoT/Biometría', notes: 'Explicar PostgreSQL 18 + TimescaleDB, Redis, RabbitMQ Outbox y Socket.IO.' },
  { id: 5, title: 'Diez KPIs y Drill-Downs Reales', subtitle: 'Demo en vivo conectada a /api/v1/dashboard/*', notes: 'Hacer clic en barras de ventas y mostrar estado de caché Redis.' },
  { id: 6, title: 'Digital Twin 2D y 3D en Vivo', subtitle: 'Supervisión climática y terminal biométrico bio-01', notes: 'Alternar entre Plano 2D SVG y Gemelo 3D interactivo.' },
  { id: 7, title: 'Seguridad, RBAC, SoD y QR', subtitle: '6 roles aislados por sede + Certificado finca-a-barra', notes: 'Destacar CHECK de BD en approval_requests y SHA-256 biométrico.' },
  { id: 8, title: 'Resiliencia Demostrable', subtitle: 'Chaos Simulator: FOR UPDATE, Idempotencia, DLQ y Circuit Breaker', notes: 'Requiere sesión SUPER_ADMIN para ejecutar los 4 botones en vivo.' },
  { id: 9, title: 'Inteligencia: BI, ML e IA Verificada', subtitle: 'Metabase OSS (:3001) + Tool-Calling RBAC + Fallback Redis 503', notes: 'Aclarar transparencia de degradación controlada cuando :8001 está offline.' },
  { id: 10, title: 'Cierre y Métricas de Calidad', subtitle: 'Aurea Kakao S.A. — Defensa UTMACH', notes: 'Resumen final de pruebas, aislamiento y próximos pasos de integración.' },
];

export default function PresentationPage() {
  const { user } = useAuth();
  const [index, setIndex] = useState(0);
  const [showNotes, setShowNotes] = useState(false);

  const slide = SLIDES[index];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setIndex((i) => Math.min(SLIDES.length - 1, i + 1));
      else if (e.key === 'ArrowLeft') setIndex((i) => Math.max(0, i - 1));
      else if (e.key.toLowerCase() === 'n') setShowNotes((v) => !v);
      else if (e.key.toLowerCase() === 'f') {
        if (!document.fullscreenElement) {
          void document.documentElement.requestFullscreen?.().catch(() => undefined);
        } else {
          void document.exitFullscreen?.().catch(() => undefined);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const progress = ((index + 1) / SLIDES.length) * 100;

  return (
    <div className="min-h-screen bg-[#120D0A] text-[#F4EDE2] flex flex-col">
      {/* Barra superior */}
      <header className="flex items-center justify-between gap-3 border-b border-[#2E221B] px-5 py-3 bg-[#1B1410]">
        <div className="flex items-center gap-3 min-w-0">
          <img src="/assets/brand/aurea-kakao-mark.svg" alt="Aurea Kakao" className="h-7 w-7" />
          <span className="font-telemetry text-xs text-[#C99438] truncate">
            {slide.id} / {SLIDES.length} — {slide.title}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="ghost" onClick={() => setShowNotes((n) => !n)}>
            <MessageSquareText className="h-3.5 w-3.5" />
            Notas (N)
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.().catch(() => undefined);
              else void document.exitFullscreen?.().catch(() => undefined);
            }}
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </Button>
          <Link href={user ? '/dashboard' : '/login'}>
            <Button size="sm" variant="secondary">
              <Home className="h-3.5 w-3.5" />
              Portal
            </Button>
          </Link>
        </div>
      </header>

      <div className="h-[2px] w-full bg-[#2E221B]">
        <div
          className="h-full bg-[#C99438] transition-[width] duration-300"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Lienzo slide */}
      <main className="flex-1 overflow-y-auto px-6 py-8 lg:px-12 max-w-[1440px] w-full mx-auto">
        <AnimatePresence mode="wait">
          <motion.div
            key={slide.id}
            initial={{ opacity: 0, y: motionTokens.distance.sm }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -motionTokens.distance.sm }}
            transition={{ duration: motionTokens.duration.normal, ease: motionTokens.easing.smooth }}
            className="space-y-6"
          >
            {slide.id === 1 ? (
              <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] items-center min-h-[65vh]">
                <div className="space-y-5">
                  <img src="/assets/brand/aurea-kakao-logo.svg" alt="KAKAO NEXUS" className="h-12 w-auto" />
                  <h1 className="font-display text-5xl lg:text-6xl font-medium leading-[1.06]">
                    Sistema de Información Gerencial Inteligente
                  </h1>
                  <p className="text-lg text-[#A69584] max-w-xl">
                    Aurea Kakao S.A. — Trazabilidad finca-a-barra, telemetría climática en tiempo real,
                    firma biométrica física <span className="font-telemetry text-[#F4EDE2]">bio-01</span> e
                    inteligencia gerencial verificable.
                  </p>
                  <div className="flex flex-wrap gap-2 pt-2">
                    <Badge tone="aurea" mono>UTMACH 2026-D2</Badge>
                    <Badge tone="optimal" mono>Next.js 16 + NestJS 11</Badge>
                    <Badge tone="neutral" mono>PG 18 + TimescaleDB</Badge>
                  </div>
                </div>
                <div className="overflow-hidden rounded-sm border border-[#2E221B] bg-[#1B1410]">
                  <video
                    autoPlay
                    muted
                    loop
                    playsInline
                    poster="/assets/video/intro-poster.webp"
                    className="w-full aspect-video object-cover"
                  >
                    <source src="/assets/video/kakao-nexus-intro.webm" type="video/webm" />
                    <source src="/assets/video/kakao-nexus-intro.mp4" type="video/mp4" />
                  </video>
                </div>
              </div>
            ) : slide.id === 2 ? (
              <div className="space-y-6">
                <h2 className="font-display text-4xl">Transformación AS-IS vs TO-BE</h2>
                <div className="grid gap-4 md:grid-cols-2">
                  {[
                    ['CRM', 'Hojas aisladas por sede', 'Vista 360°, segmentación RFM y alertas de riesgo'],
                    ['ERP', 'Riesgo de sobreventa', 'Bloqueo pesimista FOR UPDATE + Idempotency-Key'],
                    ['Calidad IoT', 'Registro manual en papel', 'Telemetría live y cuarentena automática R-CLIM-01'],
                    ['Aprobaciones', 'Mensajería informal sin SoD', 'Workflow auditable + huella física bio-01 (R-BIO-03)'],
                  ].map(([dom, asIs, toBe]) => (
                    <div key={dom} className="border border-[#2E221B] bg-[#1B1410] p-5 rounded-sm space-y-2">
                      <p className="font-telemetry text-xs text-[#C99438]">{dom}</p>
                      <p className="text-sm text-[#E35A5A]">AS-IS: {asIs}</p>
                      <p className="text-sm text-[#3CD099]">TO-BE: {toBe}</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : slide.id === 3 ? (
              <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr] items-center">
                <img
                  src="/assets/images/corridor-ecuador-map.png"
                  alt="Corredor Machala Guayaquil Quito"
                  className="w-full rounded-sm border border-[#2E221B]"
                />
                <div className="space-y-3">
                  <h2 className="font-display text-4xl">Corredor Multi-Sede Ecuador</h2>
                  {[
                    ['SEDE-MCH', 'Machala (Matriz)', 'BOD-MCH-A, BOD-MCH-B, bio-01 (FÍSICO), env-01, door-01'],
                    ['SEDE-GYE', 'Guayaquil (Planta)', 'BOD-GYE-PT, BOD-GYE-TL, env-02, stock-01'],
                    ['SEDE-UIO', 'Quito (Sierra)', 'BOD-UIO-BQ, env-03, door-02'],
                  ].map(([code, name, desc]) => (
                    <div key={code} className="border border-[#2E221B] bg-[#1B1410] p-4 rounded-sm">
                      <p className="font-telemetry text-xs text-[#C99438]">{code} — {name}</p>
                      <p className="mt-1 text-xs text-[#A69584]">{desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : slide.id === 4 ? (
              <div className="space-y-6">
                <h2 className="font-display text-4xl">Arquitectura Dual en Paralelo</h2>
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="border border-[#2E221B] bg-[#1B1410] p-5 rounded-sm space-y-2">
                    <Badge tone="aurea">Flujo Empresarial</Badge>
                    <p className="text-xs text-[#A69584] leading-relaxed">
                      Web Next.js 16 y Móvil Expo 57 → NestJS 11 (56 rutas REST, Helmet, CORS, Throttler, JWT/OIDC, RBAC, SoD) → PostgreSQL 18 + Redis 7 + Outbox RabbitMQ.
                    </p>
                  </div>
                  <div className="border border-[#2E221B] bg-[#1B1410] p-5 rounded-sm space-y-2">
                    <Badge tone="optimal">Flujo IoT / Biometría</Badge>
                    <p className="text-xs text-[#A69584] leading-relaxed">
                      Lector físico bio-01 + clima/puerta/tolva → MQTT 5.0 (EMQX) → ingestión validada → TimescaleDB + reglas dinámicas → WebSocket/SSE hacia Digital Twin.
                    </p>
                  </div>
                  <div className="border border-[#2E221B] bg-[#1B1410] p-5 rounded-sm space-y-2">
                    <Badge tone="warning">Inteligencia y Observabilidad</Badge>
                    <p className="text-xs text-[#A69584] leading-relaxed">
                      Metabase BI (:3001), Asistente IA con Circuit Breaker (:8001), OpenTelemetry → Prometheus, Loki, Tempo y Grafana (:3002).
                    </p>
                  </div>
                </div>
              </div>
            ) : slide.id === 5 ? (
              user && user.role !== 'OPERADOR_BODEGA' && user.role !== 'VENDEDOR_CRM' ? (
                <DashboardView />
              ) : (
                <p className="text-sm text-[#A69584]">Inicia sesión con rol Gerencial/Admin para visualizar los 10 KPIs en vivo dentro de esta diapositiva.</p>
              )
            ) : slide.id === 6 ? (
              user ? (
                <TwinView compact />
              ) : (
                <p className="text-sm text-[#A69584]">Inicia sesión para interactuar con el Digital Twin 2D/3D en vivo.</p>
              )
            ) : slide.id === 7 ? (
              <div className="space-y-6">
                <h2 className="font-display text-4xl">Seguridad, RBAC, SoD y Trazabilidad QR</h2>
                <div className="grid gap-4 md:grid-cols-3 text-xs text-[#A69584]">
                  <div className="border border-[#2E221B] bg-[#1B1410] p-5 rounded-sm">
                    <p className="text-sm font-semibold text-[#F4EDE2] mb-2">6 Roles + Aislamiento de Sede</p>
                    <p>SUPER_ADMIN, GERENTE_GENERAL, GERENTE_SEDE, OPERADOR_BODEGA, VENDEDOR_CRM y AUDITOR (solo lectura global con 403 auditado).</p>
                  </div>
                  <div className="border border-[#2E221B] bg-[#1B1410] p-5 rounded-sm">
                    <p className="text-sm font-semibold text-[#F4EDE2] mb-2">Biometría sin Imágenes Crudas</p>
                    <p>Solo hash SHA-256 (<code>^sha256:[a-f0-9]&#123;64&#125;$</code>). CHECK SQL en <code>approval_requests</code> garantiza SoD incluso fuera de NestJS.</p>
                  </div>
                  <div className="border border-[#2E221B] bg-[#1B1410] p-5 rounded-sm">
                    <p className="text-sm font-semibold text-[#F4EDE2] mb-2">Certificado QR Finca-a-Barra</p>
                    <Link href="/batches/QR-DEMO-CONC-001" className="text-[#C99438] hover:underline font-telemetry">
                      Abrir /batches/QR-DEMO-CONC-001
                    </Link>
                  </div>
                </div>
              </div>
            ) : slide.id === 8 ? (
              user?.role === 'SUPER_ADMIN' ? (
                <ChaosView compact />
              ) : (
                <p className="text-sm text-[#A69584]">Inicia sesión como SUPER_ADMIN (<code>admin@aureakakao.ec</code>) para ejecutar el Chaos Simulator en vivo.</p>
              )
            ) : slide.id === 9 ? (
              <div className="space-y-5">
                <h2 className="font-display text-4xl">BI Metabase, ML e IA Verificada</h2>
                <div className="grid gap-4 md:grid-cols-2 text-sm">
                  <div className="border border-[#2E221B] bg-[#1B1410] p-5 rounded-sm space-y-2">
                    <Badge tone="optimal">Fuente verificada</Badge>
                    <p className="text-xs text-[#A69584]">
                      Toda respuesta de <code>/api/v1/ai-tools/*</code> incluye bloque <code>source</code> con endpoint, timestamp y <code>site_scope</code> exacto aplicado en backend.
                    </p>
                  </div>
                  <div className="border border-[#2E221B] bg-[#1B1410] p-5 rounded-sm space-y-2">
                    <Badge tone="warning">Degradación controlada 503</Badge>
                    <p className="text-xs text-[#A69584]">
                      Si <code>ai-assistant-svc (:8001)</code> no responde en 4 s, el Circuit Breaker retorna <code>fallback: true</code> y métricas cacheadas en Redis sin detener el SIG.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center text-center min-h-[55vh] space-y-5">
                <img src="/assets/brand/aurea-kakao-logo.svg" alt="KAKAO NEXUS" className="h-14 w-auto" />
                <h2 className="font-display text-5xl">Gracias — KAKAO NEXUS</h2>
                <p className="text-sm text-[#A69584] max-w-xl">
                  Frontend empresarial verificado en TypeScript estricto, build de producción Next.js 16,
                  activos propios, modelos 3D PBR y contratos alineados 1-a-1 con OpenAPI 3.1.
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  <Badge tone="aurea">Aurea Kakao S.A.</Badge>
                  <Badge tone="optimal">UTMACH — Sistemas de Información Gerencial</Badge>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {showNotes ? (
        <div className="border-t border-[#C99438]/40 bg-[#1B1410] px-6 py-3 text-xs text-[#A69584]">
          <strong className="text-[#C99438]">Notas presentador:</strong> {slide.notes}
        </div>
      ) : null}

      {/* Navegación inferior */}
      <footer className="flex items-center justify-between gap-4 border-t border-[#2E221B] bg-[#1B1410] px-5 py-3">
        <Button size="sm" variant="secondary" disabled={index === 0} onClick={() => setIndex((i) => Math.max(0, i - 1))}>
          <ChevronLeft className="h-4 w-4" />
          Anterior
        </Button>
        <div className="hidden md:flex items-center gap-1.5">
          {SLIDES.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              aria-label={`Ir a diapositiva ${s.id}`}
              onClick={() => setIndex(idx)}
              className={`h-2 rounded-full transition-all cursor-pointer ${
                idx === index ? 'w-6 bg-[#C99438]' : 'w-2 bg-[#46352B] hover:bg-[#A69584]'
              }`}
            />
          ))}
        </div>
        <Button
          size="sm"
          variant="primary"
          disabled={index === SLIDES.length - 1}
          onClick={() => setIndex((i) => Math.min(SLIDES.length - 1, i + 1))}
        >
          Siguiente
          <ChevronRight className="h-4 w-4" />
        </Button>
      </footer>
    </div>
  );
}
