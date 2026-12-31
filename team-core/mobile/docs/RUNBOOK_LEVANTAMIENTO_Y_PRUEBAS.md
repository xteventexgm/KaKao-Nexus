# Runbook Completo: Backend, IoT, APK Android, Huella (Móvil/Web) y Pruebas E2E

> **Actualizado:** 30 de diciembre de 2026 • Todos los comandos están listos para **Windows PowerShell 5.1**.

---

## 1. Sobre el log `no existe la relación «iot.telemetry_climate»` (`42P01`)
Si al consultar `GET /api/v1/dashboard/kpis` o un certificado QR ves en consola del backend:
```text
prisma:error Raw query failed. Code: 42P01. Message: no existe la relación «iot.telemetry_climate»
```
- **NO es un error de la app móvil ni del login/huella:** el backend devuelve `HTTP 200` igual y marca `KPI-09` como `"Sin datos"` (`hasData: false`).
- **Por qué sale:** la tabla `iot.telemetry_climate` pertenece al esquema `iot` administrado por **Auto 1** (`team-automation/iot-ingestion-svc/sql/01_init_iot_hypertables.sql`), no a Prisma.
- **Cómo eliminarlo:** levanta `emqx` + `iot-ingestion-svc` (sección 2B) o ejecuta `01_init_iot_hypertables.sql` contra tu PostgreSQL.

---

## 2. Levantar el Stack Completo

### 2A. Infraestructura + Backend (Opción rápida dev en `team-core/backend/`)
```powershell
cd C:\Users\Usuario\Desktop\Steven\SIG\KaKao-Nexus\team-core\backend
# Solo la primera vez si no existe .env:
Copy-Item .env.example .env
# Levantar Postgres 18, Redis 7, RabbitMQ 3.13 y Backend NestJS (:4000)
docker compose --env-file .env -f docker-compose.dev.yml up -d --build
# Verificar readiness:
Invoke-RestMethod http://localhost:4000/api/v1/health/ready | ConvertTo-Json -Depth 4
```
*(Si corres el backend fuera de Docker con `npm run start:dev`, asegúrate de haber corrido `npx prisma migrate deploy` y `npm run seed`.)*

### 2B. Stack Integrado con Observabilidad + IoT (crea `iot.telemetry_climate`)
```powershell
cd C:\Users\Usuario\Desktop\Steven\SIG\KaKao-Nexus

# 1. Ops (Postgres/Redis/RabbitMQ/OTel/Tempo/Loki/Prometheus/Grafana)
docker compose -f team-automation/ops/docker-compose.yml --profile observability up -d

# 2. Backend conectado a kakao-nexus-net
docker compose --env-file team-core/backend/.env -f team-core/backend/docker-compose.ops-integration.yml up -d --build

# 3. EMQX 5.8 + iot-ingestion-svc (crea las hypertables iot.*)
powershell -ExecutionPolicy Bypass -File team-automation/emqx/scripts/bootstrap-emqx.ps1
docker compose --env-file team-automation/emqx/.env -f team-automation/emqx/docker-compose.emqx.yml up -d
docker compose --env-file team-automation/iot-ingestion-svc/.env -f team-automation/iot-ingestion-svc/docker-compose.iot-ingestion.yml up -d --build
```

---

## 3. Cómo Generar el APK Android (Guía Definitiva para el Equipo)

### Opción A — EAS Build en la Nube (Recomendada)
Ya quedaron configurados en el repo:
- `owner: 'xteventexgm'` y `extra.eas.projectId: '9128355e-cb39-4d5f-947a-bd37e79bb43f'` en `app.config.ts`
- `react-dom: "19.2.3"` fijado en `package.json` (evita `ERESOLVE` en `npm ci`)
- `.easignore` y `.gitignore` excluyendo `android/`, `ios/`, `node_modules/`
- `expo-build-properties` con `android.usesCleartextTraffic: true` (permite `http://<IP-LAN>:4000`)

**Comandos PowerShell:**
```powershell
cd C:\Users\Usuario\Desktop\Steven\SIG\KaKao-Nexus\team-core\mobile

# IMPORTANTE: Si existe una carpeta android/ generada en Windows, bórrala antes de EAS:
if (Test-Path android) { Remove-Item -Recurse -Force android }

# Generar APK instalable (profile preview):
$env:EAS_NO_VCS = "1"
eas build --profile preview --platform android
```
> **Por qué `$env:EAS_NO_VCS = "1"`?** En Windows dentro de un monorepo, EAS CLI a veces falla con `spawn git ENOENT` o sube archivos nativos locales. Con `EAS_NO_VCS=1` + `.easignore`, EAS sube solo el código limpio y corre un `expo prebuild` fresco en Linux.  
> Cuando termine, EAS imprime un enlace/QR para descargar e instalar el `.apk` directamente en Android.

### Opción B — Build Local con Android Studio / Gradle (si deseas compilar sin nube)
1. Si Gradle falla con `SDK location not found`, define `ANDROID_HOME` o crea `team-core/mobile/android/local.properties`:
   ```properties
   sdk.dir=C\:\\Users\\<TU_USUARIO>\\AppData\\Local\\Android\\Sdk
   ```
2. Si Gradle falla con `NDK ... did not have a source.properties file` (descarga interrumpida), borra la carpeta corrupta:
   ```powershell
   Remove-Item -Recurse -Force "$env:LOCALAPPDATA\Android\Sdk\ndk\27.1.12297006"
   ```
