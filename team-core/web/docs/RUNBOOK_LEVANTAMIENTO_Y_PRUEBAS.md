# Runbook de Levantamiento y Pruebas — KAKAO NEXUS (PowerShell)

## 1. Puertos Locales (Sin Colisiones)
| Servicio | Puerto |
|---|---|
| Frontend Web (`team-core/web`) | `3000` |
| Metabase BI (`ops`) | `3001` |
| Grafana (`ops`) | `3002` |
| Backend NestJS (`team-core/backend`) | `4000` |
| PostgreSQL 18 + TimescaleDB | `5432` |
| Redis 7 | `6379` |
| RabbitMQ AMQP / Management | `5672` / `15672` |
| Asistente IA (pendiente Equipo 2) | `8001` |
| Expo Mobile (`team-core/mobile`) | `8081` |

## 2. Infraestructura Docker (4 Contenedores Backend) + Web

> **Actualizado tras PR #6 / PR #8 / PR #9 / PR #11 (`origin/main` `f8277ba`):** el Backend ahora levanta en un único `docker compose` de 4 contenedores (incluyendo `prisma migrate deploy` + seed automático) y **sin secretos por defecto** (GitGuardian).

```powershell
# A) Actualizar repositorio y copiar .env del backend
cd c:\Users\Usuario\Desktop\Steven\SIG\KaKao-Nexus
git pull origin main

cd c:\Users\Usuario\Desktop\Steven\SIG\KaKao-Nexus\team-core\backend
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
# Completa obligatoriamente en team-core/backend/.env:
#   POSTGRES_PASSWORD, REDIS_PASSWORD, RABBITMQ_PASSWORD, INTERNAL_API_KEY, JWT_SECRET

# B) Levantar clúster de 4 contenedores (postgres-timescale, redis, rabbitmq, backend :4000)
docker compose --env-file .env -f docker-compose.dev.yml up -d --build

# (Opcional — Subsistema IoT real SecuGen bio-01 + EMQX 5.8 + simuladores + ingestion-svc)
# Revisa team-automation/README_IOT.md

# (Opcional — Observabilidad Grafana :3002 + Metabase :3001)
# cd c:\Users\Usuario\Desktop\Steven\SIG\KaKao-Nexus\team-automation\ops
# docker compose --profile observability --profile bi up -d
```

```powershell
# C) En otra terminal PowerShell: levantar Frontend Web (:3000)
cd c:\Users\Usuario\Desktop\Steven\SIG\KaKao-Nexus\team-core\web
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm install
npm run dev
# Abre http://localhost:3000, /lote/QR-DEMO-CONC-001 (público) o /presentation
```

## 3. Simulación en Vivo IoT / Biometría (`x-internal-api-key`)

> **Importante — Tres errores frecuentes en Windows PowerShell 5.1:**
> 1. **Dónde ejecutarlos:** estos comandos van en una terminal de **PowerShell**, **NO** en la consola JavaScript del navegador (`F12`).
> 2. **Error `401 Clave interna inválida`:** lee siempre la clave real desde `team-core\backend\.env` para no usar una clave desactualizada.
> 3. **Símbolos `` en tildes (`ó`, `é`) y `°C`:** Windows PowerShell 5.1 envía `-Body` en Latin-1 por defecto. Usa siempre `charset=utf-8` y `[System.Text.Encoding]::UTF8.GetBytes(...)` como se muestra abajo.

