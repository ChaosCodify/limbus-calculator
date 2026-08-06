@echo off
setlocal

echo ============================================
echo  Limbus Shard Calculator - Build Script
echo ============================================
echo.

where node >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Node.js was not found on PATH.
    echo Install it from https://nodejs.org/ then re-run this script.
    pause
    exit /b 1
)

echo [1/2] Installing dependencies (this can take a minute the first time)...
call npm install
if errorlevel 1 (
    echo [ERROR] npm install failed. See output above.
    pause
    exit /b 1
)

echo.
echo [2/2] Building portable .exe with electron-builder...
call npm run dist
if errorlevel 1 (
    echo [ERROR] Build failed. See output above.
    pause
    exit /b 1
)

echo.
echo ============================================
echo  Done. Your portable exe is in the dist folder.
echo ============================================
pause
