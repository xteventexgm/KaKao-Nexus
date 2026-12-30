# Evidencia de arranque local de backend — intento 1

- Registro: 2026-12-29 21:02:17 -05:00 (America/Guayaquil); salida de PowerShell aportada por Kevin el 29/12/2026, aproximadamente 21:01.
- Versión: snapshot Core `34fbf16dbd44eddd1c26395abf89669e78ef8ccc`, Compose QA aislado.
- Docker Desktop 4.103.0; Engine 29.10.2; Compose 5.8.1.

| Comprobación | Resultado observado |
|---|---|
| Descarga Redis, TimescaleDB y RabbitMQ | Correcta |
| Build de contratos y backend | Correcto (32/32, 238.8 s; imagen creada) |
| RabbitMQ | Up healthy, acceso host limitado a loopback |
| PostgreSQL | Bloqueado por bind de 127.0.0.1:5432 |
| Redis y backend | Created; dependencia interrumpida; no iniciados |

Error observado: `ports are not available: exposing port TCP 127.0.0.1:5432 ... bind: An attempt was made to access a socket in a way forbidden by its access permissions.` No se ha confirmado si el puerto está reservado o ocupado por otro servicio Windows. Clasificación: bloqueo de entorno local, no defecto funcional confirmado del backend.

Ajuste local: POSTGRES_PORT=15432, sin cambios al puerto interno 5432, credenciales, datos o código Core. Configuración Compose validada estáticamente (`config --quiet`, exit 0); pendiente reintento y health checks. No se han borrado volúmenes ni modificado ramas de compañeros. Pruebas funcionales NO EJECUTADAS.

## Retest de arranque — 29/12/2026 21:04 (UTC-05:00)

El responsable ejecutó up -d sin reconstruir y confirmó los cuatro contenedores healthy. PostgreSQL publicó 127.0.0.1:15432 -> 5432; backend 127.0.0.1:4000 -> 4000; Redis y RabbitMQ en loopback. Health live: status ok, uptime 60 s (2026-12-30T02:04:05.966Z). Health ready: ready (2026-12-30T02:04:11.371Z). El asistente verificó por HTTP a las 21:04:43 que PostgreSQL, Redis y RabbitMQ reportan up. Bloqueo de entorno resuelto; no se borraron volúmenes. Evidencia adicional: [smoke API local](smoke-backend-2026-12-29.json).
