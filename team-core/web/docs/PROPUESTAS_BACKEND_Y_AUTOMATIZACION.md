# Propuestas Técnicas para Backend y Automatización

> Este documento registra las brechas y mejoras detectadas durante la construcción de `team-core/web` sin modificar carpetas de otros equipos (`team-core/backend/`, `packages/contracts/`, `team-automation/`).

---

## 1. Endpoints y CORS para `team-core/backend`

### 1.1 Exponer headers personalizados en CORS (`src/main.ts`)
- **Problema actual:** `app.enableCors({ ... })` no define `exposedHeaders`, por lo que los navegadores bloquean la lectura de `X-Idempotency-Replayed`, `X-Trace-Id` y `X-Content-SHA256` desde JavaScript.
- **Propuesta:** añadir en `team-core/backend/src/main.ts`:
  ```ts
  exposedHeaders: ['X-Idempotency-Replayed', 'X-Trace-Id', 'X-Content-SHA256'],
  ```
- **Mitigación actual en Web:** `src/lib/api/client.ts` detecta replay idempotente cuando `status === 200` en una petición con `Idempotency-Key` además de intentar leer `x-idempotency-replayed`.

### 1.2 Persistencia de reconocimiento de alertas (`GET /api/v1/alerts` y `PATCH /api/v1/alerts/:id/acknowledge`)
- **Problema actual:** la tabla `iot_alerts` existe en Prisma, pero no hay rutas REST dedicadas para listar alertas ni cambiar su `status` a `RECONOCIDA`.
- **Especificación propuesta:**
  - `GET /api/v1/alerts?site_id=&status=&severity=&limit=50&offset=0` → `200 { items: IotAlert[], total: number }`
  - `PATCH /api/v1/alerts/:id/acknowledge` (roles: `SUPER_ADMIN`, `GERENTE_GENERAL`, `GERENTE_SEDE`, `OPERADOR_BODEGA`) → `200 IotAlert` registrando `acknowledgedBy`, `acknowledgedAt` y `audit_logs`.
- **Mitigación actual en Web:** `RealtimeProvider` hidrata alertas desde `/dashboard/drilldown/shrinkage` + `/ai-tools/biometric-alerts` (solo para roles permitidos), fusiona `alert.triggered` y `biometric.event` en vivo, y ofrece marcado de vista en estado de sesión con aviso explícito.

### 1.3 Endpoint público de lectura QR (`GET /api/v1/public/batches/:qr`)
- **Justificación:** escanear un código QR impreso en un empaque o certificado por parte de un cliente final o jurado sin sesión debería mostrar origen, fechas y estado sanitario sin datos financieros internos.
- **Respuesta sugerida (`200 OK`, `@Public()`):** `{ qrCode, productName, sku, originFarm, harvestDate, expiryDate, status, climateSummary: { avgTempC, avgHumidityPct, samplesCount } }`.

### 1.4 Actualización de etapa en Pipeline CRM (`PATCH /api/v1/crm/opportunities/:id`)
- **Justificación:** hoy existe `GET/POST /crm/opportunities`, pero no `PATCH` para mover una tarjeta entre columnas (`PROSPECTO` → `CALIFICACION` → `PROPUESTA` → `NEGOCIACION` → `GANADA` / `PERDIDA`).
- **Payload `camelCase`:** `{ stage?: OpportunityStage, probabilityPct?: number, expectedValueUsd?: number }`.

### 1.5 Listado de evidencias documentales (`GET /api/v1/documents`)
- **Justificación:** permitir auditar todas las fotos/guías SHA-256 subidas filtrando por `site_id`, `entity_type` y `entity_id`.

### 1.6 Ampliación opcional de `ALLOWED_ORIGINS`
- **Sugerencia:** mantener `http://localhost:3000` (Web), `http://localhost:8081` (Expo), y añadir la URL Cloud HTTPS definitiva en `.env` de despliegue.

---

## 2. Integraciones pendientes para `team-automation`

### 2.1 Hypertable `iot.telemetry_climate` (Auto 1)
- Confirmar las 6 columnas exactas ya leídas por `ErpService` y `DashboardService`: `ts`, `device_id`, `site_id`, `warehouse_id`, `temperature_c`, `humidity_pct`.
- Recomendación de frecuencia para `POST /api/v1/internal/iot/telemetry-push`: **1 lectura cada 5 s por sensor** durante la defensa (suficiente para sparklines fluidas sin saturar Socket.IO).

### 2.2 Contrato JSON de `ai-assistant-svc` (`:8001`, Auto 2)
- `POST /chat` recibiendo `{ question, site_id, role }` con `Authorization: Bearer <jwt>` y `X-Trace-Id`.
- Respuesta esperada (`200 OK`):
  ```json
  {
    "answer": "Resumen en lenguaje natural...",
    "sources": [
      { "endpoint": "/api/v1/ai-tools/kpis", "site_scope": "SEDE-MCH", "generated_at": "..." }
    ],
    "data": { "quarantined_batches_count": 0 }
  }
  ```

### 2.3 Metabase BI embebido (`:3001`, Auto 2)
- Definir una variable de entorno pública `NEXT_PUBLIC_METABASE_EMBED_URL` cuando se publiquen los 3 tableros con drill-down para embeberlos dentro del Portal además del enlace externo actual.
