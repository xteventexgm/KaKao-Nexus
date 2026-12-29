# Validación documental de BPMN

## Inventario

| Proceso | AS-IS | TO-BE |
|---|---|---|
| P1 Bóveda / clima / despacho | P1-boveda-biometria-as-is.bpmn | P1-boveda-biometria-to-be.bpmn |
| P2 Abastecimiento y aprobación | P2-abastecimiento-aprobacion-as-is.bpmn | P2-abastecimiento-aprobacion-to-be.bpmn |

Cada modelo dispone de vista PNG derivada de su geometría. Los XML contienen BPMN 2.0, colaboración, participantes, carriles, elementos de flujo y BPMN DI. Se comprobó parseo XML y conectividad estática de los TO-BE (P1 29 nodos/25 flujos; P2 24 nodos/24 flujos). Pendiente abrir y revisar los cuatro en un modelador BPMN para certificar compatibilidad y aprobación de los responsables.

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
