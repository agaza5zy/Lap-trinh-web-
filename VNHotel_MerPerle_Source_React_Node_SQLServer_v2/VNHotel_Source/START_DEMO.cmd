@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Please install Node.js 22.13 or newer, then run this file again.
  pause
  exit /b 1
)
echo VNHotel local demo - open http://127.0.0.1:3000 in your browser
echo Keep this terminal open. All payments and hotel data are test data.
call npm run demo
pause