3. Genera e instala el APK:
   ```powershell
   cd C:\Users\Usuario\Desktop\Steven\SIG\KaKao-Nexus\team-core\mobile
   npx expo prebuild --platform android
   cd android
   $env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
   .\gradlew.bat assembleRelease
   # Salida: android\app\build\outputs\apk\release\app-release.apk
   ```
   *(Recuerda borrar `android/` después si vuelves a compilar con EAS Build.)*

---

## 4. Conectar el Celular Físico al Backend

> **Regla de Oro:**
> - **Celular en el mismo Wi-Fi que la PC:** usa `http://<IP_LAN_PC>:4000/api/v1` (el APK actual ya tiene `usesCleartextTraffic: true`).
> - **Celular en 4G / datos móviles:** una IP `192.168.x.x` **NUNCA** es alcanzable desde 4G. Usa un **túnel HTTPS**.

### Wi-Fi LAN (obtener IP y abrir puerto 4000 en Firewall)
```powershell
(Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.InterfaceAlias -notmatch 'Loopback|vEthernet' -and $_.IPAddress -notmatch '^169\.' }).IPAddress

# Solo una vez (PowerShell como Administrador):
New-NetFirewallRule -DisplayName "Kakao Nexus API 4000" -Direction Inbound -Protocol TCP -LocalPort 4000 -Action Allow
```

### Túnel HTTPS para 4G o Defensa (sin depender del Wi-Fi)
```powershell
# Opción 1 — sin instalar nada (SSH nativo de Windows):
ssh -R 80:localhost:4000 nokey@localhost.run

# Opción 2 — Cloudflare Tunnel (recomendada para defensa):
cloudflared tunnel --url http://localhost:4000
```
En la app **Login**, toca el icono de **engranaje** → pega la URL (`https://...` o `http://<IP>:4000/api/v1`) → **"Probar /health/ready y guardar"**.

---

## 5. Pruebas E2E (Web + Móvil + Huella + QA)

### A. Aprobación con Huella del Teléfono (`MOBILE`)
1. Inicia sesión en el APK como `gerencia@aureakakao.ec` / `KakaoNexusDemo2026!`.
2. Ve a **Aprobar** → toca **"Aprobar (Móvil)"** en una solicitud pendiente.
3. Confirma con tu **huella / Face ID del celular** → envía `POST /api/v1/approvals/:id/decide` con `verificationMethod: "MOBILE"`.

### B. Aprobación con Lector Físico `bio-01` (SecuGen Hamster Plus — Web y Móvil a la vez)
1. Abre la pantalla **Aprobar** tanto en la **Web** (`http://localhost:3000/approvals`) como en el **APK Móvil** (`gerencia@aureakakao.ec`).
2. **Con lector físico conectado (Auto 1):**
   ```powershell
   npm --prefix team-automation/iot-biometric-device start
   # Selecciona modo APPROVAL_SIGN, approval_id=APR-2027-0042 y coloca el dedo EMP-GER-001
   ```
3. **O prueba de integración sin lector físico (PowerShell):**
   ```powershell
   $bytes = [System.Text.Encoding]::UTF8.GetBytes("AUREA-BIO01-EMP-GER-001-DEMO-TEMPLATE")
   $hashHex = ([System.BitConverter]::ToString([System.Security.Cryptography.SHA256]::Create().ComputeHash($bytes))).Replace("-","").ToLower()
   $headers = @{ "Content-Type"="application/json"; "x-internal-api-key"="<TU_INTERNAL_API_KEY>" }
   $body = @{
     message_id    = [guid]::NewGuid().ToString()
     device_id     = "bio-01"
     site_id       = "SEDE-MCH"
     warehouse_id  = "BOD-MCH-A"
     approval_id   = "APR-2027-0042"
     employee_code = "EMP-GER-001"
     template_hash = "sha256:$hashHex"
     confidence    = 96
     timestamp     = (Get-Date).ToUniversalTime().ToString("o")
   } | ConvertTo-Json
   Invoke-RestMethod -Method Post -Uri "http://localhost:4000/api/v1/internal/approvals/biometric-sign" -Headers $headers -Body $body
   ```
4. Verifica que **Web y Móvil** cambian al instante a **`APROBADA (HUELLA VERIFICADA · bio-01)`**.

### C. Nuevos Flujos Adaptados (PR #6)
- **QR público sin sesión:** en Login toca **`QR-MCH-WEB-001`** o **`QR-MCH-QUAR-001`** → abre `/batch/<qr>?public=1` sin JWT ni costos.
- **`H-02` KPIs honestos:** los KPIs sin muestras (`hasData === false`) muestran **`Sin datos`** y su nota explicativa en lugar de `0%`.
- **`H-04` Aislamiento cross-sede:** como `gerente.uio@aureakakao.ec`, consulta `QR-MCH-WEB-001` en Escáner → muestra error `403` con su `trace_id`.
- **`H-06` Liberación de cuarentena:** escanea **`QR-MCH-QUAR-001`** (como `bodega.mch` o `gerencia`), pulsa **"Solicitar liberación"** → se crea `APR-*` y queda visible en **Aprobar**.
- **Alertas persistentes:** en **Alertas**, pulsa **"Reconocer"** (`PATCH /api/v1/alerts/:id/acknowledge`) y comprueba que se actualiza en vivo en la Web vía `alert.acknowledged`.
- **Recepción SCM con foto SHA-256:** en **Recepción**, selecciona una OC `APROBADA`, captura foto real → verifica el hash `SHA-256` → confirma OTIF.

---

## 6. Comandos de Verificación CI Local (`team-core/mobile`)
```powershell
cd C:\Users\Usuario\Desktop\Steven\SIG\KaKao-Nexus\team-core\mobile
npm ci --dry-run --no-audit --no-fund
npm run typecheck
npm run lint
npm test -- --ci
npx expo config --type public --json
```
