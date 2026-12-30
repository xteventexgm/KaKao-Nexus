# Guion de defensa y cambio inesperado

**20 minutos, cinco integrantes — ensayo pendiente.** DOC-04 §§6–6.1. Objetivo: demostrar de forma honesta un sistema integrado, no prometer resultados no validados.

| Intervalo | Responsable | Relato y demostración | Evidencia previa |
|---|---|---|---|
| 0:00–3:00 | Kevin (Docs/QA) | Presentar empresa y dolores P1/P2; mostrar AS-IS/TO-BE y C4, justificar biometría física y segregación | 4 BPMN revisados y C4 |
| 3:00–5:00 | Dev 1 | Venta concurrente Chaos 20→5/15, bloqueo e idempotencia; mostrar REST y consistencia stock | Fixture demo y prueba repetida |
| 5:00–7:00 | Dev 2 | CRM, twin 2D, QR y recepción móvil; misma sede / orden enlazada | APK conectado, web y datos |
| 7:00–12:00 | Auto 1 | Excursión T=28 °C → cuarentena + reposición; tres fallos físicos → alerta; firma huella OC >2000 | Lector real, consentimiento y payload/log redactados |
| 12:00–17:00 | Auto 2 | Metabase 3 drill-downs, métricas predictivas, IA con fuentes y rechazo otra sede, Grafana traza | BI/ML validado, chat y OTEL reales |
| 17:00–20:00 | Kevin + todos | Mostrar tabla de resultados reales, k6 30→5/25 si pasa, ACL, restore, incidentes y control de 15 entregables; preguntas | Suite ejecutada, checklist y hallazgos cerrados |

## Apertura sugerida (Kevin)
«Aurea Kakao integra sus tres sedes mediante KAKAO NEXUS. Los dos procesos que priorizamos son el almacenamiento climatizado y el abastecimiento. Antes no existía trazabilidad individual ni validación térmica continua en los procesos modelados; el diseño TO-BE incorpora eventos IoT, cuarentena, firma física y evidencia digital. La arquitectura desacopla la transacción crítica de la mensajería y analítica; vamos a mostrar las capacidades y sus evidencias verificadas».

## Cambio inesperado (objetivo <60 s, no demostrado)
- Umbral: guardar valor anterior de regla demo, editarlo en /settings/rules con rol permitido; comprobar evento rules.updated y alerta controlada; restaurar valor.
- Falla IA/BI/red: solo usar Chaos Simulator o suspensión autorizada de servicio en fixture; mostrar mensaje degradado, continuidad de Core y recuperación. Auto 1 controla el lector; no retirar conexión sin autorización.
- Rol/sede: iniciar sesión de prueba en ventana separada con rol restringido; intentar leer otra sede, esperar 403 y evidencia de auditoría.
- Si falla demo, declarar alcance y mostrar evidencia de ejecución previa fechada; no simular una prueba en vivo ni presentar resultados inventados.

## Antes del ensayo
Fijar versión, replicar escenario, ordenar pestañas y teléfonos, verificar batería/lector/red/health, evitar datos personales, reservar ambiente resettable. Asignar responsables de recuperación. Ensayo cronometrado: registrar duración por bloque, desvíos, preguntas y mejoras. Fecha objetivo 04/01, dependiente de disponibilidad.


## Preparacion de exposicion y ensayo (sin ejecucion nueva) - 2026-12-30 16:00:30 -0500

### Intervencion de Kevin (0:00-3:00)

- 0:00-0:35. Presentar a Aurea Kakao y el problema: registros de clima en papel, control de acceso compartido, compras informales y recepcion sin evidencia. Los BPMN son el escenario de negocio modelado.
- 0:35-1:35. Mostrar comparacion de los dos procesos AS-IS/TO-BE: cuarentena y bloqueo de despacho; OC critica, segregacion de funciones y recepcion con evidencia. Diferenciar sensor simulado probado y lector fisico pendiente de demostracion.
- 1:35-2:35. Mostrar [C4 contexto](../architecture/c4-01-context.png), [contenedores](../architecture/c4-02-containers.png) y [despliegue](../architecture/deployment-diagram.png). Explicar una instancia PostgreSQL/TimescaleDB para datos transaccionales y temporales; EMQX para eventos IoT, RabbitMQ y outbox para transacciones asincronas, controles de sede/rol. La vista Cloud es objetivo hasta confirmar URL.
- 2:35-3:00. Entregar la palabra a Core: "La arquitectura permite relacionar decisiones gerenciales con eventos y transacciones auditables. Ahora mostraremos el flujo de venta y la consistencia del inventario".

### Cierre Kevin + todos (17:00-20:00)

- 17:00-18:00. Mostrar [indice de evidencia](../qa/evidence/README.md). QA-01: venta Web y factura, stock 50 a 49. QA-02: cuarentena de 120 unidades sin perder stock, alerta, SCM y rechazo de venta; simulador y comprobacion posterior de UI. QA-04: 30 intentos, cinco ventas, 25 rechazos por stock, p95 358.02 ms. No confundir con Chaos 20/5/15.
- 18:00-18:45. QA-09: QoS, ACL/TLS y reconexion local; QA-10: 36 tablas y 142 filas restauradas en BD temporal. H-07: trazabilidad de errores corregida y verificada; H-08: mejora en escaneo de imagen, riesgo residual documentado.
- 18:45-19:15. Explicar los indicadores gerenciales y relevancia de distinguir ausencia de muestra de cero real. H-02 es incidencia existente, no nueva exigencia.
- 19:15-20:00. Responder una pregunta o ejecutar un cambio inesperado autorizado, segun indicacion del docente. Si un requisito continua pendiente, decirlo expresamente; no afirmar 15/15. Reservar la evidencia previa como respaldo, no fingir demo en vivo.

### Preparacion y ensayo conjunto

| Bloque | Tiempo asignado | Responsable | Tiempo real | Resultado |
|---|---|---|---|---|
| Negocio y BPMN | 3 min | Kevin | Pendiente | No ensayado |
| Core + Movil | 4 min | Dev 1 / Dev 2 | Pendiente | No ensayado |
| IoT + huella | 5 min | Auto 1 | Pendiente | No ensayado |
| BI, IA, Cloud | 5 min | Auto 2 | Pendiente | No ensayado |
| Calidad y preguntas | 3 min | Kevin / todos | Pendiente | No ensayado |

Antes del ensayo: acordar commit/tag, URL y orden de demo; disponer de fixtures nuevos independientes (no restablecer los usados por QA sin acuerdo), lector autorizado y APK conectado; confirmar evidencia BI/IA y scripts Ops. Para cambio inesperado medir tiempo real, actor y evidencia: regla actualizable autorizada, prueba de rol/sede 403, o degradacion controlada en ambiente demo. Restaurar cambios de configuracion; no apagar servicios compartidos sin coordinacion. Objetivo <60 s solo tras medicion. Ensayo previsto antes de la meta interna 4 de enero; fecha exacta a coordinar con el grupo. No se declara ensayo realizado.
