# QA-04 — Concurrencia de inventario k6

Estado: script preparado contra DTO/controlador Core de main d2111b42; sintaxis revisable, ejecución pendiente de ambiente autorizado. No sustituye las pruebas de integración de 20 solicitudes que reportó Core.

## Precondiciones
El responsable del ambiente debe reservar un lote **disponible con exactamente 5 unidades** en una bodega desbloqueada, cliente demo válido de la sede, token vendedor/gerente demo y ausencia de ventas paralelas. No ejecutar sobre un lote real ni reutilizar el fixture sin restaurarlo.

Instalar k6 en el PC QA y configurar variables de proceso (no guardar credenciales en archivos versionados):
- QA_TEST_CONFIRM=FIXTURE_DEMO_AUTORIZADO
- QA_API_BASE: URL del ambiente demo incluyendo /api/v1
- QA_TOKEN: token vendedor/gerente demo
- QA_SITE_ID, QA_WAREHOUSE_ID, QA_BATCH_QR, QA_CUSTOMER_ID: identificadores confirmados del fixture
- QA_RUN_ID: identificador único por ejecución; no repetirlo

```powershell
# Desde team-docs-qa/qa/load-k6; solo cuando el ambiente esté autorizado
k6 run concurrencia-inventario.js
```

## Criterios
30 VU, una venta de 1 unidad por VU, 30 intentos, 5 HTTP 201, 25 HTTP 409, cero respuestas inesperadas y stock final 0; reportar p95 de la métrica específica sale_latency_ms (la métrica HTTP global también contiene preflight y consulta final). Confirmar al final que se generaron 5 ventas y movimientos de salida en kardex y que los conflictos son por stock insuficiente, no por otra razón. Adjuntar resumen k6 y consulta de inventario/kardex con fecha, commit, ambiente y run ID, sin secretos. La meta de latencia debe acordarse antes de fijar umbral de desempeño.


## Verificación local del entorno (29/12/2026)

Instalación oficial vía WinGet, GrafanaLabs.k6 2.4.0. Se verificó el ejecutable instalado en Program Files y se ejecutó k6 inspect (solo inicialización/validación de configuración, con identificadores ficticios y URL loopback no operativa). Resultado: 30 VU × 1 iteración, umbrales 30 intentos/5 HTTP 201/25 HTTP 409/0 inesperadas/stock final cero y p95 en resumen. No se ejecutó k6 run ni se enviaron transacciones. Si la terminal anterior a la instalación no reconoce k6, abrir PowerShell nuevo o usar el ejecutable instalado por ruta absoluta.


## Ejecucion QA-04 - 29/12/2026 21:19:53 UTC-05:00

Ejecutada en Core 34fbf16, entorno loopback aislado, k6 2.4.0. 30 intentos, 5 ventas, 25 conflictos por stock insuficiente, cero inesperadas, stock final cero; p95 225.26 ms. Cinco ventas, cinco movimientos de kardex y cinco facturas emitidas verificados. Resultado funcional PASS tras corregir una asercion demasiado restrictiva (CONFIRMADA frente a FACTURADA) y retest de solo lectura. Consultar [informe y tres evidencias](../../reports/informe-pruebas.md).

El script ahora exige tambien verificar la causa de los 25 conflictos. El lanzador local run-local.mjs se limita a loopback y exige ambiente autorizado, commit desplegado, contrasena demo en variable de proceso y fixture inicial sin ventas ni movimientos. Usa QA_K6_EXE si k6 no esta en PATH. Genera resumen y postcondiciones con run ID unico, sin guardar tokens. verify-existing-run.mjs permite comprobar un run previamente ejecutado sin nuevas ventas, con los mismos requisitos de ambiente y commit. No ejecutar otra vez run-local.mjs sobre esta base consumida; el stock del lote quedo en cero. No se ha probado la ejecucion completa del lanzador corregido sobre un segundo fixture; la correccion fue validada mediante consulta independiente.


## Regresion QA-04 - 2026-12-29 23:09:26 -05:00

Core 159c724 local 127.0.0.1:4001, k6 2.4.0, QR-DEMO-CONC-001 BOD-MCH-A inicialmente 5, sin movimientos ni ventas. 30 VUs, 30 intentos, 5 HTTP 201, 25 HTTP 409 por stock insuficiente, cero inesperadas, stock final 0, p95 de venta (incluye exitos y conflictos) 234.44 ms. Verificacion inmediata: cinco ventas FACTURADA, cinco facturas EMITIDA, cinco movimientos SALIDA_VENTA -1 (saldos 4..0), cinco items validos. PASS sin ajustar umbrales ni relanzar; posterior consulta solo lectura 10/10 PASS tras venta web de otro lote. No es prueba de capacidad de produccion ni de latencia bajo carga sostenida. El lanzador y verificador ahora seleccionan explicitamente loopback por SHA; verificador de run previo limita conteo de ventas al lote propio para permitir actividad posterior independiente. No repetir sin reservar/restaurar fixture autorizado; lote de concurrencia consumido en ambos entornos.

Evidencias: [resumen k6](../evidence/k6-concurrencia-d5f502e0-455b-4a3a-8e31-1b2b98d4e61b.json), [postcondiciones](../evidence/k6-postconditions-d5f502e0-455b-4a3a-8e31-1b2b98d4e61b.json), [retest de lectura](../evidence/k6-readonly-retest-d5f502e0-455b-4a3a-8e31-1b2b98d4e61b.json).


## Regresion integrada QA-04 - 2026-12-30 12:33:05 -05:00

QA-01 Web d2111b4 + Core c6f2361: Playwright 1/1 PASS (3727 ms, 0 retries), lote QR-MCH-WEB-001 stock 50->49, una venta HTTP 201, kardex -1, FACTURADA y factura EMITIDA, 7/7 postcondiciones. QA-04 k6 2.4.0 Core c6f2361: 30 VU/30 intentos, 5 HTTP 201, 25 HTTP 409 por stock insuficiente, cero inesperadas, stock 5->0, cinco ventas FACTURADA, cinco facturas EMITIDA y cinco salidas -1, p95 358.02 ms; retest de lectura 10/10 PASS tras QA-01. Lotes separados, no reset ni repeticion. La comprobacion de ventas en lanzador k6 se limita al lote de concurrencia para admitir otras ventas demo independientes; no se cambian umbrales. No es capacidad de produccion ni comparacion controlada de rendimiento. [Resumen](../evidence/k6-concurrencia-0fdb2b82-5acf-4170-a4d9-010dd0b56847.json), [postcondiciones](../evidence/k6-postconditions-0fdb2b82-5acf-4170-a4d9-010dd0b56847.json), [verificacion](../evidence/k6-readonly-retest-0fdb2b82-5acf-4170-a4d9-010dd0b56847.json). No repetir el escenario con este lote agotado.
