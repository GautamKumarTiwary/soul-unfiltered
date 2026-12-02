$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "=== SOUL UNFILTERED - Localhost Launcher ===" -ForegroundColor Green

if (-not (Test-Path "$Root\backend\node_modules")) {
  Write-Host "Installing backend dependencies..." -ForegroundColor Cyan
  Push-Location "$Root\backend"
  npm install
  Pop-Location
}

if (-not (Test-Path "$Root\frontend\node_modules")) {
  Write-Host "Installing frontend dependencies..." -ForegroundColor Cyan
  Push-Location "$Root\frontend"
  npm install
  Pop-Location
}

Write-Host "Starting backend on http://localhost:5000 ..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$Root\backend'; npm run dev"

Write-Host "Starting frontend on http://localhost:5173 ..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$Root\frontend'; npm run dev"

Write-Host "Done! Open http://localhost:5173 in your browser." -ForegroundColor Yellow

