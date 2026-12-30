<#
.SYNOPSIS
  Extrae los binarios x64 oficiales del SecuGen FDx SDK Pro for Windows
  hacia team-automation/iot-biometric-device/sdk/x64/ (ignorado por Git).
.PARAMETER ZipPath
  Ruta al archivo FDx_SDK_Pro_Windows_*.zip descargado de SecuGen.
#>
param(
  [string]$ZipPath = "$env:USERPROFILE\Downloads\FDx_SDK_Pro_Windows_v4.3.1_J1.21.zip"
)

$ErrorActionPreference = 'Stop'

if (-not (Test-Path $ZipPath)) {
  Write-Error "No se encontro el SDK ZIP en: $ZipPath. Descarga FDx SDK Pro for Windows desde SecuGen y pasa -ZipPath <ruta>."
  exit 1
}

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$deviceRoot = Split-Path -Parent $scriptDir
$targetDir = Join-Path $deviceRoot 'sdk\x64'
New-Item -ItemType Directory -Force -Path $targetDir | Out-Null

Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::OpenRead($ZipPath)

try {
  $wantedPatterns = @(
    'FDx SDK Pro for Windows[^/]*/bin/x64/sgfplib\.dll$',
    'FDx SDK Pro for Windows[^/]*/bin/x64/sgfpamx\.dll$',
    'FDx SDK Pro for Windows[^/]*/bin/x64/sgwsqlib\.dll$',
    'FDx SDK Pro for Windows[^/]*/bin/x64/sgfdusdax64\.dll$',
    'FDx SDK Pro for Windows[^/]*/bin/x64/sgbledev\.dll$',
    'FDx SDK Pro for Windows[^/]*/DotNET/Bin/x64/SecuGen\.FDxSDKPro\.DotNet\.Windows\.dll$'
  )

  $extracted = 0
  foreach ($entry in $zip.Entries) {
    foreach ($pat in $wantedPatterns) {
      if ($entry.FullName -match $pat) {
        $destFile = Join-Path $targetDir $entry.Name
        [System.IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $destFile, $true)
        Write-Host "Extraido: $($entry.Name) -> $destFile"
        $extracted++
      }
    }
  }

  if ($extracted -lt 4) {
    Write-Error "Solo se extrajeron $extracted DLLs. Verifica la estructura del ZIP del SDK."
    exit 1
  }

  Write-Host "`nSDK SecuGen x64 listo ($extracted DLLs en $targetDir)."
}
finally {
  $zip.Dispose()
}
