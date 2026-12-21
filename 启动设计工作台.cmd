@echo off
setlocal
cd /d "%~dp0"
node -e "fetch('http://127.0.0.1:5186/',{signal:AbortSignal.timeout(1400)}).then(r=>r.text()).then(s=>process.exit(s.includes('Arch\u0113')?0:1)).catch(()=>process.exit(1))"
if not errorlevel 1 (
  start "" "http://127.0.0.1:5186/#studio"
  exit /b 0
)
if not exist node_modules\.bin\vite.cmd (
  call pnpm install --frozen-lockfile
  if errorlevel 1 goto fail
)
call pnpm dev --open "/#studio"
:fail
if errorlevel 1 pause
