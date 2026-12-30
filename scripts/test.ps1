#requires -Version 5.1
<#
.SYNOPSIS
  Runs all available automated tests, linters, type checks, and build verification for VaaniFlow.
  Clearly distinguishes PASS, FAIL, BLOCKED, and SKIP checks.
#>
[CmdletBinding()]
param(
    [switch]$SkipRust,
    [switch]$Strict
)

$ErrorActionPreference = "Continue"

$RepoRoot = Split-Path -Parent $PSScriptRoot
$BackendDir = Join-Path $RepoRoot "backend"
$DesktopDir = Join-Path $RepoRoot "desktop"
$TauriDir = Join-Path $DesktopDir "src-tauri"
$VenvPython = Join-Path $BackendDir ".venv\Scripts\python.exe"

$results = @()

function Invoke-Step {
    param(
        [string]$Name,
        [string]$WorkingDir,
        [scriptblock]$Action
    )
    Write-Host "`n==> $Name" -ForegroundColor Cyan
    Push-Location $WorkingDir
    try {
        & $Action
        $code = $LASTEXITCODE
        if ($null -eq $code) { $code = 0 }
        $status = if ($code -eq 0) { "PASS" } else { "FAIL" }
        $script:results += [pscustomobject]@{ Check = $Name; Status = $status; ExitCode = $code; Note = "" }
    }
    catch {
        Write-Host "ERROR: $_" -ForegroundColor Red
        $script:results += [pscustomobject]@{ Check = $Name; Status = "FAIL"; ExitCode = 1; Note = "$_" }
    }
    finally {
        Pop-Location
    }
}

# Backend checks
if (Test-Path $VenvPython) {
    Invoke-Step "Backend Ruff lint" $BackendDir { & $VenvPython -m ruff check app tests }
    Invoke-Step "Backend Pytest" $BackendDir { & $VenvPython -m pytest -v }
}
else {
    $results += [pscustomobject]@{ Check = "Backend checks"; Status = "BLOCKED"; ExitCode = -1; Note = "Run .\scripts\setup.ps1" }
    Write-Host "Backend venv missing — run .\scripts\setup.ps1" -ForegroundColor Yellow
}

# Frontend checks
if (Test-Path (Join-Path $DesktopDir "node_modules")) {
    Invoke-Step "Frontend TypeScript check" $DesktopDir { & npm run typecheck }
    Invoke-Step "Frontend ESLint" $DesktopDir { & npm run lint }
    Invoke-Step "Frontend Vitest" $DesktopDir { & npm run test }
    Invoke-Step "Frontend Vite build" $DesktopDir { & npm run build }
}
else {
    $results += [pscustomobject]@{ Check = "Frontend checks"; Status = "BLOCKED"; ExitCode = -1; Note = "Run .\scripts\setup.ps1" }
    Write-Host "Frontend node_modules missing — run .\scripts\setup.ps1" -ForegroundColor Yellow
}

# Rust / Tauri checks
if ($SkipRust) {
    Write-Host "`n==> Rust / Tauri checks (skipped via -SkipRust)" -ForegroundColor Yellow
    $results += [pscustomobject]@{ Check = "Rust cargo fmt & clippy & test"; Status = "SKIP"; ExitCode = -1; Note = "-SkipRust passed" }
}
elseif (Get-Command cargo -ErrorAction SilentlyContinue) {
    Invoke-Step "Rust cargo fmt --check" $TauriDir { & cargo fmt -- --check }
    Invoke-Step "Rust cargo check" $TauriDir { & cargo check }
    Invoke-Step "Rust cargo clippy" $TauriDir { & cargo clippy --all-targets -- -D warnings }
    Invoke-Step "Rust cargo test" $TauriDir { & cargo test }
}
else {
    Write-Host "`n==> Rust / Tauri checks (BLOCKED: cargo not installed)" -ForegroundColor Yellow
    $results += [pscustomobject]@{ Check = "Rust cargo fmt & clippy & test"; Status = "BLOCKED"; ExitCode = -1; Note = "Rust/MSVC/Windows SDK missing" }
}

Write-Host "`nTest Summary" -ForegroundColor Cyan
Write-Host "------------" -ForegroundColor Cyan
$results | Format-Table -AutoSize

$failed = ($results | Where-Object { $_.Status -eq "FAIL" }).Count
$blocked = ($results | Where-Object { $_.Status -eq "BLOCKED" }).Count
if ($failed -gt 0) {
    exit 1
}
if ($Strict -and $blocked -gt 0) {
    Write-Host "`nStrict mode enabled: $blocked check(s) BLOCKED." -ForegroundColor Yellow
    exit 2
}
exit 0
