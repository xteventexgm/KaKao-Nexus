# Auditoría Global — KAKAO NEXUS (`docs-global/`)

> **Fecha de corte:** `2026-12-30` (`America/Guayaquil`, `UTC-05:00`)  
> **Rama / Commit auditado:** `origin/main` @ `5e2556e` (`PR #1` a `PR #12` integrados, `806` entradas en árbol)  
> **CI al corte:** `Verify Monorepo Structure` ✅ | `Secret Scan (Gitleaks)` ✅  
> **Propósito:** ofrecer a cada equipo un diagnóstico objetivo, verificable y accionable sobre **qué está listo**, **qué falta**, **qué bugs reales se detectaron** y **qué debe mejorar** antes de la defensa final.

---

## 1. Hitos y Plazos Críticos

| Hito | Fecha y Hora (UTC-05:00) | Estado |
|---|---|---|
| Feature Freeze (congelamiento de funcionalidades) | **Domingo 3 Ene 2027, 20:00** | ⏳ **4 días restantes** |
| Ensayo General cronometrado (20 min + cambio inesperado `< 60 s`) | **Lunes 4 Ene 2027** *(objetivo interno)* | ⏳ Pendiente de coordinar |
| Subida final EVEA-UTMACH (margen 2 h) | **Miércoles 6 Ene 2027, 11:30** | ⏳ Pendiente |
| Cierre oficial EVEA-UTMACH | **Miércoles 6 Ene 2027, 13:30** | — |

---

## 2. Salud Global por Equipo y Subcomponente

| Equipo / Subcomponente | Carpeta | Avance Est. | Semáforo | Bloqueante / Acción Principal |
|---|---|---:|:---:|---|
| **Eq. 1 — Backend & Datos** | `team-core/backend/` + `packages/contracts/` | **~92 %** | 🟢/🟡 | 3 ajustes puntuales en `iot-bridge.service.ts` (`handleOperationalAlert`, `getAiKpis`, `getAiForecast`) + `apk upgrade` BusyBox residual. |
| **Eq. 1 — Frontend Web** | `team-core/web/` | **~90 %** | 🟢/🟡 | Retest QA de `H-02`/`H-06`/`alerts` sobre `245158b`, dev deps `vitest`, Trivy imagen y soporte `NEXT_PUBLIC_METABASE_EMBED_URL`. |
| **Eq. 1 — App Móvil** | `team-core/mobile/` | **~88 %** | 🟡 | Validación QA E2E del APK físico (`REQ-QA-07`), `usesCleartextTraffic` solo dev, revisión `H-08` (6 altas) y prueba `QA-03`. |
| **Eq. 2 — Auto 1 (IoT / Bio / EMQX)** | `team-automation/{emqx,iot-*}/` | **~85 %** | 🟡 | **P0:** prueba física real **`QA-03`** con lector SecuGen `bio-01` + pruebas integradas `R-OPS-04` (`door`/`stock`). |
| **Eq. 2 — Auto 2 (Ops / OTel)** | `team-automation/ops/` | **~85 %** | 🟢/🟡 | Retest en vivo de Grafana `v4` (`18` paneles), `docker-compose.yml`/`prod.yml` HTTPS y `QA-10` con 3 esquemas. |
| **Eq. 2 — Auto 2 (BI / ML)** | `team-automation/bi-analytics/` | **~75 %** | 🟡 | Ejecutar ETL + ML en BD integrada, crear rol `kakao_bi_ro`, publicar **Metabase (`:3001`)** y reconciliar KPIs. |
| **Eq. 2 — Auto 2 (Asistente IA)** | `team-automation/ai-assistant-svc/` | **~10 %** | 🔴 | **MAYOR BLOQUEANTE DEL PROYECTO:** solo existe documentación base; **0 % de código implementado** (`:8001` + `QA-08`). |
| **Eq. 3 — Docs / Arquitect. / BPMN / QA** | `team-docs-qa/` | **~82 %** | 🟢/🟡 | Ejecutar retests pendientes (`H-02`, Grafana `v4`, APK, BI, Trivy Web/IoT), **`QA-03`**, **`QA-08`** y ensayo general. |
| **Gobernanza / Líder / CI-CD** | `.github/`, raíz monorepo | **~65 %** | 🟡 | Actualizar `CODEOWNERS`, decidir `origin/develop` vs `main`, ampliar `ci.yml`, decisiones `H-05`/KPIs/`zod@4`/FCM/Cloud. |

