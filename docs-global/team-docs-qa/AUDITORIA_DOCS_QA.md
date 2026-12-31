# Auditoría — Arquitectura, Documentación, BPMN & QA (`team-docs-qa/`)

> **Responsable:** Equipo 3 — Kevin (Docs, Arquitectura, BPMN & QA)  
> **Corte:** `2026-12-30` (`origin/main` `5e2556e`, PR #3 y #10 integrados)  
> **Estado general:** **~82 %** 🟢/🟡 (la documentación y trazabilidad QA más sólidas del proyecto)

---

## 1. Fortalezas Comprobadas

- **Modelado y arquitectura completos:**
  - 4 modelos BPMN AS-IS / TO-BE (`.bpmn` + `.png`) **validados en Bizagi** sin errores, advertencias ni sugerencias (`29/12/2026`), más matriz de trazabilidad.
  - Diagramas C4 niveles 1–3 y diagrama de despliegue preliminar (MD + PNG).
  - 6 ADRs (`ADR-001` a `ADR-006`).
  - DER `public`, diccionario `public`, `esquemas-iot-analytics.md` y `catalogo-kpi.md`.
- **Evidencia QA rigurosa e independiente (60+ artefactos sanitizados en `qa/evidence/`):**
  - `QA-01` (venta Web Playwright `50 → 49`, factura EMITIDA) PASS.
  - `QA-02` (cuarentena `env-02` simulado `120 → 120`, venta `409`, alerta, SCM, Twin) PASS.
  - `QA-04` (k6 `2.4.0`, `30 VUs → 5 HTTP 201 / 25 HTTP 409`, stock `0`, `p95 = 358.02 ms`) PASS.
  - `QA-09` (ACL/TLS `4/4`, ingesta `7/7`, sesión `8/8`) PASS local.
  - `QA-10` (restore local `36` tablas / `142` filas en `public` + `iot`) PASS.
  - `H-07` (`403` correlacionado `8/8` en Tempo/Loki/auditoría) y `H-06` (`12/12` API) PASS.
  - Gitleaks `0` hallazgos y Trivy Backend (`512 → 16`, `0` críticos).
- **Gestión y defensa:** `plan-pruebas.md`, `control-rubrica.md`, `incidentes.md`, `informe-pruebas.md`, `gobernanza-ia.md`, `informe-iot.md`, manuales y `guion-defensa.md` (20 min).

---

## 2. Qué Falta y Qué Debe Mejorar

| ID | Prioridad | Tipo | Descripción | Acción Requerida |
|---|:---:|---|---|---|
| **QA-R01** | **P0** | Retest listo **HOY** | `H-02` Web (`245158b`), `H-06` UI y `GET/PATCH /alerts` ya fueron integrados a `main`, pero `incidentes.md` y `control-rubrica.md` aún reflejan `H-02` abierto sobre `d2111b4`. | Re-ejecutar `smoke-web-qa.mjs` y comprobación de alertas/`H-06` UI sobre `>= 245158b`; actualizar estado oficial en `incidentes.md` e `informe-pruebas.md`. |
| **QA-R02** | **P0** | Retest listo **HOY** | La observación Grafana (`otelcol_*` sin `_total`) fue corregida en PR #11 (`97b252b`, dashboard `v4` de 18 paneles). | Re-ejecutar la verificación `retest-grafana` sobre `v4` (capturar render visual + datos reales Core e IoT) y actualizar `REQ-QA-10`. |
| **QA-R03** | **P0** | Prueba E2E #3 (`DOC-04 §5`) | **`QA-03` físico pendiente:** cuota de E2E funcionales sigue en 2/3 (`QA-01`, `QA-02`) hasta ejecutar la firma física con `bio-01`. | Ejecutar en coordinación con Auto 1, Dev 1 y Dev 2 sobre el lector SecuGen real (OC > USD 2,000, SoD negativo, 3 fallos `R-BIO-02` y firma `BIOMETRIC_PHYSICAL`). |
| **QA-R04** | **P0** | Prueba IA (`REQ-QA-12`) | **`QA-08` pendiente** de que Auto 2 implemente `ai-assistant-svc/` (`:8001`). | Ejecutar pruebas de citas `sources`, rechazo cross-sede / *prompt injection* (`403` + log), consumo de tokens/costo y degradación controlada `503`. |
| **QA-R05** | **P0** | Retest Móvil (`REQ-QA-07`) | Falta validación QA independiente del APK físico (`>= 962179a`) conectado al stack integrado. | Probar en celular real: login biométrico, QR (`?public=1` y autenticado), recepción SCM con foto SHA-256, alerta live y aprobación móvil SoD. |
| **QA-R06** | **P1** | Seguridad `H-08` pendiente | Trivy solo se ejecutó sobre `backend`. Faltan imágenes **`team-core/web`** y **`team-automation/iot-ingestion-svc`**, además de `npm audit` actualizado de `web` y `mobile`. | Escaneo Trivy de imágenes Alpine de Web e Ingesta y consolidación de tabla de seguridad (incluyendo excepciones justificadas `zod@3.24.2` / `expo-router`). |
| **QA-R07** | **P1** | Validación BI (`REQ-QA-11`) & `QA-10` 3 esquemas | `analytics.*` (`PR #12`) todavía no estaba poblado en el último `QA-10` (`analytics` vacío). | Cuando Auto 2 ejecute ETL/ML y Metabase: validar `kakao_bi_ro`, reconciliar KPIs vs API Core y correr `QA-10` con los scripts oficiales de `ops/scripts/` sobre los 3 esquemas poblados. |
| **QA-R08** | **P1** | Sincronización documental final | `c4-02-containers`, `deployment-diagram`, `control-rubrica.md`, `informe-iot.md`, `gobernanza-ia.md`, `manuals/install-deploy.md` y `manuals/executive-guide.md` aún reflejan el corte `c6f2361` (sin PR #11/#12, Web `245158b`, Móvil `962179a`, IA ni URL Cloud). | Actualizar una vez cerrados los retests y congelado el Feature Freeze (3–4 Ene), agregando capturas vigentes. |
| **QA-R09** | **P1** | Ensayo general + cierre | `guion-defensa.md` está listo pero **sin tiempos reales medidos** ni medición del cambio inesperado `< 60 s`. | Coordinar y registrar tiempos del ensayo general (objetivo **4 Ene 2027**) y auditar el checklist 15/15 antes de la subida a EVEA (**6 Ene, 11:30**). |

---

## 3. Nota de Consistencia Documental

- Verificar que `team-docs-qa/docs/REQUERIMIENTOS_A_OTROS_EQUIPOS.md` incorpore las filas más recientes enviadas por Web (`245158b`), Móvil (`962179a`), Ops (`97b252b`) y BI (`3d74795`) para que la trazabilidad entre ramas y evidencias permanezca intacta.
- El archivo `team-docs-qa/reports/incidentes.md` debe diferenciar claramente: (a) incidentes cerrados con retest (`H-07`, `KPI-06`, y próximamente `H-02`/Grafana), (b) riesgos residuales aceptados (`H-08` BusyBox/`zod@3.24.2`) y (c) los 3 hallazgos nuevos reportados en `docs-global/team-core/AUDITORIA_BACKEND.md` (`BE-01`, `BE-02`, `BE-03`).
