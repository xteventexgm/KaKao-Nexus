# Registro de Auto-Auditoría — `team-core/web`

## Bloque A — Bootstrap, Assets, Core, Login y Centro Gerencial
- **Contrato y RBAC:** Verificados contra `openapi.json`, `dashboard.service.ts` y `auth.service.ts`. Query param `site_id` estrictamente `snake_case` y omitido cuando es `GLOBAL`.
- **Ajuste de Assets:** El subagente `image-generator` devolvió `HTTP 503` por capacidad de servidor; se resolvió con generador procedural PNG local reproducible (`scripts/generate-media.mjs`), generador glTF 2.0 `.glb` (`scripts/generate-glb-models.mjs`) y renderizado FFmpeg 9.0.1 para `kakao-nexus-intro.mp4`, `.webm` e `intro-poster.webp`.
- **Seguridad:** Cero `.env` reales creados; solo `.env.example`.

## Bloque B — Digital Twin Dual 2D/3D y Aprobaciones SoD
- **Contrato WS/SSE:** `ws-schemas.ts` replica exactamente `packages/contracts/src/events/ws-events.schema.ts`. Fallback SSE implementado con `fetch()` + `ReadableStream` para enviar `Authorization: Bearer <token>` (evitando la limitación de `EventSource` nativo).
- **Rendimiento 3D:** `VaultTwin3DCanvas` y `CacaoHero3D` cargados con `next/dynamic({ ssr: false })` envueltos en `ThreeErrorBoundary` y con `.dispose()` completo en cleanup (geometrías, materiales, `PMREMGenerator`, `envTex`, `renderer`, `OrbitControls`).
- **SoD:** La vista `/approvals` identifica `user.id === item.requestedBy`, alerta al usuario visualmente y permite demostrar opcionalmente el rechazo `403` del backend.

## Bloque C — ERP, SCM, CRM 360° y Certificado QR
- **Idempotencia:** Detección dual de replay en `client.ts` (`x-idempotency-replayed` o `status === 200` con `Idempotency-Key`) por ausencia de `exposedHeaders` CORS en `team-core/backend/src/main.ts` (documentado en `PROPUESTAS_BACKEND_Y_AUTOMATIZACION.md`).
- **Aislamiento RBAC en `/erp`:** Pestañas `Ventas y Facturas` y consulta a `/crm/customers` deshabilitadas para `OPERADOR_BODEGA` para evitar `403` innecesarios en auditoría.
- **Impresión A4:** `@media print` en `globals.css` y clases `print-hide` / `print-sheet` en `/batches/[code]` optimizadas a 1 página A4.

## Bloque D — Reglas Dinámicas, IA, Auditoría, Chaos y Presentación
- **Degradación controlada IA:** HTTP `503` con `{ fallback: true, reason, circuitState, cachedKpis, trace_id }` se renderiza en tarjeta ejecutiva estructurada confirmando disponibilidad total de ERP/Twin/IoT.
- **Biometría SHA-256:** Validación cliente estricta `^sha256:[a-f0-9]{64}$` alineada con `BindBiometricDto`.
- **Deck `/presentation`:** 10 diapositivas con atajos `←`/`→`, `F` (fullscreen) y `N` (notas presentador), incrustando video intro y vistas vivas reales.

## Verificación Final de Puertas de Calidad
- **ESLint (`react-hooks/set-state-in-effect`):** Resueltos los 6 errores usando `useSyncExternalStore` en `theme-provider.tsx`, `queueMicrotask` en fallbacks WebGL (`cacao-hero-3d.tsx`, `vault-twin-3d-canvas.tsx`), hidratación asíncrona en `auth-provider.tsx`, timer diferido y estado derivado `effectiveMode` en `realtime-provider.tsx`. Resultado final: `LINT_EXIT=0` (0 errores, 0 warnings).
- **`metadataBase`:** Añadido `metadataBase: new URL('http://localhost:3000')` en `src/app/layout.tsx`, eliminando el warning de Next.js en build.
- **TypeScript (`npx tsc --noEmit`):** `TYPECHECK_EXIT=0`.
- **Vitest (`npm test`):** `TEST_EXIT=0` (10/10 tests en `src/__tests__/core-contracts.test.ts`).
- **Build producción (`npm run build`):** `BUILD_EXIT=0` (Next.js 16.5.3 Turbopack, 16 rutas compiladas sin warnings).
- **Smoke check HTTP (`next start -p 3000`):** Verificación en vivo de `/api/health`, `/login` y `/presentation` (todos HTTP `200`).

