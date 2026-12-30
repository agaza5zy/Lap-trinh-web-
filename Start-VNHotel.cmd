@echo off
setlocal
cd /d "%~dp0"
if exist "..\work\node_modules\node-win-x64\bin\node.exe" set "PATH=%CD%\..\work\node_modules\node-win-x64\bin;%PATH%"
if not exist ".env" (
  echo See README.md for initial setup.
  pause
  exit /b 1
)
echo VNHotel - http://localhost:5173 - Ctrl+C to stop
node local.js --terminal
pause
