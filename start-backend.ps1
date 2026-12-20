param(
    [string]$BackendPath = (Join-Path (Split-Path $PSScriptRoot -Parent) 'matchmaker-backend'),
    [string]$RuntimePath = $env:MATCHMAKER_RUNTIME,
    [switch]$Restart,
    [switch]$SkipAndroid
)
$ErrorActionPreference = 'Stop'
$BackendPath = (Resolve-Path -LiteralPath $BackendPath).Path
if (!$RuntimePath) {
    $runtimeFile = Join-Path $PSScriptRoot 'runtime-path.local'
    $RuntimePath = if (Test-Path -LiteralPath $runtimeFile -PathType Leaf) {
        (Get-Content -LiteralPath $runtimeFile -Raw).Trim()
    } else {
        Join-Path $env:LOCALAPPDATA 'Matchmaker\runtime'
    }
}
if (!(Test-Path -LiteralPath $RuntimePath -PathType Container)) {
    throw 'Runtime directory not found. Pass -RuntimePath pointing to the prepared Node.js and PostgreSQL folder. See ios/docs/local-start.md.'
}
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
if (!(Test-Path -LiteralPath $python)) { throw 'Create backend .venv and install requirements first; see ios/docs/local-start.md.' }
$node = Get-ChildItem -LiteralPath $RuntimePath -Directory -Filter 'node-*-win-x64' |
    Sort-Object Name -Descending | Select-Object -First 1
if (!$node) { throw 'Node.js runtime was not found; see ios/docs/local-start.md.' }
$nodeExe = Join-Path $node.FullName 'node.exe'
if ($Restart) {
    foreach ($port in @(8000, 3000)) {
        $listeners = Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue
        foreach ($processId in @($listeners.OwningProcess | Select-Object -Unique)) {
            if (!$processId) { continue }
            $serviceProcess = Get-CimInstance Win32_Process -Filter "ProcessId=$processId"
            $knownApi = $port -eq 8000 -and $serviceProcess.CommandLine.Contains($python) -and $serviceProcess.CommandLine -match 'uvicorn\s+app.main:app'
            $knownChat = $port -eq 3000 -and $serviceProcess.ExecutablePath -eq $nodeExe -and $serviceProcess.CommandLine -match 'dist[/\\]bootstrap.js'
            if (!$knownApi -and !$knownChat) { throw "Port $port is owned by an unfamiliar process ($processId). It was not stopped." }
            Stop-Process -Id $processId -Force
        }
    }
}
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
    Push-Location (Join-Path $BackendPath 'chat-service')
    try {
        & $nodeExe 'node_modules/typescript/bin/tsc' '-p' 'tsconfig.json'
        if ($LASTEXITCODE -ne 0) { throw 'Chat build failed; run npm ci in chat-service and retry.' }
        & $nodeExe 'scripts/copy-migrations.mjs'
        if ($LASTEXITCODE -ne 0) { throw 'Chat migrations could not be copied.' }
    } finally { Pop-Location }
    $env:CHAT_DATABASE_URL = "postgresql://matchmaker:$($config.password)@127.0.0.1:5433/matchmaker_chat"
    $env:MATCHMAKER_API_URL = 'http://127.0.0.1:8000'
    $env:CHAT_PORT = '3000'
    try {
        Start-Process -FilePath $nodeExe -ArgumentList 'dist/bootstrap.js' `
            -WorkingDirectory (Join-Path $BackendPath 'chat-service') -WindowStyle Hidden `
            -RedirectStandardOutput (Join-Path $RuntimePath 'chat.out.log') -RedirectStandardError (Join-Path $RuntimePath 'chat.err.log')
    } finally { Remove-Item Env:CHAT_DATABASE_URL }
    Wait-Health 'http://127.0.0.1:3000/health'
}

$adb = Join-Path $env:LOCALAPPDATA 'Android\Sdk\platform-tools\adb.exe'
if (!$SkipAndroid -and (Test-Path -LiteralPath $adb)) {
    $devices = & $adb devices
    if ($LASTEXITCODE -ne 0) { throw 'API and chat are running, but ADB failed. Restart ADB or cold boot the emulator; see ios/docs/local-start.md.' }
    $connected = 0
    foreach ($line in $devices) {
        if ($line -match '^(\S+)\s+device$') {
            $serial = $Matches[1]
            & $adb -s $serial reverse tcp:8000 tcp:8000
            if ($LASTEXITCODE -ne 0) { throw "Failed to connect API to $serial" }
            & $adb -s $serial reverse tcp:3000 tcp:3000
            if ($LASTEXITCODE -ne 0) { throw "Failed to connect chat to $serial" }
            $connected += 1
        }
    }
    if ($connected -eq 0) { Write-Warning 'No Android device is ready. Start the emulator, then run this script again.' }
}
Write-Host 'API ready: http://127.0.0.1:8000/health'
Write-Host 'Chat ready: http://127.0.0.1:3000/health'
Write-Host 'Run androidApp in Android Studio. Services continue running after this terminal is closed.'
