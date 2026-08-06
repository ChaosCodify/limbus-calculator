@echo off
setlocal

where node >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Node.js was not found on PATH.
    echo Install it from https://nodejs.org/ then re-run this script.
    pause
    exit /b 1
)

if not exist node_modules (
    echo Installing dependencies first...
    call npm install
    if errorlevel 1 (
        echo [ERROR] npm install failed.
        pause
        exit /b 1
    )
)

call npm start
