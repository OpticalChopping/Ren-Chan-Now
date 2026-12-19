@echo off
setlocal EnableExtensions
chcp 65001 >nul 2>nul
title StageLab Writer - LAN
cd /d "%~dp0"

rem Starts the same local launcher as StageLab.bat in LAN mode.
rem LAN mode serves the static site + the writer app at /writer/ and disables /api + terminal.
rem On the phone open the printed http://<this-PC-IP>:4173/writer/ URL (same Wi-Fi).
call "%~dp0StageLab.bat" --lan --open-writer %*
set "EXITCODE=%ERRORLEVEL%"
if not "%EXITCODE%"=="0" (
  echo.
  echo [Writer] The server exited with code %EXITCODE%.
  pause
)
exit /b %EXITCODE%
