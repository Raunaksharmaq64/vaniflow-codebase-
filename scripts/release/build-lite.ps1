# Build VaaniFlow Lite NSIS installer (requires PyInstaller standalone backend first)
$ErrorActionPreference = 'Stop'
& (Join-Path $PSScriptRoot 'preflight.ps1')

$sidecar = Join-Path $PSScriptRoot '..\..\desktop\src-tauri\binaries\vaaniflow-backend-x86_64-pc-windows-msvc.exe'
if (-not (Test-Path $sidecar)) {
    Write-Error "BLOCKED: Standalone backend sidecar not found at $sidecar. Approve & run build-backend.ps1 first."
    exit 2
}

$env:RUSTUP_HOME = if ($env:RUSTUP_HOME) { $env:RUSTUP_HOME } else { 'D:\DevCache\rustup' }
$env:CARGO_HOME = if ($env:CARGO_HOME) { $env:CARGO_HOME } else { 'D:\DevCache\cargo' }
$env:CARGO_TARGET_DIR = if ($env:CARGO_TARGET_DIR) { $env:CARGO_TARGET_DIR } else { 'D:\DevCache\vaaniflow-target' }

Push-Location (Join-Path $PSScriptRoot '..\..\desktop')
try {
    npm run build
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    npx tauri build --bundles nsis --config src-tauri\tauri.lite.conf.json -- --jobs 2
    exit $LASTEXITCODE
} finally {
    Pop-Location
}
