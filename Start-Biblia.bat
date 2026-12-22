@echo off
rem Bible Veren - interlinear. Double-click to start; keep the window open while reading.
setlocal
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Node.js is not installed.
  echo   Download the LTS version from https://nodejs.org , install it and run this file again.
  echo.
  start "" "https://nodejs.org"
  pause
  exit /b 1
)
node tools\launch.mjs %*
if errorlevel 1 pause
endlocal
