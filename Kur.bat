@echo off
chcp 65001 >nul
echo Calisma Takibi kurulumu basliyor...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$p=Join-Path $env:TEMP 'calisma-takibi-kur.ps1'; Invoke-WebRequest -UseBasicParsing 'https://raw.githubusercontent.com/gapox12/calisma-takibi/main/kur.ps1' -OutFile $p; & $p"
echo.
pause
