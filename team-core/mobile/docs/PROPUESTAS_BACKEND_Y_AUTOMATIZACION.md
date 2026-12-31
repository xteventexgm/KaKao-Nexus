# Propuestas y Estado de Integración — `team-core/mobile`

> **Sincronizado:** 30 de diciembre de 2026 con `main` (`231b2b3`: PR #6 Backend, PR #8/#9 IoT SecuGen, PR #10 QA, PR #11 Ops, Web `245158b`).  
> Mantiene aislamiento absoluto: **no** se modificaron carpetas de otros equipos.

---

## 1. Propuestas Móviles ya Cerradas por Backend (PR #6) y Adaptadas en `team-core/mobile`

| Propuesta original | Estado en Backend (`main`) | Adaptación en `team-core/mobile` |
|---|---|---|
| `GET /api/v1/alerts` + `PATCH /api/v1/alerts/:id/acknowledge` + WS `alert.acknowledged` | **Cerrado** (`AlertsModule` + `@kakao-nexus/contracts`) | `alertsApi` + hidratación para todos los roles + sync WS `alert.acknowledged` + botón **Reconocer** según RBAC |
| `exposedHeaders` CORS + `exp://` / túneles dev | **Cerrado** (`src/main.ts`) | Compatible con Wi-Fi LAN (`usesCleartextTraffic: true`) y túneles HTTPS (`trycloudflare`, `lhr.life`, `ngrok`) |
| Endpoint público QR `GET /api/v1/public/batches/:qr` | **Cerrado** (`PublicBatchesController`) | Modo `?public=1` en `app/batch/[code].tsx` + botones rápidos en `app/login.tsx` |
| `POST/DELETE /api/v1/users/me/push-token` | **Cerrado** (`user_push_tokens` + `ExpoPushService`) | `authApi.registerPushToken` / `unregisterPushToken` + limpieza automática en logout |
| `H-01..H-03` KPIs honestos (`hasData`, `denominator`, `note`) | **Cerrado** (`DashboardService`) | `KpiTile.tsx` muestra **`Sin datos`** + `SIN DATOS` + `note` cuando `hasData === false` |
| `H-04` Aislamiento cross-sede en QR | **Cerrado** (`ErpService.getBatchByQr`) | Error `403` claro con `trace_id` visible en `app/batch/[code].tsx` |
| `H-06` Liberación explícita de cuarentena | **Cerrado** (`POST /erp/batches/:qr/request-release`) | Formulario **"Solicitar liberación"** en `app/batch/[code].tsx` cuando `status === 'CUARENTENA_CALIDAD'` |

---

## 2. Qué Pedimos Revisar / Confirmar a Otros Equipos

### A. Para **Auto 1 (`team-automation/iot-*` y `emqx/`)**
- **Tabla `iot.telemetry_climate`:** confirmar en la demo que `iot-ingestion-svc` haya corrido `01_init_iot_hypertables.sql` para eliminar el warning Prisma `42P01` en `GET /dashboard/kpis` y poblar la gráfica térmica real en `app/batch/[code].tsx` y el `climateSummary` en QR público.
- **Prueba física `QA-03` (SecuGen Hamster Plus `bio-01`):** coordinar prueba en vivo con el APK móvil y la Web abiertos en **Aprobar** para capturar evidencia real de: (1) firma `APR-2027-0042` (`BIOMETRIC_PHYSICAL`), (2) 3 huellas fallidas (`R-BIO-02`) bloqueando despacho en `BOD-MCH-A` y vibración/banner crítico en el celular.

### B. Para **Auto 2 (`team-automation/ops/`, `bi-analytics/`, `ai-assistant-svc/`)**
- **`ai-assistant-svc` (`:8001`):** exponer `POST /chat` → `{ answer, sources, data }` (< 4 s) reenviando el `Authorization: Bearer <jwt>` del usuario hacia `/api/v1/ai-tools/*` (hoy el APK muestra correctamente la tarjeta de contingencia `503` con `cachedKpis`).
- **URL HTTPS final de demo:** compartir la URL HTTPS definitiva (Cloudflare/cloud) para incluirla como preset o `EXPO_PUBLIC_API_URL` en el build final `production`/`preview`.

### C. Para **Equipo 3 (`team-docs-qa/`)**
- **Estado `H-08` en `team-core/mobile` (`npm audit --omit=dev` al 30 Dic 2026):**
  - `0` críticas, **`6` altas** (`expo-router`, `query-string`, `decode-uri-component`, `css-select`, `domutils`, `zod@3.24.2`).
  - **Nota:** `expo-router@~57.0.32` está fijado por **Expo SDK 57** (`bundledNativeModules.json`) y `zod@3.24.2` es compartido por `@kakao-nexus/contracts`, `backend` y `web` (excepción justificada hasta migrar el monorepo a `zod@4`).
- **Evidencias listas para retest QA:** APK `preview` compilado en EAS (`@xteventexgm/kakao-nexus-mobile`, `projectId: 9128355e-cb39-4d5f-947a-bd37e79bb43f`), pruebas `H-02`, `H-04`, `H-06`, QR público y alertas persistentes adaptadas y verificadas por Jest.

#### Fila sugerida para `team-docs-qa/docs/REQUERIMIENTOS_A_OTROS_EQUIPOS.md`
```markdown
| 2026-12-30 | v1.3 / Dev 2 (Móvil) | `REQ-QA-03..07`, `H-02`, `H-04`, `H-06`, `H-08` en `team-core/mobile`: adaptado a PR #6 (`GET/PATCH /alerts` + WS `alert.acknowledged`, `GET /public/batches/:qr`, `POST /erp/batches/:qr/request-release`, `POST/DELETE /users/me/push-token`, `KpiTile` `"Sin datos"`). Fix teclado Android (`keyboard-controller`), `usesCleartextTraffic: true` para LAN y APK EAS operativo. Ver `team-core/mobile/docs/RUNBOOK_LEVANTAMIENTO_Y_PRUEBAS.md`. | Corregido reportado (retest QA y `QA-03` físico pendientes) |
```

### D. Decisiones Pendientes del **Líder**
1. Confirmar **`H-05`** (`REQUIRE_RECEPTION_DOCUMENT`: `false` vs `true` en el entorno demo). La app móvil ya permite capturar y adjuntar `documentId` con `SHA-256`.
2. Decidir si se configura **Firebase FCM (`google-services.json`)** para activar `expo-notifications` con la app completamente cerrada (con la app abierta, Socket.IO + vibración háptica ya están activos).
3. Decidir si se coordina la migración a **`zod@4`** en todo el monorepo tras la defensa.
