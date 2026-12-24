@echo off
setlocal
cd /d "%~dp0"
title Buzz-a-mos - Keep this window open while playing
where node.exe >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 22.13 or later and run this file again.
  pause
  exit /b 1
)
if not exist "node_modules\.bin\tsx.cmd" (
  call npm.cmd ci
  if errorlevel 1 goto failed
)
if not exist "dist-admin\Buzzamos-Creator.zip" (
  call npm.cmd run build
  if errorlevel 1 goto failed
) else if not exist "dist-admin\admin.html" (
  call npm.cmd run build
  if errorlevel 1 goto failed
) else if not exist "dist\index.html" (
  call npm.cmd run build
  if errorlevel 1 goto failed
)
echo Keep this window open during the game. Press Ctrl+C to stop.
echo Use the TV and phones address printed below on your home Wi-Fi.
set "BUZZ_FAST="
set "BUZZ_DB=.buzzamos/data.db"
call npm.cmd start
if errorlevel 1 goto failed
exit /b
:failed
echo If port 3000 is already in use, check http://localhost:3000 in your browser.
pause
exit /b 1
