<#
.SYNOPSIS
  Genera `bootstrap_users.json` y certificados TLS locales (`certs/`) para EMQX 5.8
  leyendo credenciales desde `team-automation/emqx/.env` (cero secretos en Git).
#>
param(
  [string]$EnvFile = ""
)

$ErrorActionPreference = 'Stop'

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$emqxDir = Split-Path -Parent $scriptDir
if (-not $EnvFile) {
  $EnvFile = Join-Path $emqxDir '.env'
}

if (-not (Test-Path $EnvFile)) {
  Write-Error "No existe $EnvFile. Copia primero .env.example a .env y define contraseñas seguras."
  exit 1
}

# Parsear archivo .env
$vars = @{}
foreach ($line in Get-Content $EnvFile) {
  $trimmed = $line.Trim()
  if (-not $trimmed -or $trimmed.StartsWith('#')) { continue }
  $eqIdx = $trimmed.IndexOf('=')
  if ($eqIdx -gt 0) {
    $k = $trimmed.Substring(0, $eqIdx).Trim()
    $v = $trimmed.Substring($eqIdx + 1).Trim().Trim('"').Trim("'")
    $vars[$k] = $v
  }
}

$requiredKeys = @(
  'MQTT_INGESTION_PASSWORD',
  'MQTT_DEVICE_BIO01_PASSWORD',
  'MQTT_DEVICE_ENV01_PASSWORD',
  'MQTT_DEVICE_ENV02_PASSWORD',
  'MQTT_DEVICE_ENV03_PASSWORD',
  'MQTT_DEVICE_DOOR01_PASSWORD',
  'MQTT_DEVICE_DOOR02_PASSWORD',
  'MQTT_DEVICE_STOCK01_PASSWORD'
)

foreach ($rk in $requiredKeys) {
  if (-not $vars.ContainsKey($rk) -or -not $vars[$rk] -or $vars[$rk].StartsWith('CHANGE_ME')) {
    Write-Error "Variable obligatoria '$rk' no definida o mantiene placeholder CHANGE_ME en $EnvFile."
    exit 1
  }
}

$users = @(
  @{ user_id = 'svc-ingestion'; password = $vars['MQTT_INGESTION_PASSWORD']; is_superuser = $false },
  @{ user_id = 'bio-01';        password = $vars['MQTT_DEVICE_BIO01_PASSWORD']; is_superuser = $false },
  @{ user_id = 'env-01';        password = $vars['MQTT_DEVICE_ENV01_PASSWORD']; is_superuser = $false },
  @{ user_id = 'env-02';        password = $vars['MQTT_DEVICE_ENV02_PASSWORD']; is_superuser = $false },
  @{ user_id = 'env-03';        password = $vars['MQTT_DEVICE_ENV03_PASSWORD']; is_superuser = $false },
  @{ user_id = 'door-01';       password = $vars['MQTT_DEVICE_DOOR01_PASSWORD']; is_superuser = $false },
  @{ user_id = 'door-02';       password = $vars['MQTT_DEVICE_DOOR02_PASSWORD']; is_superuser = $false },
  @{ user_id = 'stock-01';      password = $vars['MQTT_DEVICE_STOCK01_PASSWORD']; is_superuser = $false }
)

$bootstrapPath = Join-Path $emqxDir 'bootstrap_users.json'
$json = $users | ConvertTo-Json -Depth 3
[System.IO.File]::WriteAllText($bootstrapPath, $json, [System.Text.UTF8Encoding]::new($false))
Write-Host "Generado: $bootstrapPath ($($users.Count) cuentas MQTT de minimo privilegio)"

# Certificados TLS MQTTS (puerto 8883)
$certsDir = Join-Path $emqxDir 'certs'
New-Item -ItemType Directory -Force -Path $certsDir | Out-Null
$caCrt = Join-Path $certsDir 'ca.crt'
$srvCrt = Join-Path $certsDir 'server.crt'
$srvKey = Join-Path $certsDir 'server.key'

if ((Test-Path $caCrt) -and (Test-Path $srvCrt) -and (Test-Path $srvKey)) {
  Write-Host "Certificados TLS ya existen en $certsDir (se conservan)."
  exit 0
}

$san = if ($vars.ContainsKey('MQTTS_EXTRA_SAN') -and $vars['MQTTS_EXTRA_SAN']) {
  $vars['MQTTS_EXTRA_SAN']
} else {
  'DNS:localhost,DNS:emqx,IP:127.0.0.1'
}

$openssl = Get-Command openssl -ErrorAction SilentlyContinue
if (-not $openssl) {
  $gitOpenssl = 'C:\Program Files\Git\usr\bin\openssl.exe'
  if (Test-Path $gitOpenssl) {
    $openssl = Get-Command $gitOpenssl
  }
}

if (-not $openssl) {
  Write-Error "No se encontro openssl en PATH ni en Git for Windows. Instala OpenSSL o ejecuta scripts/bootstrap-emqx.sh en WSL/Linux."
  exit 1
}

$caKey = Join-Path $certsDir 'ca.key'
$srvCsr = Join-Path $certsDir 'server.csr'
$extFile = Join-Path $certsDir 'san.ext'
[System.IO.File]::WriteAllText($extFile, "subjectAltName=$san`n", [System.Text.UTF8Encoding]::new($false))

& $openssl.Source req -x509 -newkey rsa:2048 -nodes -keyout $caKey -out $caCrt -days 365 -subj "/CN=KakaoNexus-Local-CA/O=AureaKakao"
& $openssl.Source req -newkey rsa:2048 -nodes -keyout $srvKey -out $srvCsr -subj "/CN=emqx/O=AureaKakao"
& $openssl.Source x509 -req -in $srvCsr -CA $caCrt -CAkey $caKey -CAcreateserial -out $srvCrt -days 365 -extfile $extFile
Remove-Item -Force $srvCsr, $extFile -ErrorAction SilentlyContinue

Write-Host "Certificados MQTTS generados en $certsDir (SAN: $san)"
