# Matriz de Dependencias Cruzadas, Ruta Crítica y Decisiones

> **Corte:** `2026-12-30` (`origin/main` `5e2556e`)  
> **Meta de congelamiento:** **Feature Freeze — Domingo 3 Ene 2027, 20:00**

---

## 1. Top 6 Bloqueantes de Ruta Crítica (Ordenados por Impacto en la Defensa)

| Prioridad | Bloqueante | Responsable Principal | Apoyo | Impacto si no se cierra |
|---:|---|---|---|---|
| **1 (P0)** | **Implementar `team-automation/ai-assistant-svc/` (`:8001` + `QA-08`)** | Auto 2 (IA) | Dev 1, Eq. 3 | No habrá demo real de IA con Tool-Calling RBAC, ni evidencia de los 6 riesgos obligatorios (`QA-08`). Hoy es **solo documentación (0 % código)**. |
| **2 (P0)** | **Ejecutar prueba física real `QA-03` con SecuGen `bio-01`** | Auto 1 (IoT/Bio) | Dev 1, Dev 2, Eq. 3 | Falta el diferenciador #1 del proyecto y la 3.ª prueba E2E obligatoria (firma de `APR-2027-0042` + 3 fallos `R-BIO-02` + reflejo Web/Móvil). |
| **3 (P0)** | **Ejecutar `bi-analytics/` en BD integrada + publicar Metabase (`:3001`)** | Auto 2 (BI) | Dev 1, Dev 2, Eq. 3 | Entregable #9 incompleto (se requieren 3 drill-downs vivos en Metabase + reconciliación SQL vs API + `ai-tools/forecast` conectado a `analytics.demand_forecast_14d`). |
| **4 (P0)** | **Orquestador integrado + despliegue Cloud HTTPS (`docker-compose.yml` raíz + `prod.yml`)** | Auto 2 (Ops) + Líder | Dev 1, Dev 2, Auto 1 | Entregables #2, #3 y #7 exigen sistema accesible por HTTPS y APK móvil apuntando a URL estable sin depender del Wi-Fi del aula. |
| **5 (P0/P1)** | **Cerrar retests QA sobre código ya mergeado en `main` (`5e2556e`)** | Eq. 3 (QA) | Dev 2, Auto 2, Auto 1 | `H-02` Web (`245158b`), Grafana `v4` (`97b252b`), APK Móvil (`962179a`), Trivy Web/IoT y `QA-10` con 3 esquemas siguen abiertos en informes aunque parte ya tiene código nuevo. |
| **6 (P1)** | **Ensayo general cronometrado (20 min) + cambio inesperado `< 60 s`** | Líder + Todos | Eq. 3 | Sin ensayo cronometrado y medición real del cambio `R-CLIM-01` (`22 → 19 °C`), alto riesgo de exceder el tiempo o fallar en vivo. |

---

## 2. Matriz de Dependencias Equipo → Equipo

| Origen (Quien entrega) | Destino (Quien necesita) | Qué necesita exactamente | Estado |
|---|---|---|---|
| **Dev 1 (Backend)** | Auto 2 (IA) | Fix `getAiKpis` (excluir `COMPENSADA`) y `getAiForecast` (leer `analytics.demand_forecast_14d`) | ⏳ Pendiente |
| **Dev 1 (Backend)** | Dev 2 (Web/Móvil) + Auto 1 | Fix `handleOperationalAlert` (emitir WS `alert.triggered` + dedup Redis `message_id`) | ⏳ Pendiente |
| **Dev 1 (Backend)** | Eq. 3 (QA) + Líder | Confirmar `REQUIRE_RECEPTION_DOCUMENT` (`H-05`) en `.env` demo y refrescar `EXPLAIN ANALYZE` si aplica | ⏳ Pendiente |
| **Dev 2 (Web)** | Eq. 3 (QA) | Exponer build de `245158b` para retest visual `H-02`, `H-06`, alertas y Trivy `team-core/web/Dockerfile` | ⏳ Pendiente |
| **Dev 2 (Móvil)** | Eq. 3 (QA) | Facilitar APK `preview` conectado al stack integrado para validar `REQ-QA-07` en celular real | ⏳ Pendiente |
| **Auto 1 (IoT/Bio)** | Dev 1, Dev 2, Eq. 3 | Ventana coordinada para **`QA-03`** físico con `bio-01` (`APR-2027-0042` + 3 fallos `R-BIO-02`) | ⏳ Pendiente |
| **Auto 1 (IoT)** | Auto 2 (BI) + Web/Móvil | Poblar `iot.telemetry_climate` e `iot.telemetry_door_stock` en BD integrada (`fact_iot_hourly` + curva QR) | ⏳ Pendiente |
| **Auto 1 (IoT)** | Auto 2 (Ops) | Confirmar certificados TLS MQTTS (`8883`) para `docker-compose.prod.yml` | ⏳ Pendiente |
| **Auto 2 (BI)** | Dev 2 (Web) + Eq. 3 | Publicar dashboards Metabase (`:3001`), entregar `NEXT_PUBLIC_METABASE_EMBED_URL` y prueba `kakao_bi_ro` | ⏳ Pendiente |
| **Auto 2 (IA)** | Dev 1, Dev 2, Eq. 3 | Entregar `ai-assistant-svc` (`:8001/chat`), OTLP, logs de tokens/costos y habilitar **`QA-08`** | 🔴 Bloqueante |
| **Auto 2 (Ops)** | Todos | `docker-compose.prod.yml` + proxy HTTPS + URL pública definitiva + `backup.sh`/`restore-test.sh` sobre 3 esquemas | ⏳ Pendiente |
| **Líder** | Todos | Firmar decisiones pendientes (§3), actualizar `.github/CODEOWNERS` y definir rama `origin/develop` | ⏳ Pendiente |

