# Build VaaniFlow Complete Offline NSIS installer (bundles Small + Hinglish Swift)
$ErrorActionPreference = 'Stop'
& (Join-Path $PSScriptRoot 'preflight.ps1')

$sidecar = Join-Path $PSScriptRoot '..\..\desktop\src-tauri\binaries\vaaniflow-backend-x86_64-pc-windows-msvc.exe'
if (-not (Test-Path $sidecar)) {
    Write-Error "BLOCKED: Standalone backend sidecar not found at $sidecar. Approve & run build-backend.ps1 first."
    exit 2
}

$dataDir = if ($env:VAANIFLOW_DATA_DIR) { $env:VAANIFLOW_DATA_DIR } else { Join-Path $env:LOCALAPPDATA 'VaaniFlow' }
foreach ($m in @('small', 'hinglish-swift')) {
    $src = Join-Path $dataDir "models\$m"
    $dst = Join-Path $PSScriptRoot "..\..\desktop\src-tauri\resources\models\$m"
    if (-not (Test-Path (Join-Path $src 'model.bin'))) {
        Write-Error "Missing required offline model '$m' at $src"
        exit 3
    }
    New-Item -ItemType Directory -Force -Path $dst | Out-Null
    Copy-Item -Path "$src\*" -Destination $dst -Recurse -Force
}

$env:RUSTUP_HOME = if ($env:RUSTUP_HOME) { $env:RUSTUP_HOME } else { 'D:\DevCache\rustup' }
$env:CARGO_HOME = if ($env:CARGO_HOME) { $env:CARGO_HOME } else { 'D:\DevCache\cargo' }
$env:CARGO_TARGET_DIR = if ($env:CARGO_TARGET_DIR) { $env:CARGO_TARGET_DIR } else { 'D:\DevCache\vaaniflow-target' }

Push-Location (Join-Path $PSScriptRoot '..\..\desktop')
try {
    npm run build
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    npx tauri build --bundles nsis --config src-tauri\tauri.offline.conf.json -- --jobs 2
    exit $LASTEXITCODE
} finally {
    Pop-Location
}
