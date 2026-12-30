#requires -Version 5.1
<#
.SYNOPSIS
  Verifies all development prerequisites for VaaniFlow on Windows 10/11.
  Exits 0 when all mandatory checks pass, 1 when mandatory prerequisites are missing.
#>
[CmdletBinding()]
param()

$ErrorActionPreference = "Continue"
$results = @()

function Add-Check {
    param(
        [string]$Component,
        [string]$Status,
        [string]$Detail,
        [bool]$Mandatory = $true
    )
    $script:results += [pscustomobject]@{
        Component = $Component
        Status    = $Status
        Mandatory = if ($Mandatory) { "Yes" } else { "No" }
        Detail    = $Detail
    }
}

# OS
$os = Get-CimInstance Win32_OperatingSystem
Add-Check "Operating System" "OK" "$($os.Caption) ($($os.Version))" $true

# Node.js & npm
$node = Get-Command node -ErrorAction SilentlyContinue
if ($node) {
    Add-Check "Node.js" "OK" "$(& node --version) ($($node.Source))" $true
} else {
    Add-Check "Node.js" "MISSING" "Install Node.js LTS from https://nodejs.org/" $true
}

$npm = Get-Command npm -ErrorAction SilentlyContinue
if ($npm) {
    Add-Check "npm" "OK" "$(& npm --version)" $true
} else {
    Add-Check "npm" "MISSING" "Included with Node.js LTS" $true
}

# Python & pip
$python = Get-Command python -ErrorAction SilentlyContinue
if ($python) {
    $pyVer = (& python --version 2>&1) -join " "
    Add-Check "Python" "OK" "$pyVer ($($python.Source))" $true
} else {
    Add-Check "Python" "MISSING" "Install Python 3.11+ from https://www.python.org/" $true
}

$pip = Get-Command pip -ErrorAction SilentlyContinue
if ($pip) {
    $pipVer = (& pip --version 2>&1) -join " "
    Add-Check "pip" "OK" ($pipVer.Split(" ")[0..1] -join " ") $true
} else {
    Add-Check "pip" "MISSING" "Included with Python" $true
}

# Git
$git = Get-Command git -ErrorAction SilentlyContinue
if ($git) {
    Add-Check "Git" "OK" "$(& git --version)" $false
} else {
    Add-Check "Git" "MISSING" "Install Git from https://git-scm.com/" $false
}

# Edge WebView2 Runtime
$wv2 = Get-ItemProperty -Path "HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" -ErrorAction SilentlyContinue
if (-not $wv2) {
    $wv2 = Get-ItemProperty -Path "HKCU:\Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" -ErrorAction SilentlyContinue
}
if ($wv2 -and $wv2.pv) {
    Add-Check "Edge WebView2 Runtime" "OK" "v$($wv2.pv)" $true
} else {
    Add-Check "Edge WebView2 Runtime" "MISSING" "Install Evergreen WebView2 Runtime from Microsoft" $true
}

# Rust & Cargo
$cargo = Get-Command cargo -ErrorAction SilentlyContinue
$rustc = Get-Command rustc -ErrorAction SilentlyContinue
if ($cargo -and $rustc) {
    Add-Check "Rust & Cargo" "OK" "$(& rustc --version) / $(& cargo --version)" $true
} else {
    Add-Check "Rust & Cargo" "MISSING" "Install via https://rustup.rs/ (winget install Rustlang.Rustup)" $true
}

# Rust MSVC toolchain / Build Tools
$vswhere = "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe"
$hasBuildTools = $false
if (Test-Path $vswhere) {
    $instPath = & $vswhere -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath 2>$null
    if ($instPath) { $hasBuildTools = $true }
}
if ((Get-Command cl -ErrorAction SilentlyContinue) -or $hasBuildTools) {
    Add-Check "MSVC Build Tools" "OK" "Detected C++ build tools" $true
} else {
    Add-Check "MSVC Build Tools" "MISSING" "Install VS 2022 Build Tools ('Desktop development with C++')" $true
}

# Windows SDK
$hasWinSdk = Test-Path "${env:ProgramFiles(x86)}\Windows Kits\10\Include"
if ($hasWinSdk) {
    Add-Check "Windows SDK" "OK" "Windows 10/11 SDK headers present" $true
} else {
    Add-Check "Windows SDK" "MISSING" "Include Windows 10/11 SDK in VS Build Tools installer" $true
}

# System Resources
$totalGb = [math]::Round($os.TotalVisibleMemorySize / 1MB, 2)
$freeGb = [math]::Round($os.FreePhysicalMemory / 1MB, 2)
$ramStatus = if ($freeGb -lt 0.75) { "WARN" } else { "OK" }
Add-Check "RAM" $ramStatus "$totalGb GB total, $freeGb GB free" $false

$disk = Get-PSDrive C
$diskFreeGb = [math]::Round($disk.Free / 1GB, 2)
$diskStatus = if ($diskFreeGb -lt 5) { "WARN" } else { "OK" }
Add-Check "Disk C:" $diskStatus "$diskFreeGb GB free" $false

# Ports
foreach ($p in @(8765, 1420, 5173)) {
    $listener = Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue
    if ($listener) {
        Add-Check "Port $p" "WARN" "In use by PID $($listener[0].OwningProcess)" $false
    } else {
        Add-Check "Port $p" "OK" "Free" $false
    }
}

Write-Host "`nVaaniFlow Environment Doctor" -ForegroundColor Cyan
Write-Host "---------------------------" -ForegroundColor Cyan
$results | Format-Table -AutoSize

$missingMandatory = ($results | Where-Object { $_.Mandatory -eq "Yes" -and $_.Status -eq "MISSING" }).Count
if ($missingMandatory -gt 0) {
    Write-Host "`n$missingMandatory mandatory prerequisite(s) missing for full native Tauri builds." -ForegroundColor Yellow
    exit 1
}
Write-Host "`nAll mandatory prerequisites are satisfied." -ForegroundColor Green
exit 0
