@echo off
setlocal
cd /d "%~dp0"
if exist "release\Silicon-Universe-win-x64\Silicon Universe.exe" (
  start "" "release\Silicon-Universe-win-x64\Silicon Universe.exe"
  exit /b
)
if exist "node_modules\electron\dist\electron.exe" if exist "build\app\index.html" (
  start "" "node_modules\electron\dist\electron.exe" .
  exit /b
)
if exist "build\app\index.html" (
  start "" "%CD%\build\app\index.html"
  exit /b
)
call Rebuild.cmd
if errorlevel 1 exit /b 1
start "" "release\Silicon-Universe-win-x64\Silicon Universe.exe"

