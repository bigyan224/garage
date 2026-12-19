@echo off
echo Starting Garage development environment...

REM Refresh the phone's API URL (mobile/.env.local) with this machine's current LAN IP
echo Updating LAN URL with current IP...
PowerShell -ExecutionPolicy Bypass -File "%~dp0update-ip.ps1"

REM Start backend in a new terminal
start "Garage Backend" cmd /k "cd /d %~dp0backend && npm run dev"

REM Start mobile app in a new terminal
start "Garage Mobile" cmd /k "cd /d %~dp0mobile && npx expo start"

echo All services started.
