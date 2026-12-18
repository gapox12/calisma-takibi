@echo off
echo Calisma Takibi kurulumu basliyor...
echo Kurulum dosyasi indiriliyor...
curl.exe -L --fail -s -S -o "%TEMP%\calisma-takibi-kur.ps1" "https://raw.githubusercontent.com/gapox12/calisma-takibi/main/kur.ps1"
if errorlevel 1 powershell -NoProfile -Command "[Net.ServicePointManager]::SecurityProtocol=3072; Invoke-WebRequest -UseBasicParsing https://raw.githubusercontent.com/gapox12/calisma-takibi/main/kur.ps1 -OutFile $env:TEMP\calisma-takibi-kur.ps1"
powershell -NoProfile -ExecutionPolicy Bypass -File "%TEMP%\calisma-takibi-kur.ps1"
echo.
pause