> **Conclusión ejecutiva:** el proyecto tiene una base arquitectónica e ingenieril sobresaliente (`806` archivos, 12 PRs integrados, CI verde, pruebas reales en backend/IoT/k6/restore), pero **el riesgo principal de aquí al 3 de enero** se concentra en dos entregables críticos: **`ai-assistant-svc/` (`:8001`)** y la evidencia física real **`QA-03` (`bio-01`)**, seguidos de la puesta en vivo de **Metabase (`:3001`)** y el **despliegue integrado/HTTPS**.

---

## 3. Matriz Semáforo de los 15 Entregables Oficiales (DOC-01 §2.1)

| # | Entregable Oficial | Dueño(s) | Estado al corte `5e2556e` | Semáforo | Qué falta para cerrar |
|---:|---|---|---|:---:|---|
| 1 | Repositorio(s) con historial real | Todos / Líder | 12 PRs mergeados en `main`; `origin/develop` atrasada 67 commits; `CODEOWNERS` con placeholder único | 🟡 | Asignar los 5 usuarios en `CODEOWNERS`, resolver `develop`, ampliar `ci.yml`, crear tag `v1.0.0`. |
| 2 | Web desplegada y móvil ejecutable | Dev 2, Auto 2 | Web completa en `team-core/web/`; APK EAS generado en `team-core/mobile/` | 🟡 | Desplegar Web HTTPS, validar APK físico E2E (`REQ-QA-07`) y apuntar build final a URL HTTPS. |
| 3 | Backend/API desplegado y documentado | Dev 1, Auto 2 | 14 módulos, 63 rutas OpenAPI, Swagger, `health/live`/`ready`, Alpine hardened | 🟢/🟡 | Corregir 3 puntos de `iot-bridge.service.ts` y desplegar en entorno Cloud HTTPS. |
| 4 | Broker MQTT y dispositivos | Auto 1 | EMQX 5.8.4 + ACL/TLS (`QA-09` PASS local), simuladores, ingesta y puente SecuGen compilado | 🟡 | Evidencia física real **`QA-03`** (`bio-01`) y pruebas integradas `door-01..02` / `stock-01`. |
| 5 | Modelo de datos y diccionario | Docs/QA, Dev 1, Auto 1/2 | DER `public`, diccionario, `esquemas-iot-analytics.md`, DDL `iot` y `analytics` listos | 🟡 | Revalidar `EXPLAIN ANALYZE` si aplica y alinear con tablas reales tras correr ETL `bi-analytics`. |
| 6 | Diagramas C4 (contexto, contenedores, componentes) | Docs/QA | Niveles 1–3 en MD + PNG actualizados a `c6f2361` | 🟢/🟡 | Actualizar con `bi-analytics` (`PR #12`), `ai-assistant-svc` y URL Cloud final. |
| 7 | Diagrama de despliegue | Docs/QA, Auto 2 | Preliminar LAN/VPN y objetivo HTTPS en MD + PNG | 🟡 | Reflejar topología final `docker-compose.prod.yml` + proxy TLS + URL pública. |
| 8 | BPMN AS-IS / TO-BE + matriz | Docs/QA | 4 modelos BPMN + PNG validados en Bizagi sin errores | 🟢/🟡 | Cotejo funcional final con los 5 integrantes (especialmente tras `QA-03`). |
| 9 | Dashboard BI y catálogo KPI (≥ 8, ≥ 1 IoT) | Auto 2, Docs/QA | 10 KPIs en API, `catalogo-kpi.md`, DDL/ETL/ML en `bi-analytics/` (`MAPE 6.961 %`) | 🟡 | Correr ETL/ML en BD integrada, publicar **Metabase (`:3001`)** con 3 drill-downs y aprobar definiciones. |
| 10 | Informe técnico de IoT | Auto 1, Docs/QA | Borrador en `team-docs-qa/reports/informe-iot.md` + `README_IOT.md` | 🟡 | Incorporar evidencia física `bio-01`, `R-OPS-04` y captura de recarga `< 60 s`. |
| 11 | Informe arquitectura, ADRs, seguridad, OTel | Docs/QA, Auto 2 | 6 ADRs, Gitleaks 0, Trivy backend `512→16`, correlación Tempo/Loki | 🟡 | Retest Grafana `v4`, Trivy Web/IoT, evidencia `QA-08` (6 riesgos IA) y cierre `H-08`. |
| 12 | Informe de pruebas (MQTT, k6, negativa, backup) | Todos / Docs/QA | `QA-01`, `QA-02` (simulado), `QA-04` k6 `30→5/25`, `QA-09`, `QA-10` local, `H-07`/`H-06` PASS | 🟡 | Faltan **`QA-03`** físico, **`QA-08`** IA, **`QA-10`** con 3 esquemas, retests `H-02`/APK/Grafana `v4`. |
| 13 | Manual instalación / config / despliegue | Docs/QA, Auto 2 | Borrador actualizado en `team-docs-qa/manuals/install-deploy.md` | 🟡 | Validar pasos con despliegue final integrado (`docker-compose.prod.yml` + `ai-assistant-svc`). |
| 14 | Manual ejecutivo para gerencia | Docs/QA | Borrador con capturas previas en `team-docs-qa/manuals/executive-guide.md` | 🟡 | Actualizar capturas tras cierre `H-02`, Metabase `:3001`, chat IA y móvil conectado. |
| 15 | Defensa técnica y gerencial | Todos / Docs/QA | Guion de 20 min en `guion-defensa.md` + deck `/presentation` en Web | 🟡 | Ensayo general cronometrado (4 Ene) y medición real de cambio inesperado `< 60 s`. |

