# Auditoría Consolidada — Equipo 1: Core Software (`team-core/`)

> **Corte:** `2026-12-30` (`origin/main` `5e2556e`)  
> **Integrantes:** Dev 1 (Backend & Datos) • Dev 2 (Frontend Web & App Móvil)

## Resumen de Estado

| Subcomponente | Avance Est. | Semáforo | Documento Detallado |
|---|---:|:---:|---|
| **Backend & Contratos** (`team-core/backend/`, `packages/contracts/`) | **~92 %** | 🟢/🟡 | [AUDITORIA_BACKEND.md](./AUDITORIA_BACKEND.md) |
| **Frontend Web** (`team-core/web/`) | **~90 %** | 🟢/🟡 | [AUDITORIA_WEB.md](./AUDITORIA_WEB.md) |
| **Aplicación Móvil** (`team-core/mobile/`) | **~88 %** | 🟡 | [AUDITORIA_MOBILE.md](./AUDITORIA_MOBILE.md) |

## Checklist Prioritario del Equipo 1 Antes del Feature Freeze (3 Ene 2027, 20:00)

- [ ] **Dev 1 (`P1`):** Agregar dedup Redis + emisión WS `alert.triggered` en `iot-bridge.service.ts` (`handleOperationalAlert`).
- [ ] **Dev 1 (`P1`):** Excluir `COMPENSADA` en `iot-bridge.service.ts` (`getAiKpis`) para igualar a `DashboardService`.
- [ ] **Dev 1 (`P1`):** Conectar `getAiForecast` en `iot-bridge.service.ts` con `analytics.demand_forecast_14d` / `ml_model_metrics` (con fallback `try/catch`).
- [ ] **Dev 1 (`P2`):** Evaluar `apk upgrade --no-cache` en stage `runner` del `Dockerfile` Alpine para reducir los 3 hallazgos altos de BusyBox (Trivy `H-08`).
- [ ] **Dev 2 Web (`P0`):** Coordinar con Eq. 3 re-ejecución de `smoke-web-qa.mjs` sobre `245158b` para cerrar oficialmente `H-02`, `H-06` UI y `alerts`.
- [ ] **Dev 2 Web (`P1`):** Parchear `vitest`/`tinypool` (2 críticas de dev en `npm audit`), agregar soporte `NEXT_PUBLIC_METABASE_EMBED_URL` e integrar servicio `web` en Compose de producción.
- [ ] **Dev 2 Móvil (`P0`):** Coordinar prueba E2E real del APK (`REQ-QA-07`) y prueba física **`QA-03`** (`bio-01`) junto a Auto 1 y Eq. 3.
- [ ] **Dev 2 Móvil (`P1`):** Condicionar `android.usesCleartextTraffic` a `false` en build `production` (HTTPS), apuntar build final a la URL HTTPS definitiva y revisar `H-08` (6 altas en `--omit=dev`).
