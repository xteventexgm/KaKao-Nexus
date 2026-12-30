# Estado de integración y dependencias — 29/12/2026

## Acuerdo operativo

El líder confirmó que cada integrante trabaja en su propia rama, mantiene su carpeta y el líder revisa antes de integrar a main. La rama Docs/QA `docs/qa-kevin` quedó publicada y su baseline es main `d2111b42`. No realizar merge directo a main.

## Estado comunicado por el líder (reportado, no verificado por QA)

- Backend, web y móvil: login, recepción de temperaturas y estados, ventas y confirmaciones en desarrollo avanzado; registro de usuario pendiente. Se informó funcionamiento práctico de varias acciones por web, móvil y lector conectado a PC, sin prueba QA independiente.
- Backend pendiente de correcciones y contenedorización. URL del entorno todavía sin confirmar; se prevé usar IP LAN/VPN. La rama remota observada es `feat/core-complete`; el líder mencionó una rama de backend completo.
- Pruebas integradas previstas por Radmin VPN después de correcciones y automatizaciones. Debe confirmarse alcance, servidor, versión/commit, conexión del APK, usuarios demo y fixture de stock.
- IoT e IA: integración pendiente de la automatización y de los contratos reales entrada/salida. BI: pendiente de componentes y resultados desde BD.
- Documentación distribuida en carpetas docs; recopilar evidencias existentes y asociarlas a su commit/entorno.

## Qué no bloquea el trabajo de Docs/QA

BPMN AS-IS/TO-BE, arquitectura de diseño y C4 del Core, diccionario/DER de esquema public, ADR, matriz de trazabilidad, informes preliminares, diseño de scripts QA y manuales con secciones pendientes.

## Qué bloquea aceptar resultados

| Bloqueo | Responsable | Entregable a liberar |
|---|---|---|
| Correcciones backend y Compose | Dev 1 / DevOps | E2E, k6, manual instalación |
| URL web/API y acceso VPN probado | Dev 1/2, líder | E2E, APK, pruebas negativas |
| Contratos IoT y evidencia de lector físico | Auto 1 | Informe IoT, BPMN TO-BE final, MQTT, firma |
| ETL, Metabase y métrica predictiva | Auto 2 | Catálogo KPI final, manual ejecutivo |
| Tool-Calling IA y respuesta/fuentes | Auto 2 | Gobernanza IA, negativa y degradación |
| Despliegue HTTPS y restore | Auto 2 | Diagrama final, manual y entrega oficial |

## Hallazgos de revisión estática (comprobar con Core)

No son incidentes ejecutados ni resultados FAIL. Se registran como preguntas técnicas para planificar pruebas:

1. `ErpService.getBatchByQr` consulta por QR sin recibir actor en esta versión, y `getKardex` no recibe rol/sede. Confirmar que la política de aislamiento de sede también aplica a esas rutas si corresponde; probar acceso de una sede a un lote de otra con datos demo.
2. `ScmService.createReception` acepta `documentId` opcional. La guía pide evidencia de recepción: confirmar si la UI la exige o si el backend debe convertirla en requisito según política acordada.
3. Existe transición de liberación aprobada de cuarentena en `ApprovalsService`, pero no se identificó un endpoint explícito de creación de solicitud de liberación en OpenAPI baseline. Solicitar el flujo final y sus precondiciones.
4. `handleQuarantine` crea alerta/reposición y actualiza los lotes; la deduplicación de telemetría debe comprobarse en la ingesta, sin asumir que el handler Core evita alertas duplicadas.

Registrar como incidente técnico únicamente si se reproduce en un ambiente autorizado; conservar evidencia sin datos sensibles.


## Actualización posterior (29/12/2026)

Se obtuvo la rama `feat/core-frontend-proposals` commit `34fbf16`. Se preparó fuera del repositorio una copia aislada del backend y contratos, con Compose local restringido a loopback y credenciales aleatorias. Se verificó Node 24.15.0; WSL y Docker no están instalados. Pendiente instalación con reinicio si corresponde, validación de Compose y arranque. No se han ejecutado pruebas de integración ni de carga. Ver [seguimiento de correcciones](../reports/revision-backend-2026-12-29.md).

