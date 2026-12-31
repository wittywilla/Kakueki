@echo off
rem Double-click to start Kakueki on Windows.
rem Settings are environment variables, for example:  set HOST=0.0.0.0
setlocal
title Kakueki
cd /d "%~dp0"
if errorlevel 1 goto badfolder

where node >nul 2>nul
if errorlevel 1 goto missing

rem 23.0 to 23.3 lack the built-in database that 22.13 has.
node -e "const [a, b] = process.versions.node.split('.').map(Number); process.exit(a > 23 || (a === 23 && b >= 4) || (a === 22 && b >= 13) ? 0 : 1)"
if errorlevel 1 goto old

echo Starting Kakueki. Keep this window open. Press Ctrl+C to stop.
node server\index.js
if errorlevel 1 pause
exit /b

:missing
echo Kakueki needs Node.js 22.13 or later. It was not found on this computer.
goto install

:old
echo Kakueki needs Node.js 22.13 or later. This computer has:
node --version

:install
echo.
echo Get the LTS installer from https://nodejs.org/en/download
echo or run:  winget install --id OpenJS.NodeJS.LTS -e
echo.
echo Then close this window and start Kakueki again.
pause
exit /b 1

:badfolder
echo Copy the Kakueki folder to a drive on this computer, then try again.
pause
exit /b 1