```powershell
# Lee automáticamente tu INTERNAL_API_KEY real desde team-core/backend/.env
$envLine = Select-String -Path 'c:\Users\Usuario\Desktop\Steven\SIG\KaKao-Nexus\team-core\backend\.env' -Pattern '^INTERNAL_API_KEY=(.+)$'
$apiKey = $envLine.Matches[0].Groups[1].Value.Trim()
$hdr = @{
  'x-internal-api-key' = $apiKey
  'Content-Type'       = 'application/json; charset=utf-8'
}
$now = (Get-Date).ToUniversalTime().ToString('o')

function Send-IotJson($uri, $obj) {
  $utf8Body = [System.Text.Encoding]::UTF8.GetBytes(($obj | ConvertTo-Json))
  Invoke-RestMethod -Method Post -Uri $uri -Headers $hdr -Body $utf8Body
}

# 1) Push de telemetría en vivo al Digital Twin 2D/3D
Send-IotJson 'http://localhost:4000/api/v1/internal/iot/telemetry-push' @{
  event = 'telemetry.updated'; site_id = 'SEDE-MCH'; warehouse_id = 'BOD-MCH-A'; device_id = 'env-01'
  temperature_c = 20.4; humidity_pct = 58.1; is_late = $false; timestamp = $now
}

# 2) Excursión térmica R-CLIM-01 (cuarentena automática con tildes/°C correctos en UTF-8)
Send-IotJson 'http://localhost:4000/api/v1/internal/iot/quarantine' @{
  message_id = [guid]::NewGuid().ToString(); rule_code = 'R-CLIM-01'; device_id = 'env-01'
  site_id = 'SEDE-MCH'; warehouse_id = 'BOD-MCH-A'; temperature_c = 28.5; humidity_pct = 72.0
  reason = 'Excursión térmica sostenida > 22 °C'; timestamp = $now
}

# 3) 3 huellas fallidas R-BIO-02 (bloqueo preventivo de despacho en BOD-MCH-A)
Send-IotJson 'http://localhost:4000/api/v1/internal/biometric/access' @{
  message_id = [guid]::NewGuid().ToString(); device_id = 'bio-01'; site_id = 'SEDE-MCH'
  warehouse_id = 'BOD-MCH-A'; event_type = 'FINGERPRINT_DENIED'; employee_code = ''
  confidence = 12; consecutive_failures = 3; replayed = $false; timestamp = $now
}

# 4) Firma biométrica física R-BIO-03 sobre APR-2027-0042 (Valeria Mendoza GG)
$bytes = [System.Text.Encoding]::UTF8.GetBytes('AUREA-BIO01-EMP-GER-001-DEMO-TEMPLATE')
$hash = 'sha256:' + ([System.BitConverter]::ToString(([System.Security.Cryptography.SHA256]::Create()).ComputeHash($bytes))).Replace('-', '').ToLower()
Send-IotJson 'http://localhost:4000/api/v1/internal/approvals/biometric-sign' @{
  message_id = [guid]::NewGuid().ToString(); device_id = 'bio-01'; site_id = 'SEDE-MCH'
  warehouse_id = 'BOD-MCH-A'; approval_id = 'APR-2027-0042'; employee_code = 'EMP-GER-001'
  template_hash = $hash; confidence = 94; timestamp = $now
}
```

> **Tip:** Si ya se guardó una nota de cuarentena con símbolos `` por haberla enviado sin UTF-8, entra como `admin@aureakakao.ec` a `/chaos` y pulsa **Reset Demo (1 clic)** para limpiar `QR-DEMO-CONC-001`, y vuelve a enviar el comando `quarantine` usando `Send-IotJson`.

## 4. Cuentas Demo (`seed.ts`, clave común: `KakaoNexusDemo2026!`)
- `admin@aureakakao.ec` (`SUPER_ADMIN`, Global)
- `gerencia@aureakakao.ec` (`GERENTE_GENERAL`, Global, huella `EMP-GER-001`)
- `gerente.mch@aureakakao.ec` (`GERENTE_SEDE`, `SEDE-MCH`, creador de `OC-2027-0042`)
- `gerente.uio@aureakakao.ec` (`GERENTE_SEDE`, `SEDE-UIO`, prueba cross-sede `403`)
- `bodega.mch@aureakakao.ec` (`OPERADOR_BODEGA`, `SEDE-MCH`)
- `ventas.mch@aureakakao.ec` (`VENDEDOR_CRM`, `SEDE-MCH`)
- `auditor@aureakakao.ec` (`AUDITOR`, Global solo lectura)
