param(
    [string]$BackendPath = (Join-Path (Split-Path $PSScriptRoot -Parent) 'matchmaker-backend'),
    [string]$RuntimePath = (Join-Path $env:USERPROFILE 'Documents\Codex\matchmaker-runtime')
)
$ErrorActionPreference = 'Stop'
$BackendPath = (Resolve-Path -LiteralPath $BackendPath).Path
$RuntimePath = (Resolve-Path -LiteralPath $RuntimePath).Path

function Test-Health([string]$Url) {
    try { return (Invoke-WebRequest -UseBasicParsing -Uri $Url -TimeoutSec 3).StatusCode -eq 200 }
    catch { return $false }
}
function Wait-Health([string]$Url) {
    for ($attempt = 0; $attempt -lt 30; $attempt++) {
        if (Test-Health $Url) { return }
        Start-Sleep -Seconds 1
    }
    throw "Service did not become ready: $Url. Check logs in $RuntimePath"
}

$python = Join-Path $BackendPath '.venv\Scripts\python.exe'
$core = Join-Path $BackendPath 'core-api'
if (!(Test-Path -LiteralPath $python)) { throw 'Create backend .venv and install requirements first; see docs/local-start.md.' }
if (!(Test-Health 'http://127.0.0.1:8000/health')) {
    Push-Location $core
    try {
        & $python -m app.cli bootstrap
        if ($LASTEXITCODE -ne 0) { throw 'Backend migrations failed. Existing data was not reset.' }
    } finally { Pop-Location }
    Start-Process -FilePath $python -ArgumentList '-m','uvicorn','app.main:app','--host','127.0.0.1','--port','8000' `
        -WorkingDirectory $core -WindowStyle Hidden `
        -RedirectStandardOutput (Join-Path $RuntimePath 'api.out.log') -RedirectStandardError (Join-Path $RuntimePath 'api.err.log')
    Wait-Health 'http://127.0.0.1:8000/health'
}

if (!(Test-Health 'http://127.0.0.1:3000/health')) {
    $config = Get-Content -LiteralPath (Join-Path $RuntimePath 'chat-local.json') -Raw | ConvertFrom-Json
    $pgBin = Join-Path $RuntimePath 'pgsql\bin'
    & (Join-Path $pgBin 'pg_isready.exe') -h 127.0.0.1 -p 5433 -q
    if ($LASTEXITCODE -ne 0) {
        $pgArgs = @('-D', ('"' + (Join-Path $RuntimePath 'pgdata') + '"'), '-l', ('"' + (Join-Path $RuntimePath 'postgres.log') + '"'), '-o', '"-p 5433 -h 127.0.0.1"', '-w', 'start')
        $starter = Start-Process -FilePath (Join-Path $pgBin 'pg_ctl.exe') -ArgumentList $pgArgs -WindowStyle Hidden -PassThru
        # Wait for pg_ctl itself, not its long-lived PostgreSQL child process.
        $starter.WaitForExit()
        if ($starter.ExitCode -ne 0) { throw 'PostgreSQL failed to start; check postgres.log.' }
    }
    $node = Get-ChildItem -LiteralPath $RuntimePath -Directory -Filter 'node-*-win-x64' |
        Sort-Object Name -Descending | Select-Object -First 1
    if (!$node) { throw 'Node.js runtime was not found; see docs/local-start.md.' }
    $env:CHAT_DATABASE_URL = "postgresql://matchmaker:$($config.password)@127.0.0.1:5433/matchmaker_chat"
    $env:MATCHMAKER_API_URL = 'http://127.0.0.1:8000'
    $env:CHAT_PORT = '3000'
    try {
        Start-Process -FilePath (Join-Path $node.FullName 'node.exe') -ArgumentList 'dist/bootstrap.js' `
            -WorkingDirectory (Join-Path $BackendPath 'chat-service') -WindowStyle Hidden `
            -RedirectStandardOutput (Join-Path $RuntimePath 'chat.out.log') -RedirectStandardError (Join-Path $RuntimePath 'chat.err.log')
    } finally { Remove-Item Env:CHAT_DATABASE_URL }
    Wait-Health 'http://127.0.0.1:3000/health'
}

$adb = Join-Path $env:LOCALAPPDATA 'Android\Sdk\platform-tools\adb.exe'
if (Test-Path -LiteralPath $adb) {
    $devices = & $adb devices
    foreach ($line in $devices) {
        if ($line -match '^(\S+)\s+device$') {
            & $adb -s $Matches[1] reverse tcp:8000 tcp:8000
            & $adb -s $Matches[1] reverse tcp:3000 tcp:3000
        }
    }
}
Write-Host 'API ready: http://127.0.0.1:8000/health'
Write-Host 'Chat ready: http://127.0.0.1:3000/health'
Write-Host 'Run androidApp in Android Studio. Services continue running after this terminal is closed.'
