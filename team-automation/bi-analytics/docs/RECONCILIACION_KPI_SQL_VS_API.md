# Reconciliación KPI: SQL (`analytics.v_kpis_by_site`) vs API Core (`GET /api/v1/dashboard/kpis`)

> **ID de requisito:** `REQ-QA-03` / `BI-03`  
> **Fecha de ejecución en vivo:** 30 de diciembre de 2026  
> **Fuentes comparadas:**  
> - **SQL (BI / Auto 2):** `analytics.v_kpis_by_site` en `kakao-postgres` (PostgreSQL 18 + TimescaleDB, tras ETL con `iot_tables_seen = true`)  
> - **API (Core / Equipo 1):** `GET /api/v1/dashboard/kpis?site_id=<SEDE>` en `http://localhost:4000` (usuario `gerencia@aureakakao.ec`, rol `GERENTE_GENERAL`)  
> **Ámbito:** 3 sedes (`SEDE-MCH`, `SEDE-GYE`, `SEDE-UIO`) × 10 KPIs = **30 comparaciones**.

---

## 1. Resumen Ejecutivo

| Métrica | Resultado | Detalle |
|---|---|---|
| **Coincidencia de valor (cuando `has_data = true`)** | **7 / 7 (100 %)** | Todos los KPIs con datos activos coinciden al decimal entre SQL y API |
| **Coincidencia de `has_data` y `denominator`** | **30 / 30 (100 %)** | Exactamente los mismos KPIs y denominadores en las 3 sedes |
| **Coincidencia de semáforo (`status`) con datos** | **7 / 7 (100 %)** | `VERDE`/`ROJO` coinciden en todos los KPIs activos |
| **Diferencia controlada sin datos (`has_data = false`)** | **23 / 30** | SQL devuelve `NULL` + `SIN_DATOS`; API devuelve `0` + `AMBAR` + `hasData: false` + `note` *(por tipado TS de `KpiCard`)* |

---

## 2. Matriz Completa por Sede (30/30)

### 2.1 `SEDE-MCH` (Machala — Matriz)

| KPI | SQL `value` | SQL `status` | SQL `has_data` (`den`) | API `value` | API `status` | API `hasData` (`den`) | Coincide valor |
|---|---|---|---|---|---|---|---|
| `KPI-01` | `NULL` | `SIN_DATOS` | `false` (`0`) | `0` | `AMBAR` | `false` (`0`) | ✅ *(ambos sin datos)* |
| `KPI-02` | `NULL` | `SIN_DATOS` | `false` (`0`) | `0` | `AMBAR` | `false` (`0`) | ✅ *(ambos sin datos)* |
| `KPI-03` | **`100.00`** | `VERDE` | `true` (`80.000`) | **`100`** | `VERDE` | `true` (`80`) | ✅ Exacto |
| `KPI-04` | **`31.25`** | `ROJO` | `true` (`80.000`) | **`31.25`** | `ROJO` | `true` (`80`) | ✅ Exacto |
| `KPI-05` | `NULL` | `SIN_DATOS` | `false` (`0`) | `0` | `AMBAR` | `false` (`0`) | ✅ *(ambos sin datos)* |
| `KPI-06` | `NULL` | `SIN_DATOS` | `false` (`0`) | `0` | `AMBAR` | `false` (`0`) | ✅ *(ambos sin datos)* |
| `KPI-07` | `NULL` | `SIN_DATOS` | `false` (`0`) | `0` | `AMBAR` | `false` (`0`) | ✅ *(ambos sin datos)* |
| `KPI-08` | **`0.00`** | `ROJO` | `true` (`336.00`) | **`0`** | `ROJO` | `true` (`336`) | ✅ Exacto |
| `KPI-09` | **`100.00`** | `VERDE` | `true` (`2`) | **`100`** | `VERDE` | `true` (`2`) | ✅ Exacto |
| `KPI-10` | `NULL` | `SIN_DATOS` | `false` (`0`) | `0` | `AMBAR` | `false` (`0`) | ✅ *(ambos sin datos)* |

### 2.2 `SEDE-GYE` (Guayaquil — Planta y Hub Portuario)

