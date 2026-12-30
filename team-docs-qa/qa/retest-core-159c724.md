# Retest independiente de QA - Backend 159c724

Fecha de preparacion: 2026-12-29 22:12:15 -05:00 (Ecuador). Responsable: Docs/QA.
Referencia: feat/core-frontend-proposals, 159c724d1f1d2af3692e16bf08e9cd09e3885a74.
Referencia previa: 34fbf16. Fuente Core: team-core/backend/docs/PROPUESTAS_A_OTROS_EQUIPOS.md, seccion 7.
Estado: PREPARADO, NO EJECUTADO. Los resultados positivos comunicados por Core (23/23 unit, 8/8 Supertest, 4/4 healthy) no son resultados independientes de QA.

## Entorno local aislado

Copia Git archive fuera del repo: entorno QA backend 159c724. Se conservo el entorno 34fbf16 con sus datos y evidencias. Compose local adaptado solo en nombres y puertos de host, loopback, nueva base/volumen de proyecto, credenciales aleatorias no versionadas. Configuracion validada por docker compose config --quiet. Backend 4001, Postgres 15433, Redis 16379, RabbitMQ 5673/15673. Sin collector Ops en esta copia; REQUIRE_RECEPTION_DOCUMENT=false por defecto para continuidad de pruebas. No ejecutar reset en la base original ni publicar .env.

Desde la carpeta externa:

```powershell
docker compose -p kakao-qa-159c724 --env-file team-core/backend/.env -f team-core/backend/docker-compose.qa-local.yml up -d --build
docker compose -p kakao-qa-159c724 --env-file team-core/backend/.env -f team-core/backend/docker-compose.qa-local.yml ps
Invoke-RestMethod http://127.0.0.1:4001/api/v1/health/live
Invoke-RestMethod http://127.0.0.1:4001/api/v1/health/ready | ConvertTo-Json -Depth 5
```

## Casos y puertas de cierre

| Caso | Criterio | Estado |
|---|---|---|
| Smoke API | Repetir 15 casos contra 4001, sin alterar los informes previos | Pendiente |
| H-07 / REQ-QA-04 | Repetir rechazos RBAC/SoD: 403, ID valido y unico, header X-Trace-Id = body.trace_id = audit_logs.traceId en cada rechazo; sin unknown | Pendiente |
| CORS dev | Origin http://127.0.0.1:3000 permitido sin 500; probar origin no autorizado | Pendiente |
| QA-01 / REQ-QA-02 | Lote QR-MCH-WEB-001 disponible, 50 inicial, venta web, stock/kardex/factura concordantes; configurar web al puerto 4001 | Pendiente |
| H-06 / REQ-QA-06 | QR-MCH-QUAR-001 en cuarentena (25); solicitud, SoD, aprobacion autorizada, disponibilidad; distinguir backend de huella fisica | Pendiente |
| H-05 / REQ-QA-05 | Confirmar politica con lider; si se activa flag, rechazo sin documento y recepcion con documento valido en entorno de prueba | Pendiente |
| QA-04 / REQ-QA-13 | Lote dedicado 5 unidades, 30 intentos, 5 exitos, 25 conflictos, stock 0; reset solo autorizado y en fixture local | Pendiente |
| IoT deduplicacion | Repetir mismo message_id, comprobar ausencia de alertas/reposiciones duplicadas en entorno integrado | Dependencia Auto 1 |
| REQ-QA-09/10 | Compose Ops sin duplicados y evidencia correlacionada en Tempo/Prometheus/Loki | Dependencia Ops |
| H-08 / QA-12 | Nueva auditoria del lockfile e imagen, escaneo secretos, clasificacion y retest | Pendiente |

H-02 sigue abierto en Web, que no cambia en el commit backend. Mantener informes de versiones anteriores, fecha/UTC-05, SHA y evidencias nuevas sanitizadas. No declarar aprobado en conjunto por resultados de Core ni por salud de contenedores.

## Ejecucion independiente - 2026-12-29 22:24:02 -05:00

Kevin reporto build Docker exitoso (225.9 s), 4/4 servicios del nuevo proyecto healthy y 4/4 del anterior aun healthy; API live 200 y ready 200, tres dependencias up. QA confirmo conectividad propia al puerto 4001.
- Smoke: 15/15 PASS [JSON](evidence/smoke-backend-159c724.json).
- H-07: 8/8 HTTP 403, cada header unico y valido, body.trace_id coincidente, exactamente un ACCESS_DENIED correspondiente por trace_id en API de auditoria, aprobacion demo permanece PENDIENTE. [JSON](evidence/retest-h07-159c724.json). Cerrado en 159c724 para backend local; pendiente OTel integrado.
- CORS: 4/4 PASS (GET/OPTIONS loopback permite origen; origen no autorizado sin Access-Control-Allow-Origin, GET 200 y OPTIONS 404, ninguno 500). No equivale a control de autenticacion.
- Gitleaks 8.30.1: exit 0, cero hallazgos en historial de referencias Git locales --all, reporte minimizado [JSON](evidence/gitleaks-local-2026-12-29.json). Trivy 0.77.0 instalado; escaneo de imagen pendiente.
- Venta web, liberacion cuarentena, k6, IoT, biometria y OTel integrado pendientes en esta referencia. No se reseteo ningun entorno.


## Segundo retest - 2026-12-29 22:39:31 -05:00

H-06 API local 12/12 PASS, cuarentena a disponible con stock 25, solicitud SoD y auditoria comprobadas; web 50 y concurrencia 5 permanecen intactas. [JSON](evidence/retest-h06-159c724.json). No resetear para conservar evidencia. El ciclo UI y firma fisica siguen pendientes. Trivy imagen ejecutado por Kevin, 1 critica y 119 altas; [detalle](security/README.md), pendiente tratamiento y reescaneo. QA-01 web y carga nueva ref pendientes.


## Regresion QA-04 y QA-01 - 2026-12-29 23:09:26 -05:00

- QA-04 PASS: 30/5/25, cero inesperadas, stock 0, p95 234.44 ms, cinco kardex y cinco facturas. Retest lectura 10/10 PASS. [Resultados](load-k6/README.md).
- QA-01 PASS: web d2111b4 contra Core 159c724, 1/1 Playwright, stock 50->49, una venta facturada y movimiento, 7/7 comprobaciones posteriores. [Resultados](e2e-playwright/README.md).
- Sin nuevas incidencias en estos flujos. No se reseteo, los fixtures de carga y venta quedaron consumido/parcialmente consumido. Siguen pendientes QA-02, QA-03, IoT deduplicacion integrada, OTel y tratamiento H-08.
