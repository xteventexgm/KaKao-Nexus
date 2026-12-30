# Playwright E2E — tres flujos obligatorios

Preparado para baseline d2111b42; sintaxis comprobable con Node, sin ejecución integrada. Instalar en esta subcarpeta cuando haya acceso a npm; conservar package-lock generado tras revisión. No instalar en carpetas de compañeros.

```powershell
npm install
npx playwright install chromium
npm run list
```

Antes de ejecutar, acordar entorno y fixtures separados, sin producción ni datos personales. Definir variables en sesión privada (no subirlas); usar QA_DEMO_CONFIRMED=YES exclusivamente con autorización.

| Variables | Valor esperado |
|---|---|
| QA_WEB_URL, QA_API_URL | URLs QA confiables, API termina /api/v1 |
| QA_SELLER_EMAIL, QA_SELLER_PASSWORD | Usuario demo VENDEDOR_CRM o GERENTE_SEDE, ámbito sede |
| QA_MANAGER_EMAIL, QA_MANAGER_PASSWORD | Gerente demo registrado para firma; distinto del creador |
| QA_SALE_QR, QA_SALE_WAREHOUSE, QA_SALE_SITE, QA_SALE_CUSTOMER | Lote demo disponible, stock >=1; bodega, sede, cliente |
| QA_CLIMATE_QR, QA_CLIMATE_WAREHOUSE, QA_CLIMATE_SITE, QA_CLIMATE_CUSTOMER | Lote diferente, disponible, stock >=1; sensor asociado |
| QA_BIO_APPROVAL_CODE | Solicitud crítica demo pendiente >2000; creador distinto |

```powershell
# Solo después de confirmar fixtures y coordinar Auto 1
npm test -- --grep QA-01
npm test -- --grep QA-02
npm test -- --grep QA-03
```

QA-01 emite venta en UI y revisa 201, saldo y movimiento. QA-02 espera acción de Auto 1 (publicar excursión real MQTT) y comprueba estado UI/API, intento de venta 409 y stock igual. QA-03 espera firma física de Auto 1, verifica caso específico pendiente→aprobada, método y decider, UI. No simula huella ni emite evento interno artificial. Completar alerta/sugerencia SCM, evento MQTT y audit log mediante evidencia coordinada (no quedan automatizados en esta primera suite); inspeccionar trace_id, hora y origen físico. Las pruebas son de integración híbrida: disparadores externos manuales, aserciones automatizadas.

No ejecutar en paralelo; no repetir automáticamente mutaciones. Cada ejecución usa fixtures nuevos o restaurados por dueño. El reporte JSON local puede contener información sensible en fallos; revisar/redactar antes de subir a evidence. Trazas, capturas y videos automáticos deshabilitados para evitar credenciales; capturar únicamente pantallas autorizadas tras login. Verificar selectores y contratos contra versión de integración; no adjudicar PASS a prueba no ejecutada.


## Instalación local verificada — 29/12/2026

Kevin instaló las dependencias y Chromium; npm reportó 3 paquetes añadidos y 0 vulnerabilidades en esa instalación. QA verificó package-lock y reejecutó el listado de 3 casos. Versión fijada por lockfile: Playwright 1.66.1. Chromium 161.0.8219.4 abrió correctamente y verificó un elemento H1 local (sin acceso al sistema). En terminal normal una comprobación rápida se puede repetir con npm run smoke. Para reinstalación reproducible usar npm ci y npx playwright install chromium. No confundir el smoke local ni el listado con PASS de los casos QA-01 a QA-03.

La sesión restringida tiene una caché de navegador distinta; si falla por ruta, ejecutar smoke en PowerShell normal donde ya se instaló Chromium, sin cambiar ruta global ni reinstalar innecesariamente.


## Smoke de interfaz - 29/12/2026

Copia web d2111b4 fuera del repositorio: entorno QA web d2111b4/team-core/web. Instalacion npm ci con lockfile; .env.local copia de .env.example (no versionada); arrancar npm run dev -- --hostname 127.0.0.1 y navegar http://localhost:3000 (origen CORS permitido). Backend Core 34fbf16 local en :4000, sin reiniciar contenedores.

El script smoke-web-qa.mjs prueba login real, dashboard y visualizacion de KPI-05/09/10 sin datos (solo lectura de negocio). Requiere QA_TEST_CONFIRM=FIXTURE_DEMO_AUTORIZADO y QA_DEMO_PASSWORD en variables de proceso, opcional QA_EVIDENCE_PREFIX unico; el navegador instalado puede requerir PLAYWRIGHT_BROWSERS_PATH de la sesion normal. Evidencia: 4 smoke PASS y 3 indicadores FAIL de H-02. No ejecuta los tres casos E2E obligatorios. Captura solo grid KPI, no credenciales/tokens. No ejecutar QA-01 contra QR-DEMO-CONC-001 agotado por k6.


## QA-01 ejecutado - 29/12/2026 21:44:08