---

## 3. Decisiones Ejecutivas Pendientes del Líder (Antes del 2 Ene 2027)

| # | Decisión | Opciones | Recomendación de Auditoría |
|---:|---|---|---|
| 1 | **Política `H-05` (`REQUIRE_RECEPTION_DOCUMENT`)** | `false` vs `true` en entorno demo/producción | Activar **`true`** en la demo/prod final (Web y Móvil ya suben evidencia SHA-256), dejando `false` solo en unit tests si se requiere. |
| 2 | **Catálogo definitivo de KPIs (`catalogo-kpi.md`)** | Aprobar fórmulas/ventanas actuales vs ajustar | Aprobar **ventana acumulada** para demo (documentando explícitamente la decisión) y alinear `KPI-03`/`KPI-08` entre Core y `analytics.v_kpis_by_site`. |
| 3 | **Rama `origin/develop` (`83f2b6f`, 67 commits atrás)** | Sincronizar con `main` vs retirarla | Hacer **fast-forward de `develop` → `main` o eliminarla** y documentar flujo PR → `main` en `README.md`. |
| 4 | **Excepción `zod@3.24.2` (`H-08` en 3 paquetes Core)** | Migrar a `zod@4` ahora vs documentar excepción | **Documentar excepción justificada** hasta después del 6 Ene (evitar breaking changes en `@kakao-nexus/contracts` a 4 días del Feature Freeze). |
| 5 | **Notificaciones Push en Móvil con app cerrada** | Configurar FCM (`google-services.json`) vs solo WS foreground | Mantener **Socket.IO + Haptics** como alcance verificado si no hay proyecto Firebase listo; documentar FCM como mejora futura (endpoint backend ya existe). |
| 6 | **Hosting / URL HTTPS de defensa** | VPS/Cloud VM vs Cloudflare Tunnel/Railway | Elegir y congelar **un único entorno HTTPS oficial** a más tardar el **2 Ene** para compilar Web (`NEXT_PUBLIC_*`) y APK final. |

---

## 4. Plan de Ejecución Sugerido (31 Dic 2026 – 6 Ene 2027)

| Día | Prioridades Clave |
|---|---|
| **Jue 31 Dic** | Auto 2 inicia implementación de `ai-assistant-svc/` (`:8001`, con provider `mock` + proveedor real). Dev 1 aplica los 3 fixes de `iot-bridge.service.ts`. Eq. 3 ejecuta retests ya listos (`H-02` Web, Grafana `v4`). |
| **Vie 1 Ene** | Auto 2 cierra `ai-assistant-svc/` + corre ETL/ML en vivo + publica Metabase (`:3001`). Auto 1 + Dev 1 + Dev 2 + Eq. 3 ejecutan **`QA-03` físico (`bio-01`)** y **`R-OPS-04`**. Dev 2 integra `NEXT_PUBLIC_METABASE_EMBED_URL`. |
| **Sáb 2 Ene** | Eq. 3 ejecuta **`QA-08`** (IA + prompt injection + degradación), **`REQ-QA-11`** (BI/Metabase), **`REQ-QA-07`** (APK físico) y Trivy Web/IoT. Líder cierra decisiones §3 y `CODEOWNERS`. Auto 2 levanta `docker-compose.prod.yml` + HTTPS. |
| **Dom 3 Ene** | **20:00 — FEATURE FREEZE.** `QA-10` backup/restore sobre los 3 esquemas poblados. Build final APK + Web apuntando a URL HTTPS. Ampliar CI si aún queda margen. Tag `v1.0.0-rc1`. |
| **Lun 4 Ene** | Solo bugfixes críticos. Actualización final de manuales, C4, despliegue, `control-rubrica.md` e `informe-pruebas.md`. **Ensayo general cronometrado (20 min) + cambio inesperado `< 60 s`.** |
| **Mar 5 – Mié 6 Ene** | Congelar credenciales demo, verificar uptime Cloud, tag **`v1.0.0`** y **subir paquete final a EVEA antes de las 11:30** (cierre: 13:30). |
