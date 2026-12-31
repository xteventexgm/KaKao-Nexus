# Auditoría — Frontend Web (`team-core/web/`)

> **Responsable:** Equipo 1 — Dev 2 (Frontend Web & Móvil)  
> **Corte:** `2026-12-30` (`origin/main` `5e2556e`, último commit web `245158b`)  
> **Estado general:** **~90 %** 🟢/🟡

---

## 1. Fortalezas Comprobadas

- **Stack y modularidad:** Next.js 16 + React 19.2 + TypeScript estricto + Tailwind CSS v4 + TanStack Query + Zod + Recharts + Socket.IO (con fallback SSE vía `fetch`/`ReadableStream`).
- **Identidad visual y diferenciadores completos:**
  - Tema editorial propio (modo oscuro Cacao Vault / modo claro Pergamino) con `Fraunces`, `Plus Jakarta Sans` y `JetBrains Mono`.
  - **16 rutas completas:** `/login`, `/dashboard` (10 KPIs + 3 drill-downs), `/twin` (Digital Twin **2D SVG + 3D Three.js** con modelos `.glb` propios), `/approvals` (firma biométrica en vivo), `/erp`, `/scm` (Evidencias SHA-256), `/crm` (Kanban drag-and-drop), `/batches/[code]` (impresión A4), **`/lote/[qr]` (público sin JWT)**, `/settings/rules`, `/ai`, `/audit`, `/chaos` y **`/presentation` (deck interactivo de 10 slides)**.
  - Video intro propio (`.mp4`, `.webm`, poster WebP) y respeto a `prefers-reduced-motion`.
- **Adaptación a PR #6 ya integrada en `245158b`:**
  - Cierre en código de **`H-02`** (`dashboard-view.tsx` `L253–L263` renderiza `"Sin datos"` cuando `hasData === false`, barra `0 %` y nota humanizada).
  - Integración de `GET /api/v1/alerts`, `PATCH /api/v1/alerts/:id/acknowledge` y evento WS `alert.acknowledged`.
  - Integración de `POST /api/v1/erp/batches/:qr/request-release` (`H-06`).
  - `Dockerfile` multi-stage endurecido en `node:24-alpine` sin `npm`/`npx`/`yarn` globales y con `HEALTHCHECK` nativo `fetch`.
- **Calidad local reportada en `AUDIT_LOG.md`:** ESLint `0` errores, `tsc --noEmit` OK, Vitest `10/10`, `next build` OK.

---

## 2. Qué Falta y Qué Debe Mejorar

| ID | Prioridad | Área / Archivo | Descripción | Acción Requerida |
|---|:---:|---|---|---|
| **WEB-01** | **P0** | Retest QA (`H-02`, `H-06`, `alerts`) | QA aún tiene `H-02` **ABIERTO** sobre la versión anterior `d2111b4` aunque `245158b` ya lo corrigió en código. | Entregar build/levantamiento de `245158b` a Equipo 3 para re-ejecutar `smoke-web-qa.mjs` y cerrar visualmente `H-02`, `H-06` y reconocimiento de alertas. |
| **WEB-02** | **P0** | Integración en vivo `QA-03` y `AI` | Falta verificar en pantalla real: (a) transición `/approvals` → `APROBADA (HUELLA VERIFICADA)` con SecuGen `bio-01`; (b) respuesta `200 OK` en `/ai` con badge **"Fuente verificada"** + JSON cuando Auto 2 levante `:8001`. | Participar en sesión conjunta con Auto 1 y Auto 2 y guardar capturas actualizadas para manual ejecutivo y `evidence/`. |
| **WEB-03** | **P1** | Seguridad `H-08` (`team-core/web/package.json`) | `npm audit` reportó **2 críticas en dev** (`vitest` / `tinypool`) y **1 alta en prod** (`zod@3.24.2`). Además, la nueva imagen `node:24-alpine` de `Dockerfile` aún no tiene escaneo Trivy registrado por QA. | Evaluar actualización compatible de `vitest` (ej. parche `>=3.x`), mantener documentada la excepción de `zod@3.24.2` y coordinar Trivy de la imagen Web con Equipo 3. |
| **WEB-04** | **P1** | Integración BI Metabase (`src/lib/config.ts`, `dashboard-view.tsx`) | `config.ts` ya soporta `NEXT_PUBLIC_METABASE_URL` (enlace externo), pero aún **no** soporta `NEXT_PUBLIC_METABASE_EMBED_URL` para incrustar los tableros de `bi-analytics` (`PR #12`) cuando Auto 2 los publique. | Añadir soporte opcional de iframe embebido (con fallback al enlace externo si la variable no está definida) en `/dashboard` o subpestaña BI. |
| **WEB-05** | **P1** | Orquestación Docker / Producción | Falta incluir el servicio `web` (`team-core/web/Dockerfile`) en el Compose integrado/producción de Ops sobre `kakao-nexus-net` con `ARG NEXT_PUBLIC_*` apuntando a la URL HTTPS definitiva. | Validar `docker build -t kakao-nexus-web team-core/web` con las URLs HTTPS finales y pasar variables requeridas a Auto 2. |
| **WEB-06** | **P2** | Pulido `/presentation` y build prod | Verificar que las diapositivas embebidas en `/presentation` manejen con gracia la ausencia de sesión o token vencido; asegurar `NEXT_PUBLIC_ENABLE_DEMO_SWITCHER=false` si se decide desactivarlo en producción pública (o mantenerlo protegido solo para la demo). | Revisar flujo completo del deck de 10 slides durante el ensayo general del 4 Ene. |

---

## 3. Criterio de Cierre de Web

1. `H-02`, `H-06` y alertas persistentes **retesteados y cerrados en QA** sobre `>= 245158b`.
2. Imagen Docker `kakao-nexus-web` construida y escaneada con Trivy (sin críticos en runtime).
3. Navegación HTTPS comprobada incluyendo `/lote/[qr]` público, `/approvals` con firma física `bio-01` y `/ai` con `200 OK` (más prueba controlada `503`).