| KPI | SQL `value` | SQL `status` | SQL `has_data` (`den`) | API `value` | API `status` | API `hasData` (`den`) | Coincide valor |
|---|---|---|---|---|---|---|---|
| `KPI-01` | `NULL` | `SIN_DATOS` | `false` (`0`) | `0` | `AMBAR` | `false` (`0`) | ✅ *(ambos sin datos)* |
| `KPI-02` | `NULL` | `SIN_DATOS` | `false` (`0`) | `0` | `AMBAR` | `false` (`0`) | ✅ *(ambos sin datos)* |
| `KPI-03` | **`100.00`** | `VERDE` | `true` (`120.000`) | **`100`** | `VERDE` | `true` (`120`) | ✅ Exacto |
| `KPI-04` | **`0.00`** | `VERDE` | `true` (`120.000`) | **`0`** | `VERDE` | `true` (`120`) | ✅ Exacto |
| `KPI-05` | `NULL` | `SIN_DATOS` | `false` (`0`) | `0` | `AMBAR` | `false` (`0`) | ✅ *(ambos sin datos)* |
| `KPI-06` | `NULL` | `SIN_DATOS` | `false` (`0`) | `0` | `AMBAR` | `false` (`0`) | ✅ *(ambos sin datos)* |
| `KPI-07` | `NULL` | `SIN_DATOS` | `false` (`0`) | `0` | `AMBAR` | `false` (`0`) | ✅ *(ambos sin datos)* |
| `KPI-08` | **`0.00`** | `ROJO` | `true` (`1020.00`) | **`0`** | `ROJO` | `true` (`1020`) | ✅ Exacto |
| `KPI-09` | `NULL` | `SIN_DATOS` | `false` (`0`) | `0` | `AMBAR` | `false` (`0`) | ✅ *(ambos sin datos)* |
| `KPI-10` | `NULL` | `SIN_DATOS` | `false` (`0`) | `0` | `AMBAR` | `false` (`0`) | ✅ *(ambos sin datos)* |

### 2.3 `SEDE-UIO` (Quito — Distribución Sierra)

Los 10 KPIs (`KPI-01`..`KPI-10`) coinciden en `has_data = false` y `denominator = 0` (`SQL = NULL / SIN_DATOS`, `API = 0 / AMBAR`).

---

## 3. Diferencias de Grano, Ventana, Umbral y Fuente Documentadas

Aunque hoy los **7 KPIs activos coinciden al 100 %**, la inspección cruzada entre `sql/03_kpi_and_drilldown_views.sql` y `team-core/backend/src/modules/iot-bridge/dashboard.service.ts` detectó **6 divergencias latentes** cuando se carguen datos transaccionales completos:

| KPI | Diferencia detectada | SQL (`analytics.v_kpis_by_site`) | API (`dashboard.service.ts`) | Acción recomendada |
|---|---|---|---|---|
| **Todos (`has_data=false`)** | Representación de ausencia | `value = NULL`, `kpi_status = 'SIN_DATOS'` | `value = 0`, `status = 'AMBAR'`, `hasData = false` | Alinear en contrato si Web/Móvil prefieren `SIN_DATOS` o mantienen `AMBAR` + `hasData=false` |
| **`KPI-02`** | Umbral inferior `AMBAR` | `>= 28 %` (`< 28` = `ROJO`) | `>= 30 %` (`< 30` = `ROJO`) | Unificar umbral en `catalogo-kpi.md` |
| **`KPI-05`** | **Grano de OTIF** | **Por Orden de Compra** (`fact_procurement_otif`, `reception_count > 0`) | **Por recepción** (`receptionsAll.length`) | Crítico: con recepciones parciales, divergen. `catalogo-kpi.md` recomienda grano OC |
| **`KPI-06`** | Umbral superior `AMBAR` | `<= 12 h` (`> 12 h` = `ROJO`) | `<= 8 h` (`> 8 h` = `ROJO`) | Unificar umbral en `catalogo-kpi.md` |
| **`KPI-09`** | Fuente y rango térmico | `analytics.fact_iot_hourly` (umbrales de bodega en ETL) | Query directa a `iot.telemetry_climate` con rango fijo `16–22 °C` y `50–65 %` | Verificar si todas las bóvedas comparten el mismo rango |
| **`KPI-10`** | Tabla fuente biométrica | `analytics.fact_biometric_events` (desde `iot.biometric_events`) | `public.biometricAccessLog` | Sincronizar tras la prueba física `QA-03` (`bio-01`) |
| **Ventana temporal** | Alcance de fecha | Acumulado histórico en estrella `analytics.*` | Acumulado histórico (caché Redis `15 s`) | Sin divergencia de ventana hoy; confirmar si demo usará ventana móvil (`30 d`) o acumulada |
