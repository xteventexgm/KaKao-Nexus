param([Parameter(Mandatory=$true)][ValidateSet('FIXTURE_DEMO_AUTORIZADO')][string]$Confirm, [ValidateSet('34fbf16','c6f2361')][string]$Target='34fbf16')
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$docker = 'C:\Program Files\Docker\Docker\resources\bin\docker.exe'
$container = "kakao-qa-$Target-postgres"
$expectedPort = if ($Target -eq 'c6f2361') { '127.0.0.1:15434' } else { '127.0.0.1:15432' }
$db = 'kakao_nexus'
$user = 'kakao_app'
$run = [Guid]::NewGuid().ToString('N')
$tempDb = "kakao_qa_restore_$run"
$dump = "/tmp/kakao_qa_restore_$run.dump"
$reportFile = Join-Path (Join-Path $PSScriptRoot '../evidence') "QA-10-local-restore-$run.json"
$report = [ordered]@{runId=$run; timestamp=(Get-Date).ToString('o'); backendCommit=$Target; scope='local demo only, same PostgreSQL instance, independent temporary database'; sourceContainer=$container; sourceDb=$db; temporaryDb=$tempDb; result='BLOCKED'; stages=@(); dumpBytes=$null; dumpSha256=$null; sourceBefore=$null; restored=$null; sourceAfter=$null; checks=$null; cleanup=@()}
$created = $false
$dumpAttempted = $false
$stage = 'preflight'
function Invoke-Docker {
    param([string[]]$ArgsList)
    $output = & $docker @ArgsList
    if ($LASTEXITCODE -ne 0) { throw "Docker command failed, exit $LASTEXITCODE" }
    return $output
}
function Add-Stage($Name) {
    $report.stages += [ordered]@{name=$Name; status='PASS'; time=(Get-Date).ToString('o')}
    Write-Host "[PASS] $Name"
}
function Query($Database,$Sql) {
    return (Invoke-Docker @('exec',$container,'psql','-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-U',$user,'-d',$Database,'-c',$Sql)) -join "`n"
}
function Snapshot($Database) {
    $list = @(Invoke-Docker @('exec',$container,'psql','-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-U',$user,'-d',$Database,'-c',"SELECT format('%I.%I', schemaname, tablename) FROM pg_tables WHERE schemaname IN ('public','iot','analytics') ORDER BY schemaname,tablename;"))
    $counts = [ordered]@{}
    foreach ($table in $list) {
        if ($table -notmatch '^(public|iot|analytics)\.[a-zA-Z0-9_]+$') { throw 'Unexpected table name; stop' }
        $counts[$table] = [long](Query $Database "SELECT count(*) FROM $table;")
    }
    $schema = @(Invoke-Docker @('exec',$container,'psql','-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-U',$user,'-d',$Database,'-c',"SELECT schema_name FROM information_schema.schemata WHERE schema_name IN ('public','iot','analytics') ORDER BY schema_name;"))
    $extensions = @(Invoke-Docker @('exec',$container,'psql','-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-U',$user,'-d',$Database,'-c',"SELECT extname || ':' || extversion FROM pg_extension WHERE extname IN ('timescaledb','pgcrypto') ORDER BY extname;"))
    $metrics = Query $Database @"
SELECT json_build_object(
 'salesCount',(SELECT count(*) FROM public.sales_orders),
 'salesAmount',(SELECT coalesce(sum(total_amount),0) FROM public.sales_orders),
 'stockUnits',(SELECT coalesce(sum(qty_on_hand),0) FROM public.inventory_stocks),
 'movementsDelta',(SELECT coalesce(sum(qty_delta),0) FROM public.stock_movements),
 'invoices',(SELECT count(*) FROM public.invoices),
 'auditRecords',(SELECT count(*) FROM public.audit_logs),
 'pendingApprovals',(SELECT count(*) FROM public.approval_requests WHERE status='PENDIENTE')
);
"@
    return [ordered]@{schemas=$schema; extensions=$extensions; tables=$counts; metrics=($metrics|ConvertFrom-Json)}
}
try {
    if (!(Test-Path -LiteralPath $docker)) { throw 'Docker CLI not found' }
    if ((Invoke-Docker @('inspect','--format','{{.Name}}',$container)) -ne "/$container") { throw 'Container mismatch' }
    if ((Invoke-Docker @('inspect','--format','{{.State.Health.Status}}',$container)) -ne 'healthy') { throw 'PostgreSQL not healthy' }
    if ((Invoke-Docker @('port',$container,'5432/tcp')) -ne $expectedPort) { throw 'Expected local QA port not found; stop' }
    if ((Invoke-Docker @('exec',$container,'printenv','POSTGRES_DB')) -ne $db -or (Invoke-Docker @('exec',$container,'printenv','POSTGRES_USER')) -ne $user) { throw 'Unexpected database or user; stop' }
    if ((Query $db 'SELECT current_database();') -ne $db) { throw 'Database mismatch' }
    if ($tempDb -notmatch '^kakao_qa_restore_[a-f0-9]{32}$' -or $tempDb -eq $db) { throw 'Invalid generated temporary database' }
    if ((Query 'postgres' "SELECT count(*) FROM pg_database WHERE datname='$tempDb';") -ne '0') { throw 'Temporary database already exists' }
    Add-Stage $stage
    $report.result='FAIL'
    $stage='snapshot-source-before'
    $report.sourceBefore=Snapshot $db
    if ($report.sourceBefore.tables.Count -lt 10) { throw 'Source does not contain expected base tables' }
    if ($Target -eq 'c6f2361') {
        if (-not $report.sourceBefore.tables.Contains('iot.telemetry_climate') -or $report.sourceBefore.tables['iot.telemetry_climate'] -lt 1) { throw 'Integrated source requires populated IoT climate telemetry; stop' }
        if (-not ($report.sourceBefore.schemas -contains 'analytics')) { throw 'Analytics schema missing; stop' }
    }
    Add-Stage $stage
    $stage='pg-dump'
    $dumpAttempted=$true
    Invoke-Docker @('exec',$container,'pg_dump','-U',$user,'-d',$db,'-Fc','--no-owner','--no-privileges','-f',$dump) | Out-Null
    $report.dumpBytes=[long](Invoke-Docker @('exec',$container,'stat','-c','%s',$dump))
    if($report.dumpBytes -le 0){throw 'Empty dump'}
    $report.dumpSha256=((Invoke-Docker @('exec',$container,'sha256sum',$dump)) -split '\s+')[0]
    if($report.dumpSha256 -notmatch '^[a-f0-9]{64}$'){throw 'Invalid dump hash'}
    Add-Stage $stage
    $stage='create-temporary-db'
    Invoke-Docker @('exec',$container,'createdb','-U',$user,'-T','template0',$tempDb) | Out-Null
    $created=$true
    Add-Stage $stage
    if ($report.sourceBefore.extensions -match '^timescaledb:') {
        $stage='timescaledb-pre-restore'
        Query $tempDb 'CREATE EXTENSION IF NOT EXISTS timescaledb; SELECT timescaledb_pre_restore();' | Out-Null
        Add-Stage $stage
    }
    $stage='pg-restore'
    Invoke-Docker @('exec',$container,'pg_restore','-U',$user,'-d',$tempDb,'--exit-on-error','--no-owner','--no-privileges',$dump) | Out-Null
    Add-Stage $stage
    if ($report.sourceBefore.extensions -match '^timescaledb:') {
        $stage='timescaledb-post-restore'
        Query $tempDb 'SELECT timescaledb_post_restore();' | Out-Null
        Add-Stage $stage
    }
    $stage='verify-source-and-restored'
    $report.restored=Snapshot $tempDb
    $report.sourceAfter=Snapshot $db
    $checks=[ordered]@{
        sourceStable=(($report.sourceBefore|ConvertTo-Json -Depth 8 -Compress) -ceq ($report.sourceAfter|ConvertTo-Json -Depth 8 -Compress))
        schemasMatch=(($report.sourceBefore.schemas -join ',') -ceq ($report.restored.schemas -join ','))
        extensionsMatch=(($report.sourceBefore.extensions -join ',') -ceq ($report.restored.extensions -join ','))
        tableCountsMatch=(($report.sourceBefore.tables|ConvertTo-Json -Depth 8 -Compress) -ceq ($report.restored.tables|ConvertTo-Json -Depth 8 -Compress))
        businessAggregatesMatch=(($report.sourceBefore.metrics|ConvertTo-Json -Depth 8 -Compress) -ceq ($report.restored.metrics|ConvertTo-Json -Depth 8 -Compress))
    }
    $report.checks=$checks
    if ($checks.Values -contains $false) { throw 'One or more comparisons failed or source changed during dump' }
    Add-Stage $stage
    $report.result='PASS'
} catch {
    $report.stages += [ordered]@{name=$stage;status='FAIL';time=(Get-Date).ToString('o');error=$_.Exception.Message}
    Write-Host "[FAIL] $stage : $($_.Exception.Message)"
} finally {
    if ($created -and $tempDb -match '^kakao_qa_restore_[a-f0-9]{32}$' -and $tempDb -ne $db) {
        try {
            Invoke-Docker @('exec',$container,'dropdb','-U',$user,$tempDb) | Out-Null
            $report.cleanup += [ordered]@{temporaryDatabase='removed';sourceDatabase=$db}
        } catch { $report.cleanup += [ordered]@{temporaryDatabase='cleanup failed';name=$tempDb}; if($report.result -eq 'PASS'){$report.result='FAIL'} }
    }
    if ($dumpAttempted -and $dump -match '^/tmp/kakao_qa_restore_[a-f0-9]{32}\.dump$') {
        try {
            Invoke-Docker @('exec',$container,'rm','-f','--',$dump) | Out-Null
            $report.cleanup += [ordered]@{temporaryDump='removed'}
        } catch { $report.cleanup += [ordered]@{temporaryDump='cleanup failed'}; if($report.result -eq 'PASS'){$report.result='FAIL'} }
    }
    $report.end=(Get-Date).ToString('o')
    $report|ConvertTo-Json -Depth 12 | Set-Content -LiteralPath $reportFile -Encoding UTF8
    Write-Host "RESULT: $($report.result)"
    Write-Host "Evidence: $reportFile"
}
if($report.result -ne 'PASS'){exit 1}