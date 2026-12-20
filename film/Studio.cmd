@echo off
setlocal
cd /d "%~dp0"
if not exist node_modules\remotion\package.json call npm.cmd ci --no-audit --no-fund
set "NODE_OPTIONS=--require=./loopback.cjs"
call npm.cmd run studio

