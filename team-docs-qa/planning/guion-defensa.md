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
