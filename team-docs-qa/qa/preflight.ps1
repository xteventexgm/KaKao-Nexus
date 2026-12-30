# Read-only: local tools and optionally public health endpoints of authorized demo.
[CmdletBinding()]
param(
  [switch]$CheckDemo,
  [string]$WebUrl,
  [string]$ApiUrl,
  [switch]$ConfirmDemo
)
$ErrorActionPreference = 'Stop'
$rows = @()
function Add-Check($name, $status, $detail) {
  $script:rows += [pscustomobject]@{ Check=$name; Estado=$status; Detalle=$detail }
}
foreach ($tool in @('git','node','npm','python','k6','docker','winget')) {
  $cmd = Get-Command $tool -ErrorAction SilentlyContinue
  if ($cmd) { Add-Check $tool 'DETECTADO' 'Disponible en PATH o alias' }
  elseif ($tool -eq 'k6' -and (Test-Path (Join-Path $env:ProgramFiles 'k6/k6.exe'))) {
    Add-Check $tool 'INSTALADO' 'Ejecutable instalado; abrir terminal nueva para refrescar PATH'
  }
  else { Add-Check $tool 'NO_DETECTADO' 'No localizado en esta sesion' }
}
if (Get-Command node -ErrorAction SilentlyContinue) {
  $v = & node --version
  $major = [int]($v.TrimStart('v').Split('.')[0])
  if ($major -ge 24) { Add-Check 'Node para QA' 'OK_LOCAL' $v }
  else { Add-Check 'Node para QA' 'REVISAR' $v }
}
$e2e = Join-Path $PSScriptRoot 'e2e-playwright'
if (Test-Path (Join-Path $e2e 'node_modules/@playwright/test/package.json')) {
  Push-Location $e2e
  try {
    # Use the installed CLI only: no npx auto-install or execution of E2E.
    & node 'node_modules/@playwright/test/cli.js' test --list
    if ($LASTEXITCODE -eq 0) { Add-Check 'Playwright' 'LISTADO_OK' 'CLI y descubrimiento de pruebas; no ejecucion' }
    else { Add-Check 'Playwright' 'REVISAR' 'Fallo listado' }
  } finally { Pop-Location }
} else { Add-Check 'Playwright' 'PENDIENTE' 'Instalar dependencia y navegador por separado' }
if (-not $CheckDemo) {
  Add-Check 'Conectividad' 'NO_EJECUTADO' 'Sin solicitud ni URL de ambiente demo'
} else {
  if (-not $ConfirmDemo) { throw 'Requiere -ConfirmDemo tras recibir autorizacion del lider.' }
  function HealthUrl([string]$value,[string]$suffix) {
    $u = $null
    if (-not [uri]::TryCreate($value,[UriKind]::Absolute,[ref]$u) -or
        $u.Scheme -notin @('http','https') -or $u.UserInfo -or $u.Query -or $u.Fragment) {
      throw 'URL sin credenciales, query ni fragmento requerida.'
    }
    return ($u.AbsoluteUri.TrimEnd('/') + $suffix)
  }
  if (-not $ApiUrl.TrimEnd('/').EndsWith('/api/v1')) { throw 'ApiUrl debe terminar en /api/v1.' }
  $targets = [ordered]@{
    'Health web' = (HealthUrl $WebUrl '/api/health')
    'Ready API' = (HealthUrl $ApiUrl '/health/ready')
  }
  foreach ($item in $targets.GetEnumerator()) {
    try {
      $response = Invoke-WebRequest -Uri $item.Value -Method Get -UseBasicParsing -TimeoutSec 10 -MaximumRedirection 0
      if ($response.StatusCode -eq 200) { Add-Check $item.Key 'HTTP_200' 'Confirmar semantica del health con responsable' }
      else { Add-Check $item.Key 'REVISAR' ('HTTP '+$response.StatusCode) }
    } catch { Add-Check $item.Key 'BLOQUEADO' 'Sin respuesta HTTP 200. Revisar acceso, TLS, red y estado con el anfitrion.' }
  }
}
$rows | Format-Table -AutoSize
Write-Host 'Este inventario no valida funcionalidad, hardware, seguridad ni disponibilidad del sistema integrado.'
