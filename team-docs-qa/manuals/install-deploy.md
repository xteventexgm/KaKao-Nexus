# Manual de instalación, configuración y despliegue

**Versión 0.1, 29/12/2026 — procedimiento de desarrollo documentado; pendiente ensayo integral y configuración Cloud final.** Aplicar solo en ambiente QA autorizado. El líder coordinará LAN/Radmin VPN; no asumir que el APK puede acceder por esa VPN.

## 1. Prerrequisitos y preparación
Git, Node.js 24+ (backend), npm, Docker Engine/Compose v2, recursos para stack, navegador, Android y lector físico administrado por Auto 1; Git Bash/WSL para scripts Bash. Disponer de rama/commit acordados, direcciones API/web, usuarios demo, permiso de ejecución y datos aislados. Para instalar un ambiente independiente, clonar en una carpeta nueva:
```powershell
git clone https://github.com/xteventexgm/KaKao-Nexus.git kakao-qa
cd kakao-qa
git switch --detach <COMMIT_INTEGRADO>
```
Sustituir el marcador por el commit confirmado. Para esta copia existente usar la rama y flujo Git del equipo, sin clonar nuevamente.

## 2. Infraestructura de desarrollo
Desde raíz del repo, en PowerShell:
```powershell
cd team-automation/ops
# Solo si no existe .env; configurar valores locales con el dueño del ambiente.
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
docker compose config --quiet
docker compose --profile observability --profile bi up -d
docker compose ps
```
No copiar configuraciones de producción ni publicar salidas que contengan credenciales. El compose base de la versión revisada no incluye todos los servicios de aplicación; no arrancar simultáneamente el compose dev del backend en los mismos puertos. PostgreSQL, Redis, RabbitMQ y consola administrativa permanecen privados.

## 3. Backend y web (alternativa local al Docker final)
Desde raíz en una nueva consola:
```powershell
cd team-core/backend
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
# Completar .env: conexión BD/Redis/RabbitMQ, JWT_SECRET, INTERNAL_API_KEY y ALLOWED_ORIGINS.
npm ci
npm run prisma:generate
npm run prisma:migrate:deploy
# Solo en BD demo autorizada:
npm run seed
npm run start:dev
```
Antes de migración/seed verificar la BD destino; no aplicar sobre una BD compartida sin autorización. En otra consola desde raíz:
```powershell
cd team-core/web
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
# Configurar NEXT_PUBLIC_API_URL y NEXT_PUBLIC_WS_URL.
npm ci
npm run dev
```
Si se accede desde otra PC, configurar URL alcanzable y CORS correspondiente; localhost apunta al equipo donde corre el navegador. No divulgar IP privada ni claves VPN. Confirmar con Dev 1 los pasos de Docker final antes de reproducirlos.

## 4. Health y acceso
Con URLs reales de QA sustituidas, verificar web `/api/health`, API `/api/v1/health/ready`, Swagger `/api/docs`, y si se habilitaron perfiles, Metabase `/api/health`, Grafana `/api/health` y Collector 13133. Registrar HTTP y timestamp, no tokens. Ejemplo local:
```powershell
Invoke-RestMethod http://localhost:4000/api/v1/health/ready
Invoke-RestMethod http://localhost:3000/api/health
```
Confirmar login autorizado, una consulta KPI y websocket; luego suite QA.

## 5. APK y lector
Instalar únicamente APK entregado por el equipo, confirmar versión y origen. En ajustes de conexión de la app (si build lo admite) usar la URL/API suministrada; si no, Dev 2 debe construir con EXPO_PUBLIC_API_URL / EXPO_PUBLIC_WS_URL. Verificar acceso desde el propio teléfono, no solo PC. Para el lector, Auto 1 entrega modelo/conexión (USB/serial o microcontrolador), instalación, credenciales privadas, tópicos y modo ACCESS/APPROVAL_SIGN. Confirmar TLS/ACL, heartbeat, desafío real y evento redactado. Los detalles de cableado finales no están disponibles.

## 6. Cloud objetivo
VPS y proxy inverso HTTPS con certificados vigentes, Docker Compose final del equipo, DNS y firewall: publicar solo puertos necesarios (443 y 8883 si dispositivos remotos, 80 si necesario para TLS); redes internas y volúmenes persistentes. Configurar CORS, URL WS segura, salud y reinicio, límites y secretos fuera del repositorio, desactivar demo switcher. LAN/VPN es alternativa de QA, no prueba de cumplimiento HTTPS. Falta URL final, compose integrado y ensayo.

