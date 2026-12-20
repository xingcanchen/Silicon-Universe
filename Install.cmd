@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js x64 24 or later from nodejs.org first. & exit /b 1)
call npm.cmd ci --ignore-scripts --no-fund --no-audit
if errorlevel 1 exit /b 1
node node_modules/electron/install.js
if errorlevel 1 exit /b 1
node -e "console.log('esbuild '+require('esbuild').version)"