---

## 4. Navegación por Equipo

Cada equipo tiene su carpeta dedicada con hallazgos puntuales, rutas/líneas verificadas y checklist de cierre:

- **Transversal:** [Matriz de Dependencias, Bloqueantes y Decisiones](./MATRIZ_DEPENDENCIAS_Y_DECISIONES.md)
- **Equipo 1 — Core Software (`team-core/`):**
  - [Resumen Equipo 1](./team-core/README.md)
  - [Auditoría Backend & Datos (`Dev 1`)](./team-core/AUDITORIA_BACKEND.md)
  - [Auditoría Frontend Web (`Dev 2`)](./team-core/AUDITORIA_WEB.md)
  - [Auditoría App Móvil (`Dev 2`)](./team-core/AUDITORIA_MOBILE.md)
- **Equipo 2 — Automatización, IoT, BI/IA & DevOps (`team-automation/`):**
  - [Resumen Equipo 2](./team-automation/README.md)
  - [Auditoría IoT, Biometría Física `bio-01` & EMQX (`Auto 1`)](./team-automation/AUDITORIA_IOT_BIOMETRIA_EMQX.md)
  - [Auditoría BI, Asistente IA & Ops/Cloud (`Auto 2`)](./team-automation/AUDITORIA_BI_IA_OPS.md)
- **Equipo 3 — Arquitectura, Documentación, BPMN & QA (`team-docs-qa/`):**
  - [Auditoría Docs, Arquitectura, BPMN & QA (`Equipo 3`)](./team-docs-qa/AUDITORIA_DOCS_QA.md)
- **Gobernanza y Líder (`.github/`, raíz):**
  - [Auditoría del Líder, Ramas y CI/CD](./gobernanza-lider/AUDITORIA_LIDER_Y_CI_CD.md)

---

> **Nota de seguridad:** esta auditoría **no** contiene contraseñas, tokens JWT, claves API, valores de `.env` ni plantillas biométricas. Las credenciales demo deben compartirse exclusivamente por canal privado.