1/1 PASS, Chromium headless (QA_HEADLESS=YES), sin reintentos, duracion 4954 ms. Fixture nuevo generado por prepare-sale-fixture.mjs (solo loopback, exige confirmacion demo; muta unicamente el entorno demo; no ejecutar en produccion). Crea lote unico, OC de USD 2 y recepcion simulada sin foto con 2 unidades; verificar politica H-05 antes de extrapolar. La prueba QA-01 existente hizo venta de una unidad por interfaz (HTTP 201), verifico stock y kardex, confirmacion visible; consulta posterior confirmo factura. Ver [reporte](../evidence/QA-01-web-sale-2026-12-29.json) y [fixture](../evidence/web-sale-fixture-13f6f19d-2540-411e-a2e5-558fbbb8618f.json). No repetir en fixture ya utilizado sin reservar uno nuevo; QA-02/03 no ejecutados.


## Regresion QA-01 - 2026-12-29 23:09:26 -05:00

Web snapshot d2111b4 (servidor local 127.0.0.1:3003, NEXT_PUBLIC_API_URL=127.0.0.1:4001/api/v1 configurado en proceso, no cambio versionado del frontend), Core 159c724. Fixture QR-MCH-WEB-001 BOD-MCH-B, usuario gerente MCH, cliente demo CLI-B2B-001. Playwright Chromium 1/1 PASS, 6159 ms, 0 retries, respuesta de venta HTTP 201 y origen API esperado, confirmacion UI, stock 50->49 y kardex -1, consulta posterior 7/7 PASS incluida factura EMITIDA (venta FACTURADA). Lote de concurrencia permanece 0. [Evidencia sanitizada](../evidence/QA-01-web-sale-159c724.json). No ejecutar QA-01 de nuevo con expectativa inicial 50 sin fixture autorizado. QA-02/03 no ejecutados, siguen pendientes disparadores externos fisicos.


## Regresion QA-01 integrada - 2026-12-30 12:33:05 -05:00

Playwright 1/1 PASS (3727 ms, sin reintentos), Web d2111b4 y Core c6f2361; stock QR-MCH-WEB-001 50->49, una venta facturada, factura emitida, kardex -1 y 7/7 postcondiciones verificadas en consulta posterior. [Evidencia minimizada](../evidence/QA-01-web-sale-c6f2361.json). Un primer intento de leer el reporte JSON uso una ruta de suite incorrecta; se corrigio en la consulta de solo lectura, no hubo segunda venta. Fixture consumido en una unidad; no repetir con expectativa inicial 50. QA-02 visual y funcional local documentado en ../retest-iot-c6f2361.md; QA-03 pendiente de lector real.


## Preparacion de la suite para el cierre conjunto (sin ejecucion funcional nueva) - 2026-12-30 16:17:32 -0500

Candidato de referencia c6f2361 y Web d2111b4. QA-01 conserva el caso ya verificado. QA-02 local previo fue secuencial, no una ejecucion completa del test Playwright; QA-03 fisico no ejecutado. Se ajustaron exclusivamente aserciones QA:

- QA-02 admite un perfil demo separado mediante QA_CLIMATE_SELLER_EMAIL / QA_CLIMATE_SELLER_PASSWORD (ambas presentes si se usa), o el perfil QA_SELLER existente. Si la sede del lote no dispone de vendedor/gerente de sede y el lider autoriza gerente general sin sede fija, habilitar ademas QA_CLIMATE_GLOBAL_MANAGER=YES para ese caso. El test exige que la bodega pertenezca a la sede del fixture. No usar esta excepcion para QA-01 ni con credenciales reales. Se comprueba conflicto 409 especificamente por CUARENTENA_CALIDAD, aviso visible, estado y stock intactos, y sin movimientos nuevos. Captura MQTT, alerta persistente y sugerencia SCM siguen como evidencia coordinada.
- QA-03 confirma que la solicitud se refiere a una OC >2000, estado PENDIENTE_APROBACION antes de la firma, sede y SoD; tras firma fisica espera aprobacion BIOMETRIC_PHYSICAL, identidad del aprobador y OC APROBADA a traves de GET /scm/purchase-orders. No invoca el endpoint de decision ni publica un evento biometrico falso. Fuente fisica y auditoria deben ser entregadas por Auto 1 con evidencia autorizada.
- No ejecutar sin lote nuevo disponible para QA-02 y OC critica nueva pendiente para QA-03. El lote anterior GYE sigue en cuarentena. Coordinar el disparo externo cuando consola muestra LISTO; si falla la precondicion no forzar evento. Verificar resultado y redactar el reporte antes de publicarlo.

Verificacion offline: node --check de tests/flows.spec.mjs OK; npm run list descubre 3 pruebas QA-01/02/03, sin ejecutar ninguna. El ajuste esta contrastado contra el codigo de referencia; su comportamiento en un stack nuevo requiere retest coordinado. No se modifica Core, Web, IoT ni configuracion operativa.
