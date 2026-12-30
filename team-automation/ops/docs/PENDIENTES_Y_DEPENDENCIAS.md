# Pendientes y Dependencias entre Equipos — Vista Auto 2 (`ops/` / BI / IA)

> **Alcance de este documento:** cubre **constancia del bloque Día 1–2 (28–29 Dic)** —incluyendo lo que ya se completó— y **únicamente el siguiente bloque Día 3–4 (30–31 Dic)**.  
> **Última revisión:** 30 de diciembre de 2026 (ramas revisadas: `origin/main` `c6f2361`, `origin/feat/iot-biometric-platform` `b717d8d`, `origin/docs/qa-kevin` `4de33cb`, `origin/feat/ai-bi-ops-cortex`, `origin/develop` `83f2b6f`).

---

## Bloque Día 1–2 (28–29 Dic)

> *Meta del cronograma:* Estructura repo, Docker base, contratos API/MQTT congelados, prueba de huella física `bio-01`, BPMN AS-IS y C4 Contexto/Contenedores.

### Constancia de lo que se necesitaba y su estado actual

| Entregable | Responsable | Estado Actual (30 Dic) | Evidencia / Ubicación | Qué falta o dependencia |
|---|---|---|---|---|
| **Estructura del monorepo** | Base / Todos | ✅ Completado | `main` y `develop` (`83f2b6f`), CI `structure-check` + Gitleaks | Nada — disponible en todas las ramas |
| **Docker base + OpenTelemetry base** | **Equipo 2 / Auto 2** *(nosotros)* | ✅ Completado en `main` | PR #1, #4 y #7 en `origin/main` (`c6f2361`) + fix Grafana `v4` (`otelcol_*` sin `_total` + paneles IoT) y limpieza `${VAR}` en `feat/ai-bi-ops-cortex` | Pendiente PR/merge del ajuste `v4` + re-verificación puntual de paneles Grafana |
| **Contratos API / MQTT congelados** | Equipo 1 (Core) | ✅ Completado en `main` | PR #2 y PR #6 (`90accd0`) en `origin/main` (`packages/contracts/`, **63 rutas** + `alert.acknowledged`) | Nada — ya está en `main` |
| **Prueba de huella física `bio-01`** | Equipo 2 / Auto 1 | ⏳ Código en `main`, prueba física pendiente | `team-automation/iot-biometric-device/` (SecuGen Helper + bridge SQLite) mergeado en PR #8 (`c6f2361`) | Coordinar **`QA-03`** con lector físico real (`OC > USD 2,000`, SoD, firma física y 3 fallos; no simular firma como evidencia real) |
| **BPMN AS-IS** | Equipo 3 (Docs/QA) | ✅ Completado en `main` | PR #3 (`5f1727f`) en `origin/main`: `P1` y `P2` validados en Bizagi | Nada — ya está en `main` |
| **C4 Contexto / Contenedores** | Equipo 3 (Docs/QA) | ✅ Completado en `main` | PR #3 (`5f1727f`) y actualización en `origin/docs/qa-kevin` (`4de33cb`) | Pendiente revisión/PR de `docs/qa-kevin` (`4de33cb`) → `main` |

---

## Bloque Día 3–4 (30–31 Dic)

> *Meta del cronograma:* ERP/SCM/CRM/Workflow + concurrencia/idempotencia/Outbox, ingesta IoT + TimescaleDB + 4 reglas dinámicas, Digital Twin 2D, Metabase BI y BPMN TO-BE.

### 1. Qué nos toca hacer a nosotros (Equipo 2 / Auto 2)

| Tarea Auto 2 | Carpeta | Estado | Detalle |
|---|---|---|---|
| **Fix Grafana `v4` (`retest-grafana-c6f2361.json`) + limpieza `${VAR}`** | `team-automation/ops/` | ✅ Hecho en rama | Corregidos nombres `otelcol_*` sin `_total`, retirado `or vector(0)` en métricas de ingesta, añadidos 5 paneles IoT (`kakao_nexus_iot_*`), sincronizado `ops/` sobre `origin/main` (`c6f2361`) y documentado arranque de 4 capas |
| **Esquema estrella `analytics.*`** | `team-automation/bi-analytics/` | ⏳ Por hacer *(prioridad #1)* | DDL alineado con `public.*` (`schema.prisma`) e `iot.*` (`01_init_iot_hypertables.sql` real de Auto 1) y `esquemas-iot-analytics.md` (`dim_*`, `fact_sales`, `fact_inventory_movements`, `fact_procurement_otif`, `fact_biometric_events`, `fact_iot_hourly`) |
| **Pipeline ETL/ELT reproducible** | `team-automation/bi-analytics/` | ⏳ Por hacer | Script SQL + Python idempotente en solo lectura sobre `public.*` e `iot.*`, escritura exclusiva en `analytics.*` |
| **Dashboard Metabase BI (≥ 3 drill-downs)** | `team-automation/bi-analytics/` | ⏳ Por hacer | Conectar Metabase (`:3001`) a `analytics.*` con los 3 drill-downs, reconciliar los **10 KPIs** (`catalogo-kpi.md` de QA `4de33cb`, mostrando *Sin datos* cuando `hasData=false`) y publicar `NEXT_PUBLIC_METABASE_EMBED_URL` |
| **Backup/Restore integrado (`public` + `iot` + `analytics`)** | `team-automation/ops/` | ⏳ Por hacer | Ejecutar `scripts/backup.sh` y `scripts/restore-test.sh` sobre el stack completo cuando ya existan tablas `analytics.*` |

### 2. Estado de los demás equipos para cerrar Día 3–4

#### Equipo 1 — Core Software (`Dev 1` Backend + `Dev 2` Web/Móvil)
- **Backend (`origin/main` `c6f2361`):** ✅ integrado y retesteado por QA (`H-06`, `H-07`, `KPI-01`, `KPI-06`, `QA-01`, `QA-04`, Trivy `1→0` críticos / `119→3` altos, logs/trazas OTel `201`/`403` en Tempo/Loki).
- **Web y Móvil (`origin/main`):** pendiente de Dev 2 confirmar **`H-02` visual** (`hasData=false` → *"Sin datos"*), estado de `npm audit` Web/Móvil (`H-08`) y URL/APK final.

#### Equipo 2 — Auto 1 (`IoT / Biometría / EMQX`)
- **EMQX 5.8 + ACL/TLS + simuladores + `iot-ingestion-svc` + DDL `iot.*` (4 hypertables):** ✅ **mergeado en `origin/main` (`c6f2361`, PR #8)** (+ commit README `b717d8d` en `origin/feat/iot-biometric-platform`). QA ya validó `QA-02` simulado y `QA-09` local.
- **Pendiente de Auto 1:** ejecutar prueba física **`QA-03`** con lector SecuGen `bio-01` y pruebas restantes de puerta/tolva (`door-01..02`, `stock-01`) para alimentar `fact_biometric_events` y `fact_iot_hourly`.

#### Equipo 3 — Arquitectura, Docs, BPMN & QA (`origin/docs/qa-kevin` `4de33cb`)
- **BPMN TO-BE:** ✅ ya en `origin/main` (`5f1727f`).
- **Propuesta `catalogo-kpi.md` y retests `c6f2361`:** publicados en `origin/docs/qa-kevin` (`4de33cb`). **Necesitamos:** acuerdo final del líder sobre `catalogo-kpi.md` y política `H-05` (`REQUIRE_RECEPTION_DOCUMENT`), y merge de `docs/qa-kevin` → `main`.
