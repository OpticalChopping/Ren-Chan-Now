@echo off
setlocal EnableExtensions
chcp 65001 >nul 2>nul
title Ren'Py StageLab
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo [StageLab] Node.js was not found on PATH.
  echo [StageLab] Please install Node.js 20 or newer from https://nodejs.org/ and run this file again.
  echo.
  pause
  exit /b 1
)

set "NEED_BUILD="
if not exist "dist\index.html" set "NEED_BUILD=1"
if not exist "dist\writer\index.html" set "NEED_BUILD=1"
if defined NEED_BUILD (
  echo.
  echo [StageLab] dist\index.html or dist\writer\index.html was not found. Building the editor and writer app for first use...
  echo.
  where npm >nul 2>nul
  if errorlevel 1 (
    echo [StageLab] npm was not found. Reinstall Node.js ^(which includes npm^) and try again.
    pause
    exit /b 1
  )
  if not exist "node_modules" (
    echo [StageLab] Installing dependencies with npm install...
    call npm install --no-audit --no-fund
    if errorlevel 1 (
      echo [StageLab] npm install failed. Check the output above and your network connection.
      pause
      exit /b 1
    )
  )
  call npm run build
  if errorlevel 1 (
    echo [StageLab] npm run build failed. Check the output above for details.
    pause
    exit /b 1
  )
)

node scripts\serve.mjs --open %*
set "EXITCODE=%ERRORLEVEL%"
if not "%EXITCODE%"=="0" (
  echo.
  echo [StageLab] The server exited with code %EXITCODE%.
  pause
)
exit /b %EXITCODE%
