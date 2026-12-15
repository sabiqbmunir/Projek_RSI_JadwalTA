# Backend Log Capture Script
cd C:\PROJEK_RSI_PENJADWALAN\backend
$logFile = "backend-debug.log"

Write-Host "========================================" -ForegroundColor Green
Write-Host "BACKEND SERVER STARTING..." -ForegroundColor Green
Write-Host "Log file: $logFile" -ForegroundColor Yellow
Write-Host "========================================" -ForegroundColor Green
Write-Host ""
Write-Host "Setelah server berjalan:" -ForegroundColor Cyan
Write-Host "1. Buka browser" -ForegroundColor White
Write-Host "2. Login sebagai DOSEN" -ForegroundColor White
Write-Host "3. Klik menu 'Kepakaran Skripsi'" -ForegroundColor White
Write-Host "4. Log akan muncul DI BAWAH INI" -ForegroundColor White
Write-Host "5. COPY semua baris yang muncul" -ForegroundColor White
Write-Host "========================================" -ForegroundColor Green
Write-Host ""

node server.js 2>&1 | Tee-Object -FilePath $logFile -Append
