@echo off
setlocal
title VaaniFlow Launcher
cd /d "%~dp0"

echo ============================================
echo   Starting VaaniFlow (Backend + Frontend)
echo ============================================
echo.

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\dev.ps1" -OpenBrowser
set "EXIT_CODE=%ERRORLEVEL%"

if not "%EXIT_CODE%"=="0" (
    echo.
    echo [ERROR] VaaniFlow exited with code %EXIT_CODE%.
    echo Check the message above or run scripts\doctor.ps1.
    pause
)

endlocal
exit /b %EXIT_CODE%
