# Manual ejecutivo para gerencia

**Versión 0.1 — lectura y navegación; capturas reales pendientes de la versión integrada.**

KAKAO NEXUS permite gestionar ventas, inventario, compras, clientes y condiciones de almacenamiento de Aurea Kakao S.A. desde una plataforma común para Machala, Guayaquil y Quito. El gerente accede solo al ámbito que su cuenta permite. Iniciar sesión con cuenta proporcionada, no compartir contraseña; cerrar sesión al terminar.

## Centro gerencial
En /dashboard elegir sede o Global si el rol lo permite, revisar fecha de generación y estado de conexión, actualizar y comparar con meta. Explorar un gráfico por categoría, lote, proveedor o sede; Metabase aportará tres drill-downs según versión final. Verde significa meta alcanzada según el indicador, ámbar atención y rojo desviación; no equivale a diagnóstico.

| Indicador | Meta | Interpretación / decisión |
|---|---:|---|
| Ingresos por sede | ≥ USD 85.000 | Revisar demanda y ventas del período |
| Margen bruto | ≥ 38 % | Evaluar márgenes/costos |
| Exactitud inventario | ≥ 98 % | Conciliar stock físico y registro |
| Merma / cuarentena | ≤ 2,5 % | Investigar lotes afectados |
| OTIF proveedor | ≥ 92 % | Revisar entregas completas y a tiempo |
| Ciclo aprobación OC | ≤ 4 h | Revisar solicitudes demoradas |
| Conversión CRM | ≥ 28 % | Analizar oportunidades ganadas |
| Rotación inventario | ≥ 4x | Revisar inventario y ventas |
| Integridad climática | ≥ 98,5 % | Revisar excursiones, sensores y bóvedas |
| Cumplimiento biométrico | ≥ 95 % | Investigar eventos de acceso denegado |

**Precaución:** en versión de revisión hay indicadores con valor fijo o default sin datos; confirmar período, muestra y fuente antes de decidir. Un 100 % sin registros no demuestra cumplimiento. Ver [catálogo y revisión](../data-model/catalogo-kpi.md).

## Gemelo digital /twin
Seleccionar sede y bodega; inspeccionar estado de clima, puerta, tolva y lector. En vista 2D seleccionar activo/alerta para ver detalle; cambiar a 3D si disponible. Si conexión está degradada, consultar fecha del último evento y confirmar el estado físico con operador. No liberar un lote en cuarentena solo por un cambio visual.

## Compras, recepción y trazabilidad
En /scm consultar proveedores y OC; compras superiores a USD 2.000 pasan a aprobación. En /approvals revisar monto, sede, solicitud y evidencia. El aprobador no puede ser creador. Cuando corresponda, operador autorizado usa terminal bio-01 en modo firma vinculado a solicitud; esperar estado aprobado y registro. No repetir si respuesta tarda; consultar auditoría. Si se rechaza, registrar motivo.
En app móvil acceder con cuenta autorizada, consultar KPIs/alertas, aprobación, escaneo QR y recepción; seleccionar orden en recepción, verificar cantidades y evidencia fotográfica, confirmar y revisar estado. No confundir lectura QR con validación de venta o inventario. No usar un pedido real para demostración.

## Asistente IA /ai
Formular pregunta concreta (sede, período, indicador), solicitar fuente y timestamp. Ejemplo: «¿Cuál es el OTIF de mi sede y qué datos sustentan el valor?». Verificar la fuente en dashboard y no aceptar números sin evidencia. No enviar información personal, fotos de huella o contraseñas. Ante indisponibilidad, consultar tablero y decidir manualmente según política; una recomendación IA no es aprobación de compra.

## Evidencia visual pendiente
Para versión final capturar, con datos demo y rol pertinente: dashboard con período/fecha; drill-down; twin alerta; aprobación pendiente y estado después de huella; QR/recepción móvil; chat con fuentes y degradación. Referencia inicial: capturas facilitadas por Dev 2, no certifican funcionamiento. Añadir únicamente imágenes actuales y redactadas, con pie de figura y commit.