WSL 3.0.5 y VirtualMachinePlatform instalados según salida de PowerShell del responsable; reinicio pendiente. Instalación de Docker Desktop detenida en la solicitud de aceptación de condiciones del origen msstore. Todavía no hay motor Docker verificado.


Actualización 2026-12-29 20:49:36 -05:00: usuario reinició Windows; WSL 3.0.5 confirmado y Docker Desktop 4.103.0 instalado según Winget. CLI Docker 29.10.2 y Compose 5.8.1 comprobados; acceso al motor denegado desde la sesión del asistente, pendiente verificar en PowerShell normal tras la bienvenida. Requerimientos emitidos en [documento de equipos](../docs/REQUERIMIENTOS_A_OTROS_EQUIPOS.md).

Actualización 2026-12-29 20:55:21 -05:00: el responsable mostró salida de Docker Desktop 4.103.0 con cliente y servidor Engine 29.10.2 (linux/amd64), Compose 5.8.1 y docker ps sin contenedores. Verificación estática local de Compose QA con config --quiet: exit 0. La sesión del asistente sigue sin acceso al daemon por permisos; arranque y health checks deberán ejecutarse desde PowerShell del responsable. Rama docs/qa-kevin sincronizada en 7f18a7b tras push; Core remoto aún 34fbf16 y main d2111b4 al consultar. No se han ejecutado pruebas funcionales.

Actualización 29/12/2026 21:05:55 UTC-05:00: cuatro contenedores healthy y smoke API local independiente 15/15 PASS; evidencias en qa/evidence. Puerto PostgreSQL externo 15432. Backend Core 34fbf16, no integrado con hardware/BI/IA/Web. Se mantienen pendientes pruebas de mutación, k6 aislado y E2E.


Actualizacion posterior: 29/12/2026 21:14:13 UTC-05:00: pruebas negativas 4/4 PASS, audit ACCESS_DENIED 8/8 presentes; cinco sin trace ID unico. H-07 abierto; H-04 retest positivo para QR/kardex y auditoria en backend 34fbf16. Quedan pendientes pruebas integradas; no se han ejecutado pruebas de carga.


Actualizacion 29/12/2026 21:20:55 UTC-05:00: QA-04 concurrencia k6 PASS funcional en backend local 34fbf16, 5/30 ventas aceptadas, 25/30 rechazadas correctamente, stock final cero, cinco movimientos y facturas, p95 225.26 ms. El fixture de concurrencia queda consumido; reservar uno nuevo para regresion. Continuan pendientes web/movil, MQTT, BI/IA y demas pruebas integradas.


Actualizacion 29/12/2026 21:31:32 UTC-05:00: frontend exportado de d2111b4 a copia local separada, npm ci completado (553 paquetes), Next.js 16.5.3 activo en localhost:3000 con API local :4000. Smoke navegador 4/4 PASS; H-02 UI 3/3 FAIL (no distingue sin datos). QA-01 necesita fixture nuevo, QA-02/03 hardware/automatizacion pendientes. No se ha fusionado otra rama ni probado despliegue integrado.


Actualizacion 29/12/2026 21:44:08 UTC-05:00: QA-01 E2E PASS en entorno local, venta real demo con lote separado, stock 2 -> 1, kardex y factura emitida. H-05: recepcion simulada sin foto aceptada en configuracion local; decision de politica pendiente. Restan QA-02 y QA-03, escaneo, restore e integracion.


Actualizacion 29/12/2026 21:59:46 UTC-05:00: Core informo trabajo en H-07/CORS, fixtures, deduplicacion, Compose Ops y OTel; sin SHA nuevo ni retest. QA-12: npm audit de backend/web/movil/Playwright completado, H-08 abierto por alertas en componentes de Core; Gitleaks y Trivy pendientes. No modificar dependencias en ramas ajenas.


Actualizacion 29/12/2026 22:05:58 UTC-05:00: QA-10 PASS local Core 34fbf16, backup completo y restore en BD temporal, 32 tablas/129 filas, 5/5 comparaciones, limpieza confirmada. Advertencia de restricciones circulares TimescaleDB sin fallo de restore. Pendiente prueba Ops integrada con datos IoT/BI y otros servicios.
