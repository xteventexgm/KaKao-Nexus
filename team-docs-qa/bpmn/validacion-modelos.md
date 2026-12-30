# Validación documental de BPMN

## Inventario

| Proceso | AS-IS | TO-BE |
|---|---|---|
| P1 Bóveda / clima / despacho | P1-boveda-biometria-as-is.bpmn | P1-boveda-biometria-to-be.bpmn |
| P2 Abastecimiento y aprobación | P2-abastecimiento-aprobacion-as-is.bpmn | P2-abastecimiento-aprobacion-to-be.bpmn |

Cada modelo dispone de vista PNG derivada de su geometría. Los XML contienen BPMN 2.0, colaboración, participantes, carriles, elementos de flujo y BPMN DI. Se comprobó parseo XML y conectividad estática de los TO-BE (P1 29 nodos/25 flujos; P2 24 nodos/24 flujos). Se comprobó la importación y visualización de los cuatro modelos en Bizagi Modeler. La validación formal del modelo en Bizagi fue satisfactoria el 29/12/2026; la aprobación de los responsables y la comprobación funcional siguen pendientes.

## Comprobación de importación en Bizagi Modeler

Fecha: 2026-12-29. Versión observada: 4.3.0.008.

| Modelo | Importación y visualización | Validación formal | Evidencia |
|---|---|---|---|
| P1 AS-IS | Correcta en revisión visual | Sin errores, advertencias ni sugerencias (Validar todo) | Captura aportada por el responsable de documentación: tres carriles, decisión de merma y dos finales visibles. |
| P1 TO-BE | Correcta en revisión visual; ajustes menores de etiquetas | Sin errores, advertencias ni sugerencias (Validar todo) | Tres capturas: vista completa al 55 % y detalle al 100 % de los cuatro escenarios, con eventos y tareas importados. |
| P2 AS-IS | Correcta en revisión visual | Sin errores, advertencias ni sugerencias (Validar todo) | Captura completa al 100 %: tres carriles, aprobación/rechazo y recepción manual. |
| P2 TO-BE | Correcta en revisión visual; ajustes menores de etiquetas | Sin errores, advertencias ni sugerencias (Validar todo) | Tres capturas: panorama al 55 % y detalles al 86 %; cuatro carriles, umbral de compra, decisión con SoD y recepción total/parcial. |

Las capturas iniciales confirman la visualización de los archivos importados. La captura final, tras seleccionar Validar todo, muestra el mensaje de Bizagi «El modelo fue validado sin errores, advertencias o sugerencias». No constituye evidencia de ejecución de los procesos. Evidencia archivada: [Validación global de Bizagi 2026-12-29](../qa/evidence/Validacion_Bizagi_2026-12-29.png). En P1 TO-BE se observan etiquetas muy próximas a las tareas (¿Puede despacharse?, Bloqueo registrado y Lote disponible); conviene separarlas visualmente si se requiere mejorar la presentación. Los cuatro escenarios independientes conservan sus rutas de inicio y final. En P2 TO-BE, conviene separar las etiquetas No de las flechas verticales y acercar el texto del umbral de USD 2.000 a su compuerta; no se observan conexiones interrumpidas. El modelo nativo está guardado con los nombres definitivos; los cuatro diagramas superaron la validación global.

## Incidencia Bizagi al guardar (2026-12-29)

Bizagi Modeler 4.3.0.008 reportó: Solo un Evento de Inicio Simple es permitido por proceso. P1 TO-BE tenía dos inicios simples: Solicitud de despacho y Lote en cuarentena. Se corrigió el XML convirtiendo Solicitud de despacho en inicio por mensaje (solicitud recibida); se preservaron las cuatro rutas, actividades y flujos. El modelo nativo se guardó el 29/12/2026 y el panel de validación observado quedó vacío. Se verificó la integridad ZIP del archivo y de sus cuatro diagramas internos, así como el tipo Message del evento Solicitud de despacho. Los cuatro diagramas se renombraron y guardaron. La validación global de Bizagi finalizó sin errores, advertencias o sugerencias. Se verificó el PNG P1 TO-BE exportado desde Bizagi (5334 × 1650), con inicio por mensaje y los cuatro escenarios, y se archivó la captura de validación. El archivo nativo contiene metadatos locales de usuario/equipo; se conserva localmente y se excluye de Git. DOC-04 requiere los cuatro BPMN editables estándar y sus PNG, no el contenedor propietario BPM.

## P1 — notas de interpretación

Los cuatro escenarios pueden iniciarse de forma independiente: recepción de telemetría, evento biométrico, solicitud de despacho y liberación de un lote en cuarentena. El estado de lote/bodega enlaza estos escenarios mediante los datos del SIG, no mediante secuencias que obliguen a que todo ocurra en una sola instancia. Los mensajes de telemetría y biometría son eventos MQTT recibidos por ingesta. La regla R-CLIM-01 genera cuarentena, alerta, sugerencia SCM y auditoría. R-BIO-02 utiliza umbral configurable, por defecto tres fallos, o manipulación (TAMPER); el bloqueo en el Core es preventivo de despachos y no acredita accionamiento físico de la puerta. El flujo de liberación es objetivo: el servicio contempla cambio de estado, pero debe confirmarse la creación de solicitud y validación física.

## P2 — notas de interpretación

Una sugerencia IoT inicia una necesidad de compra, no crea necesariamente una OC automática. El Core calcula el total: estrictamente mayor a USD 2.000 inicia aprobación; igual o menor queda aprobada según el código actual. La decisión web/móvil puede aprobar/rechazar; firma física válida aprueba y respeta SoD. Si la validación falla, la OC permanece pendiente (salvo estado ya decidido). La recepción parcial permite otra recepción posterior. La foto con hash es parte del proceso objetivo; en la versión actual del Core el identificador de documento es opcional, por lo que se debe confirmar cómo se exige evidencia.

## Referencias de trazabilidad

- DOC-04 §3.1–3.3; DOC-02 y DOC-03.
- `team-core/backend/src/modules/iot-bridge/iot-bridge.service.ts`: handleQuarantine, handleBiometricAccess, handleBiometricSign.
- `team-core/backend/src/modules/erp/erp.service.ts`: createSale.
- `team-core/backend/src/modules/scm/scm.service.ts`: createPurchaseOrder, createReception.
- `team-core/backend/src/modules/approvals/approvals.service.ts`: applyDecision.
- `packages/contracts/openapi.json` (main d2111b42).

Los diagramas no acreditan funcionalidades ejecutadas. Deben cotejarse con equipos Core y Automatización antes de marcar entregable definitivo.
