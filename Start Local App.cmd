@echo off
setlocal
cd /d "%~dp0"
where.exe node.exe >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 22 LTS or later, then open this launcher again.
  pause
  exit /b 1
)
node -e "fetch('http://localhost:3000/',{signal:AbortSignal.timeout(4000)}).then(async r=>{process.exit(r.ok&&(await r.text()).includes('The Creative Ecosystem')?0:1)}).catch(()=>process.exit(1))"
if not errorlevel 1 (
  start "" "http://localhost:3000/"
  exit /b 0
)
if not exist "node_modules\next\dist\bin\next" (
  call npm.cmd ci
  if errorlevel 1 goto failed
)
echo Open http://localhost:3000 in your browser when the server is ready.
echo Keep this window open while using the workspace. Press Ctrl+C to stop.
if exist ".next\BUILD_ID" (
  call npm.cmd start
) else (
  call npm.cmd run dev
)
if not errorlevel 1 exit /b 0
:failed
echo The local server could not start. See the message above.
pause
exit /b 1
