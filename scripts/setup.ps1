#requires -Version 5.1
<#
.SYNOPSIS
  Sets up Python virtual environment and desktop npm dependencies reproducibly.
  Safe to re-run; refuses to run if another npm process is active in this repo.
#>
[CmdletBinding()]
param(
    [switch]$SkipFrontend,
    [switch]$SkipBackend
)

$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $PSScriptRoot
$BackendDir = Join-Path $RepoRoot "backend"
$DesktopDir = Join-Path $RepoRoot "desktop"
$VenvDir = Join-Path $BackendDir ".venv"
$VenvPython = Join-Path $VenvDir "Scripts\python.exe"

if (-not $SkipBackend) {
    Write-Host "==> Setting up Python backend virtual environment..." -ForegroundColor Cyan
    if (-not (Test-Path $VenvPython)) {
        $sysPy = Get-Command python -ErrorAction SilentlyContinue
        if (-not $sysPy) {
            throw "Python 3.11+ not found. Install Python and re-run .\scripts\setup.ps1."
        }
        & python -m venv $VenvDir
        if ($LASTEXITCODE -ne 0) { throw "Failed to create Python virtual environment." }
    }
    Push-Location $BackendDir
    try {
        & $VenvPython -m pip install --upgrade pip --quiet
        & $VenvPython -m pip install -e ".[dev]"
        if ($LASTEXITCODE -ne 0) { throw "Backend dependency installation failed." }
    } finally {
        Pop-Location
    }
    Write-Host "Backend setup complete." -ForegroundColor Green
}

if (-not $SkipFrontend) {
    Write-Host "`n==> Setting up desktop frontend dependencies..." -ForegroundColor Cyan
    $activeNpm = Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction SilentlyContinue |
        Where-Object { $_.CommandLine -match "npm-cli\.js.*(install|ci)" }
    if ($activeNpm) {
        throw "Another npm install/ci process is already running (PID $($activeNpm[0].ProcessId)). Wait for it to finish to avoid ENOTEMPTY corruption."
    }

    Push-Location $DesktopDir
    try {
        if (Test-Path "package-lock.json") {
            Write-Host "Using reproducible npm ci..." -ForegroundColor DarkGray
            & npm ci --no-audit --no-fund
        } else {
            & npm install --no-audit --no-fund
        }
        if ($LASTEXITCODE -ne 0) { throw "Desktop dependency installation failed." }
    } finally {
        Pop-Location
    }
    Write-Host "Frontend setup complete." -ForegroundColor Green
}

Write-Host "`nRun .\scripts\doctor.ps1 to check native Rust/MSVC prerequisites." -ForegroundColor Cyan
exit 0
