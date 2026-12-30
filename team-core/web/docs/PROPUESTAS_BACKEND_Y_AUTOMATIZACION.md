# Propuestas y Estado de Integración — `team-core/web`

> Sincronizado con `origin/main` (`f8277ba`, incluye **PR #6 Backend**, **PR #8 / #9 IoT**, **PR #10 QA** y **PR #11 Ops**).  
> Este documento mantiene el aislamiento absoluto de `team-core/web/`: no se modificaron carpetas de otros equipos.

---

## 1. Propuestas del Frontend ya Cerradas por Backend (PR #6) y Adaptadas en Web

| Propuesta original | Estado en Backend (`origin/main`) | Adaptación aplicada en `team-core/web` |
|---|---|---|
| `exposedHeaders` CORS (`X-Idempotency-Replayed`, `X-Trace-Id`, `X-Content-SHA256`) | **Cerrado** (`src/main.ts`) | Lectura directa de `X-Content-SHA256` al descargar evidencias y `X-Idempotency-Replayed` en ventas/OCs |
| `GET /api/v1/alerts` y `PATCH /api/v1/alerts/:id/acknowledge` + evento `alert.acknowledged` | **Cerrado** (`AlertsModule` + `@kakao-nexus/contracts`) | `src/lib/api/alerts.ts`, `ws-schemas.ts`, `RealtimeProvider` (hidratación directa + sync multi-sesión) y botón **Reconocer alerta** en `/twin` |
| Endpoint público QR `GET /api/v1/public/batches/:qr` (sin JWT ni costos) | **Cerrado** (`PublicBatchesController`) | Nueva ruta pública **`/lote/[qr]`** (`PublicBatchView`); el QR impreso de `/batches/[code]` apunta ahora a `/lote/[qr]` |
| `PATCH /api/v1/crm/opportunities/:id` | **Cerrado** (`CrmController`) | Kanban interactivo (drag-and-drop HTML5 + selector rápido de etapa) en `/crm` |
| `GET /api/v1/documents` | **Cerrado** (`DocumentsController`) | Nueva pestaña **Evidencias SHA-256** en `/scm` y `/audit` con descarga verificada |
| `H-01..H-03` KPIs honestos (`hasData`, `denominator`, `note`) | **Cerrado** (`DashboardService`) | `/dashboard` muestra **`Sin datos`** cuando `hasData === false`, barra en `0%` y nota humanizada (cierre visual de `H-02`) |
| `H-06` Solicitud explícita de liberación de cuarentena (`POST /erp/batches/:qr/request-release`) | **Cerrado** (`ErpController`) | Modal **Solicitar liberación** disponible en `/batches/[code]` y `/erp` cuando el lote está en `CUARENTENA_CALIDAD` |
| Hardening Docker `node:24-alpine` sin `npm`/`npx`/`yarn` globales (`H-08`) | **Cerrado en Backend** | Aplicado igualmente en `team-core/web/Dockerfile` con `HEALTHCHECK` usando `fetch` nativo de Node 24 |

---

## 2. Qué Falta / Qué Pedimos a Otros Equipos (30 Dic 2026)

### A. Para **Auto 1 (`team-automation/iot-*` y `emqx/`)**
- Ejecutar y compartir la evidencia física de **`QA-03`** con el lector **SecuGen Hamster Plus (`bio-01`)** real (firma de `APR-2027-0042`, 3 huellas fallidas `R-BIO-02`, y validación en `/approvals` y `/twin`).
- Completar pruebas integradas de `door-01..02` y `stock-01` para alimentar la tolva 3D (`BOD-GYE-TL`) y la curva climática real en `/batches/[code]` y `/lote/[qr]`.

### B. Para **Auto 2 (`team-automation/ops/`, `bi-analytics/`, `ai-assistant-svc/`)**
- Publicar **`team-automation/bi-analytics/`** (esquema estrella `analytics.*`, ETL y los 3 tableros Metabase `:3001`) y definir `NEXT_PUBLIC_METABASE_EMBED_URL` si desean embeberlos dentro del portal Web.
- Levantar **`ai-assistant-svc` (`:8001`)** con contrato `POST /chat` → `{ answer, sources, data }` (< 4 s) reenviando el `Authorization: Bearer <jwt>` del usuario final hacia `/api/v1/ai-tools/*`.
- Confirmar los 5 paneles IoT nuevos de Grafana v4 (`retest-grafana-c6f2361.json`) en el entorno integrado.

### C. Para **Equipo 3 (`team-docs-qa/`)**
- Re-ejecutar **`smoke-web-qa.mjs`** contra esta versión actualizada de `team-core/web` para cerrar visualmente **`H-02`** (`hasData === false` → *"Sin datos"*), verificar **`GET /api/v1/alerts` / `PATCH /acknowledge`** en `QA-02` y probar **`H-06`** desde la UI.
- Re-escanear con Trivy la nueva imagen `node:24-alpine` de `team-core/web/Dockerfile`.

### D. Decisiones Pendientes del **Líder / Producto**
1. Definir la política final **`H-05`** (`REQUIRE_RECEPTION_DOCUMENT`: `false` vs `true` en el entorno demo).
2. Validar las definiciones finales de **`catalogo-kpi.md`** (ventana mensual vs acumulada, método de `KPI-03`, grano de `KPI-05`, inventario promedio en `KPI-08`).
3. Confirmar si se actualiza `zod` a v4 a nivel de todo el monorepo (`@kakao-nexus/contracts`, `backend`, `web`, `mobile`). Hoy se mantiene **`zod@3.24.2`** como excepción justificada por compatibilidad con `@kakao-nexus/contracts` (ver `npm audit --omit=dev`).
