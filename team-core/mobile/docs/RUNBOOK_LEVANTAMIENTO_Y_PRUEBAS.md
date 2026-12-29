# Runbook de Levantamiento y Pruebas E2E — KAKAO NEXUS Mobile

Comandos listos para **Windows PowerShell 5.1**.

## 1. Levantar Infraestructura Docker (PostgreSQL 18 + Redis 7 + RabbitMQ)
```powershell
cd C:\Users\Usuario\Desktop\Steven\SIG\KaKao-Nexus\team-automation\ops
docker compose up -d
docker compose ps
```
*(Alternativa aislada del backend: `cd ..\..\team-core\backend; docker compose -f docker-compose.dev.yml up -d`)*

## 2. Levantar Backend NestJS (`:4000`), Migraciones y Seed
```powershell
cd C:\Users\Usuario\Desktop\Steven\SIG\KaKao-Nexus\team-core\backend
npm install
npx prisma migrate deploy
npm run seed
npm run start:dev
```
Verificar readiness:
```powershell
Invoke-RestMethod http://localhost:4000/api/v1/health/ready | ConvertTo-Json -Depth 4
```

## 3. Exponer Backend al Celular Físico (Opción A: Túnel HTTPS Cloudflare / Opción B: IP LAN)
### Opción A — Cloudflare Tunnel (recomendada para la defensa)
```powershell
cloudflared tunnel --url http://localhost:4000
```
Copia la URL `https://XXXX.trycloudflare.com` (sin `/api/v1` o con `/api/v1`, la app normaliza automáticamente).

### Opción B — ngrok
```powershell
ngrok http 4000
```

### Opción C — IP LAN local (misma red Wi-Fi)
```powershell
(Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.InterfaceAlias -notmatch 'Loopback|vEthernet' }).IPAddress
```
Usa `http://<TU_IP_LAN>:4000/api/v1` (permite el puerto TCP `4000` en el Firewall de Windows si aplica).

## 4. Ejecutar Tests y Verificación de Calidad en `team-core/mobile`
```powershell
cd C:\Users\Usuario\Desktop\Steven\SIG\KaKao-Nexus\team-core\mobile
npm install
npm run typecheck
npm run lint
npm test
npx expo config --type public
```

## 5. Desarrollo y Build APK Android Instalable
### Desarrollo con Development Build
```powershell
npx expo start --dev-client
```

### Generar APK Android (`preview`) con EAS Build
```powershell
npm install -g eas-cli
eas login
eas build --profile preview --platform android
```

### Alternativa local sin EAS (requiere Android Studio / SDK / JDK 17+)
```powershell
npx expo prebuild --platform android
cd android
.\gradlew.bat assembleRelease
# APK en: android\app\build\outputs\apk\release\app-release.apk
```

## 6. Guion E2E en Celular Real
1. En **Login**, toca el icono de engranaje, pega la URL HTTPS del túnel (o IP LAN) y pulsa **"Probar /health/ready y guardar"**.
2. **Modo Operador (`bodega.mch@aureakakao.ec` / `KakaoNexusDemo2026!`):**
   - Verifica que **no** aparecen pestañas de Aprobaciones ni Asistente IA (cero `403`).
   - Ve a **Escáner**, apunta a un QR o pulsa el chip **`QR-DEMO-CONC-001`** y revisa el Certificado QR con tarjeta 3D giroscópica.
3. **Modo Ejecutivo (`gerencia@aureakakao.ec` / `KakaoNexusDemo2026!`):**
   - Revisa los 10 KPIs (destacando `KPI-09` y `KPI-10`).
   - Ve a **Aprobar**, ubica **`APR-2027-0042`** y apruébala (o simula firma física `bio-01` abajo) para habilitar **`OC-2027-0042`**.
   - Ve a **Recepción**, selecciona `OC-2027-0042`, captura una foto real con la cámara → verifica el hash **`SHA-256`** → confirma recepción y valida OTIF.
   - Ve a **Asistente** y envía una pregunta: confirma la tarjeta **Modo Contingencia IA (503)** con `cachedKpis` de Redis (si `ai-assistant-svc` aún no corre).
4. **Prueba de Alerta Crítica en Vivo (PowerShell):**
```powershell
$headers = @{
  "Content-Type" = "application/json"
  "x-internal-api-key" = "dev-internal-api-key-kakao-nexus-local"
}
$body = @{
  message_id = [guid]::NewGuid().ToString()
  rule_code = "R-CLIM-01"
  device_id = "env-01"
  site_id = "SEDE-MCH"
  warehouse_id = "BOD-MCH-A"
  temperature_c = 28.6
  humidity_pct = 74.0
  reason = "Excursión térmica prueba móvil E2E"
  timestamp = (Get-Date).ToUniversalTime().ToString("o")
} | ConvertTo-Json

Invoke-RestMethod -Method Post -Uri "http://localhost:4000/api/v1/internal/iot/quarantine" -Headers $headers -Body $body
```
Verifica que el celular vibra, muestra el banner flotante crítico y agrega la alerta en la pestaña **Alertas**.
