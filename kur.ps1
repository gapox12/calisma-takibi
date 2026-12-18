# Calisma Takibi kurulumu: program motorunu (Electron) ve programin dosyalarini GitHub'dan indirip kurar.
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$ProgressPreference = 'SilentlyContinue'
$ver  = '33.2.1'
$repo = 'https://raw.githubusercontent.com/gapox12/calisma-takibi/main/'
$dest = Join-Path $env:LOCALAPPDATA 'Calisma Takibi'
$tmp  = Join-Path $env:TEMP 'calisma-takibi-kurulum'

Write-Host ''
Write-Host 'Calisma Takibi kuruluyor...' -ForegroundColor Cyan
Get-Process 'Calisma Takibi' -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Milliseconds 500
New-Item -ItemType Directory -Force $tmp | Out-Null

$zip = Join-Path $tmp "electron-v$ver-win32-x64.zip"
if (-not (Test-Path $zip) -or (Get-Item $zip).Length -lt 50MB) {
  Write-Host 'Program motoru indiriliyor (yaklasik 110 MB, birkac dakika surebilir)...'
  Invoke-WebRequest -UseBasicParsing "https://github.com/electron/electron/releases/download/v$ver/electron-v$ver-win32-x64.zip" -OutFile $zip
}

if (Test-Path $dest) { Remove-Item $dest -Recurse -Force }
Write-Host 'Dosyalar aciliyor...'
Expand-Archive $zip -DestinationPath $dest -Force
Rename-Item (Join-Path $dest 'electron.exe') 'Calisma Takibi.exe'
Remove-Item (Join-Path $dest 'resources\default_app.asar') -ErrorAction SilentlyContinue

Write-Host 'Program dosyalari indiriliyor...'
$app = Join-Path $dest 'resources\app'
New-Item -ItemType Directory -Force (Join-Path $app 'core') | Out-Null
$files = 'main.js', 'package.json', 'core/main.js', 'core/preload.js', 'core/bar.html', 'core/bar.js', 'core/media.ps1', 'core/icon.png', 'core/version.json'
foreach ($f in $files) {
  Invoke-WebRequest -UseBasicParsing ($repo + 'app/' + $f + '?t=' + [DateTime]::Now.Ticks) -OutFile (Join-Path $app ($f -replace '/', '\'))
}

$exe = Join-Path $dest 'Calisma Takibi.exe'
$sh = New-Object -ComObject WScript.Shell
foreach ($dir in @([Environment]::GetFolderPath('Desktop'), (Join-Path ([Environment]::GetFolderPath('Programs')) ''))) {
  $l = $sh.CreateShortcut((Join-Path $dir 'Calisma Takibi.lnk'))
  $l.TargetPath = $exe; $l.WorkingDirectory = $dest; $l.Description = 'Calisma Takibi'; $l.Save()
}

Write-Host ''
Write-Host 'Kuruldu! Masaustundeki ve Baslat menusundeki "Calisma Takibi" kisayolundan acabilirsin.' -ForegroundColor Green
Write-Host 'Bundan sonraki surumler program icinden kendiliginden guncellenir.'
Start-Process $exe
