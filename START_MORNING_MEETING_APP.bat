@echo off
setlocal

cd /d "%~dp0"

echo.
echo Morning Meeting Lab Duty App
echo ----------------------------------------
echo Local site address:
echo http://localhost:3000
echo.

if not exist "package.json" (
  echo This file must stay inside the morning-meeting-lab-duty-app folder.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo The app packages are not installed yet.
  echo Please open PowerShell in this folder and run: npm.cmd install
  echo Then run this file again.
  pause
  exit /b 1
)

echo Starting the local app...
echo A browser tab will open. If it opens too early, wait until this window says "Ready" and refresh the page.
echo.

start "" "http://localhost:3000"
npm.cmd run dev

echo.
echo The app server stopped.
pause
