# VaaniFlow Phase 7 Release Preflight Check
$ErrorActionPreference = 'Stop'

Write-Host "=== VaaniFlow Release Preflight ==="
$mem = Get-CimInstance Win32_OperatingSystem
$freeRamGb = [math]::Round($mem.FreePhysicalMemory / 1MB, 2)
$totalRamGb = [math]::Round($mem.TotalVisibleMemorySize / 1MB, 2)
Write-Host "RAM: $freeRamGb GB free / $totalRamGb GB total"

foreach ($drv in @('C', 'D')) {
    $d = Get-PSDrive $drv -ErrorAction SilentlyContinue
    if ($d) {
        $freeGb = [math]::Round($d.Free / 1GB, 2)
        Write-Host "Drive ${drv}: $freeGb GB free"
    }
}

$py = Join-Path $PSScriptRoot '..\..\backend\.venv\Scripts\python.exe'
if (-not (Test-Path $py)) {
    Write-Error "Missing backend virtualenv at $py"
    exit 1
}

$hasTorch = & $py -c "import importlib.util; print(importlib.util.find_spec('torch') is not None)"
if ($hasTorch -eq 'True') {
    Write-Error "Production backend virtualenv MUST remain PyTorch-free!"
    exit 1
}
Write-Host "Backend PyTorch-free check: PASS"

$hasPyInstaller = & $py -c "import importlib.util; print(importlib.util.find_spec('PyInstaller') is not None)"
Write-Host "PyInstaller installed: $hasPyInstaller"
if ($hasPyInstaller -ne 'True') {
    Write-Warning "PyInstaller is not installed. Standalone backend exe build is BLOCKED until approved."
}

$dataDir = if ($env:VAANIFLOW_DATA_DIR) { $env:VAANIFLOW_DATA_DIR } else { Join-Path $env:LOCALAPPDATA 'VaaniFlow' }
foreach ($m in @('small', 'hinglish-swift')) {
    $mPath = Join-Path $dataDir "models\$m\model.bin"
    if (Test-Path $mPath) {
        $mb = [math]::Round((Get-Item $mPath).Length / 1MB, 1)
        Write-Host "Model '$m': PRESENT ($mb MB)"
    } else {
        Write-Warning "Model '$m': MISSING at $mPath"
    }
}
Write-Host "Preflight complete."