## Pulido Visual (3D, QR) y Copywriting Empresarial
- **Encuadre y material 3D (`aurea-cacao-pod.glb` + `cacao-hero-3d.tsx`):** Se alejó y centró la cámara (`position: [0, 0.12, 5.1]`, `lookAt(0, 0, 0)`), se redujo escala a `0.82` y oscilación vertical a `0.04` para evitar cualquier recorte inferior en `/login` y `/batches/[code]`. Se ajustó el albedo del cacao a tono tostado fino más profundo (`[0.24, 0.11, 0.045]`) con `toneMappingExposure: 0.92`.
- **Contenedor QR en Certificado (`/batches/[code]`):** Se eliminó el `width: 156` fijo del SVG de `qrcode`, aplicando `margin: 2` y escalado fluido `h-[136px] w-[136px]` con `mt-2` para el código del lote sin superposición ni desbordamiento.
- **Copywriting orientado a cliente/gerencia:** Se reemplazó la jerga técnica interna (`iot.telemetry_climate`, `TimescaleDB`, `Equipo 2`, `MQTT 5.0`, `Redis cached`, `generated_at`, `Outbox RabbitMQ`, `FOR UPDATE`, `POST /documents/upload`, `seed.ts`, `ws-events.schema.ts`, `ai-assistant-svc`, `audit_logs`) por español ejecutivo claro en las vistas de negocio (`/login`, `/dashboard`, `/twin`, `/approvals`, `/erp`, `/scm`, `/batches/[code]`, `/settings/rules`, `/ai`), conservando el detalle técnico solo en `/chaos`, el inspector de `/audit` y la diapositiva técnica de `/presentation`.
- **Documentación PowerShell y UTF-8 (`RUNBOOK_LEVANTAMIENTO_Y_PRUEBAS.md`):** Se añadió guía de errores comunes (ejecución en PowerShell y no en F12, lectura automática de `INTERNAL_API_KEY` desde `team-core/backend/.env`, y helper `Send-IotJson` con `charset=utf-8` + `UTF8.GetBytes` para evitar símbolos `` en tildes y `°C`).
- **Impresión A4 oficial del Certificado QR (`globals.css`, `portal-shell.tsx`, `batch-certificate-view.tsx`):** `@media print` ahora sobrescribe todas las variables CSS (`:root`, `[data-theme="dark"]`, `[data-theme="light"]`) a paleta clara de papel oficial (fondo blanco, bordes pergamino, tinta cacao oscuro y acento Oro Aurea) para ahorro de tinta y contraste AAA. Se compactó la cabecera en `print:flex-nowrap` con `aurea-kakao-logo-dark.svg`, se eliminó el margen oscuro lateral (`.print-reset-main`) y se añadió pie oficial visible solo al imprimir para que entre en **1 sola página A4**.

## Adaptación a Cambios Integrados de `origin/main` (`f8277ba` — PR #6, #8, #9, #10, #11)
- **Alertas persistentes + WS `alert.acknowledged`:** `src/lib/api/alerts.ts`, `ws-schemas.ts`, `realtime-provider.tsx` y `twin-view.tsx` consumen `GET /api/v1/alerts` y `PATCH /api/v1/alerts/:id/acknowledge` (con respaldo silencioso a `404`/`501`).
- **KPIs honestos (`H-01..H-03` / cierre visual `H-02`):** `dashboard-view.tsx` renderiza `Sin datos` cuando `hasData === false`, barra `0%` y nota humanizada conservando los selectores exactos de `smoke-web-qa.mjs`.
- **Vista pública QR (`/lote/[qr]`):** `PublicBatchView` consume `@Public()` `GET /api/v1/public/batches/:qr` sin JWT ni datos financieros; el QR impreso en `/batches/[code]` apunta ahora a `/lote/[qr]`.
- **Liberación de cuarentena (`H-06`):** Modal accesible conectado a `POST /api/v1/erp/batches/:qr/request-release` en `/batches/[code]` y `/erp`.
- **CRM Kanban y Evidencias SHA-256:** Drag-and-drop HTML5 + selector de etapa en `/crm` (`PATCH /crm/opportunities/:id`); nueva pestaña **Evidencias SHA-256** en `/scm` y `/audit` (`GET /documents` + verificación de header `X-Content-SHA256`).
- **Hardening Docker (`H-08`):** `Dockerfile` migrado a `node:24-alpine` multi-stage sin `npm`/`npx`/`yarn`/`corepack` en `runner` y `HEALTHCHECK` con `fetch` nativo de Node 24.
- **`npm audit --omit=dev`:** `1` alerta alta (`zod@3.24.2`, excepción justificada por alineación con `@kakao-nexus/contracts` y Backend).





