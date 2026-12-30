#requires -Version 5.1
<#
.SYNOPSIS
  Starts the VaaniFlow FastAPI backend and Tauri desktop app (or Vite WebOnly mode).
  Never terminates unrelated processes and cleans up owned child processes on exit.
#>
[CmdletBinding()]
param(
    [int]$BackendPort = 8765,
    [switch]$WebOnly,
    [switch]$OpenBrowser
)

$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $PSScriptRoot
$BackendDir = Join-Path $RepoRoot "backend"
$DesktopDir = Join-Path $RepoRoot "desktop"
$VenvPython = Join-Path $BackendDir ".venv\Scripts\python.exe"

# Ensure relocated D: drive caches and data directory are active in this launch session
if (-not $env:RUSTUP_HOME -and (Test-Path "D:\DevCache\rustup")) { $env:RUSTUP_HOME = "D:\DevCache\rustup" }
if (-not $env:CARGO_HOME -and (Test-Path "D:\DevCache\cargo")) { $env:CARGO_HOME = "D:\DevCache\cargo" }
if (-not $env:CARGO_TARGET_DIR -and (Test-Path "D:\DevCache\vaaniflow-target")) { $env:CARGO_TARGET_DIR = "D:\DevCache\vaaniflow-target" }
if (-not $env:VAANIFLOW_DATA_DIR -and (Test-Path "D:\VaaniFlowData")) { $env:VAANIFLOW_DATA_DIR = "D:\VaaniFlowData" }
if ((Test-Path "D:\DevCache\cargo\bin") -and ($env:Path -notlike "*D:\DevCache\cargo\bin*")) {
    $env:Path = "D:\DevCache\cargo\bin;" + $env:Path
}

if (-not (Test-Path $VenvPython)) {
    throw "Backend virtual environment not found. Run .\scripts\setup.ps1 first."
}

$ownedProcs = @()

function Stop-OwnedProcesses {
    foreach ($p in $ownedProcs) {
        if ($p -and -not $p.HasExited) {
            try {
                Write-Host "Stopping VaaniFlow process tree (PID $($p.Id))..." -ForegroundColor DarkGray
                # Use taskkill /T so Windows venv launcher stub + child uvicorn worker both exit cleanly.
                & taskkill.exe /T /F /PID $p.Id 2>$null | Out-Null
            } catch {
                Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue
            }
        }
    }
}

try {
    # Check if backend is already listening on the configured port
    $existing = Get-NetTCPConnection -LocalPort $BackendPort -State Listen -ErrorAction SilentlyContinue
    if ($existing) {
        Write-Host "Port $BackendPort is already in use (PID $($existing[0].OwningProcess)). Checking /health..." -ForegroundColor Yellow
        try {
            $resp = Invoke-RestMethod -Uri "http://127.0.0.1:$BackendPort/health" -TimeoutSec 2
            if ($resp.service -eq "vaaniflow-backend") {
                Write-Host "Reusing running VaaniFlow backend on http://127.0.0.1:$BackendPort." -ForegroundColor Green
            } else {
                throw "Port $BackendPort is occupied by another service. Specify -BackendPort <port>."
            }
        } catch {
            throw "Port $BackendPort is occupied and did not respond as VaaniFlow backend."
        }
    } else {
        Write-Host "Starting VaaniFlow backend on http://127.0.0.1:$BackendPort..." -ForegroundColor Cyan
        $env:VAANIFLOW_PORT = "$BackendPort"
        $backendProc = Start-Process -FilePath $VenvPython `
            -ArgumentList "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "$BackendPort" `
            -WorkingDirectory $BackendDir `
            -PassThru
        $ownedProcs += $backendProc

        # Wait for health check
        $healthy = $false
        for ($i = 0; $i -lt 30; $i++) {
            if ($backendProc.HasExited) {
                throw "Backend process exited unexpectedly with code $($backendProc.ExitCode)."
            }
            try {
                $health = Invoke-RestMethod -Uri "http://127.0.0.1:$BackendPort/health" -TimeoutSec 1
                if ($health.status -eq "ok") {
                    $healthy = $true
                    break
                }
            } catch {
                Start-Sleep -Milliseconds 300
            }
        }
        if (-not $healthy) {
            throw "Backend did not pass health check within timeout."
        }
        Write-Host "Backend healthy: http://127.0.0.1:$BackendPort/health" -ForegroundColor Green
    }

    $activeDataDir = if ($env:VAANIFLOW_DATA_DIR) { $env:VAANIFLOW_DATA_DIR } else { Join-Path $env:LOCALAPPDATA "VaaniFlow" }
    $tokenPath = Join-Path $activeDataDir "session.token"
    if (-not $env:VITE_SESSION_TOKEN -and (Test-Path $tokenPath)) {
        $devToken = (Get-Content -Path $tokenPath -Raw -ErrorAction SilentlyContinue).Trim()
        if ($devToken) {
            $env:VITE_SESSION_TOKEN = $devToken
            Write-Host "Loaded local session token for dev UI from $tokenPath (not printed)." -ForegroundColor DarkGray
        }
    }

    Push-Location $DesktopDir
    try {
        $hasCargo = [bool](Get-Command cargo -ErrorAction SilentlyContinue)
        if ($WebOnly -or -not $hasCargo) {
            if (-not $WebOnly -and -not $hasCargo) {
                Write-Host "Cargo/Rust not found; falling back to Vite WebOnly mode (http://127.0.0.1:1420)." -ForegroundColor Yellow
            }
            Write-Host "Frontend URL: http://127.0.0.1:1420" -ForegroundColor Cyan
            Write-Host "Backend URL : http://127.0.0.1:$BackendPort/health" -ForegroundColor Cyan
            if ($OpenBrowser) {
                & npm run dev -- --open
            } else {
                & npm run dev
            }
        } else {
            & npm run tauri dev
        }
    } finally {
        Pop-Location
    }
} finally {
    Stop-OwnedProcesses
}

