@echo off
setlocal
cd /d "%~dp0"
if not exist node_modules\electron\dist\electron.exe call Install.cmd
if not exist node_modules\electron\dist\electron.exe exit /b 1
call npm.cmd run build
if errorlevel 1 exit /b 1
call npm.cmd test
if errorlevel 1 exit /b 1
if not exist assets\SiliconUniverse.ico node tools/icon.mjs
if not exist assets\SiliconUniverse.ico exit /b 1
call npm.cmd run package
if errorlevel 1 exit /b 1
echo Built and tested. Open Start.cmd to launch.