## 7. Respaldo y recuperación
En ambiente autorizado y desde team-automation/ops, usando Git Bash o WSL según instrucciones Auto 2:
```bash
bash scripts/backup.sh
bash scripts/restore-test.sh backups/<archivo-generado>.dump
```
No ejecutar literalmente el marcador: usar nombre real; confirmar que restore-test opera en base temporal y no en producción. Comparar conteos y una consulta clave, conservar logs redactados, restringir archivo dump. No ejecutar docker compose down -v: borra volúmenes. En caso de fallo, escalar a Auto 2 y no improvisar destrucción/recreación de datos.

**Referencias:** team-automation/ops/README.md y docs/OPS_GUIDE.md; team-core/backend/docs/BACKEND_GUIDE.md; team-core/web y mobile docs/RUNBOOK_LEVANTAMIENTO_Y_PRUEBAS.md. Pendiente validar cada comando en versión integrada.


## Anexo de instalación local verificada — 2026-12-30 12:43:57 -05:00

Candidato main c6f2361, Windows con WSL 3.0.5, Docker Desktop 4.103.0 y Compose 5.8.1. Se trabajó en copia QA aislada y variables privadas externas al repositorio, sin tocar los ambientes previos. Puertos loopback efectivamente usados: Web 3003, Core 4002, PostgreSQL 15434, Redis 26379, RabbitMQ 5674/15674, MQTT 11883, MQTTS 18883, dashboard EMQX 18084, ingesta 4012. No son los puertos de despliegue final; el equipo Ops define ese compose. Los overrides de QA fueron locales, no son archivos de main.

Verificación sin mutaciones desde PowerShell con el entorno ya iniciado:

```powershell
Invoke-RestMethod http://127.0.0.1:4002/api/v1/health/ready
Invoke-RestMethod http://127.0.0.1:4002/api/v1/health/live
Invoke-WebRequest -UseBasicParsing http://127.0.0.1:18084/status
Invoke-WebRequest -UseBasicParsing http://127.0.0.1:3003/login
```

Antes de exponer o iniciar servicios, configurar las variables secretas exigidas en los `.env.example` respectivos; mantener valores privados fuera de Git, no publicar salida de configuración. La configuración de arranque EMQX requirió ajuste local de data_dir y healthcheck HTTP comprobado; no es corrección de fuente de Auto 1. [Detalle](../qa/retest-iot-c6f2361.md).

El respaldo integrado de QA se ejecutó correctamente desde la raíz:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\team-docs-qa\qa\backup-restore\verify-local-restore.ps1 -Confirm FIXTURE_DEMO_AUTORIZADO -Target c6f2361
```

[Resultado](../qa/evidence/QA-10-local-restore-dbeb70288d5648fcb3105b71b0d16df7.json): 8/8 etapas, 36 tablas/142 filas, limpieza temporal y fuente estable; el esquema analytics no tenía tablas. No sustituye el procedimiento Ops de backup.sh/restore-test.sh ni demuestra Cloud HTTPS. Pendiente validar con responsables el despliegue final, el APK, la conexión de bio-01 y los scripts finales. No iniciar el entorno antiguo junto al integrado ni borrar volúmenes.


## Reanudacion segura para el ensayo en el entorno local conservado - 2026-12-30 16:17:32 -0500

Si se utiliza el snapshot local c6f2361 ya verificado, no volver a ejecutar los comandos de clonacion, seed o migracion por rutina. Primero comprobar contenedores existentes y su estado (docker ps -a); iniciar exclusivamente el entorno solicitado con archivos locales y secretos privados conservados. Evitar arrancar stacks anteriores simultaneamente. Los comandos de desarrollo del inicio de este manual son una alternativa preliminar; el procedimiento Cloud final se validara con Ops cuando publique URL y configuracion. [Punto de reanudacion](../planning/reanudacion-2026-12-30.md).

En la coordinacion: reservar lote nuevo para excursiones, OC pendiente independiente para firma, usuario autorizados y ventana; no restablecer los fixtures ya consumidos ni exponer endpoints administrativos. Ejecutar solo pruebas afectadas por nuevas versiones. Para detener usar stop, nunca down -v ni prune.
