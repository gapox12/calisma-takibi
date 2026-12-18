# Calisma Takibi kurulumu: program motorunu (Electron) ve programin dosyalarini GitHub'dan indirip kurar.
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$ProgressPreference = 'SilentlyContinue'
$ver  = '33.2.1'
$repo = 'https://raw.githubusercontent.com/gapox12/calisma-takibi/main/'
$dest = Join-Path $env:LOCALAPPDATA 'Calisma Takibi'
$tmp  = Join-Path $env:TEMP 'calisma-takibi-kurulum'
$curl = Join-Path $env:SystemRoot 'System32\curl.exe'
function Get-File($url, $out, [switch]$Show) {
  # Windows 10/11'deki curl.exe hizli ve ilerlemeyi gosterir; yoksa Invoke-WebRequest
  if (Test-Path $curl) {
    if ($Show) { & $curl -L --fail --retry 3 --progress-bar -o $out $url } else { & $curl -L --fail --retry 3 -s -S -o $out $url }
    if ($LASTEXITCODE -ne 0) { throw "Indirilemedi: $url (curl $LASTEXITCODE)" }
  } else { Invoke-WebRequest -UseBasicParsing $url -OutFile $out }
}

Write-Host ''
Write-Host 'Calisma Takibi kuruluyor...' -ForegroundColor Cyan
Get-Process 'Calisma Takibi' -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Milliseconds 500
New-Item -ItemType Directory -Force $tmp | Out-Null

$zip = Join-Path $tmp "electron-v$ver-win32-x64.zip"
if (-not (Test-Path $zip) -or (Get-Item $zip).Length -lt 50MB) {
  Write-Host '[1/4] Program motoru indiriliyor (yaklasik 110 MB, birkac dakika surebilir)...'
  Get-File "https://github.com/electron/electron/releases/download/v$ver/electron-v$ver-win32-x64.zip" $zip -Show
}

if (Test-Path $dest) { Remove-Item $dest -Recurse -Force }
Write-Host '[2/4] Dosyalar aciliyor...'
Expand-Archive $zip -DestinationPath $dest -Force
Rename-Item (Join-Path $dest 'electron.exe') 'Calisma Takibi.exe'
Remove-Item (Join-Path $dest 'resources\default_app.asar') -ErrorAction SilentlyContinue

Write-Host '[3/4] Program dosyalari indiriliyor...'
$app = Join-Path $dest 'resources\app'
New-Item -ItemType Directory -Force (Join-Path $app 'core') | Out-Null
$files = 'main.js', 'package.json', 'core/main.js', 'core/preload.js', 'core/bar.html', 'core/bar.js', 'core/media.ps1', 'core/icon.png', 'core/icon.ico', 'core/version.json', 'core/page-preload.js', 'core/lol.js', 'core/lol.html', 'core/choose.html', 'core/local.html', 'core/snd-rain.mp3', 'core/snd-fire.mp3', 'core/snd-cafe.mp3', 'core/snd-stream.mp3', 'core/snd-night.mp3'
foreach ($f in $files) {
  Get-File ($repo + 'app/' + $f + '?t=' + [DateTime]::Now.Ticks) (Join-Path $app ($f -replace '/', '\'))
}

Write-Host '[4/4] Kisayollar olusturuluyor...'
$exe = Join-Path $dest 'Calisma Takibi.exe'
$sh = New-Object -ComObject WScript.Shell
foreach ($dir in @([Environment]::GetFolderPath('Desktop'), (Join-Path ([Environment]::GetFolderPath('Programs')) ''))) {
  $l = $sh.CreateShortcut((Join-Path $dir 'Calisma Takibi.lnk'))
  $l.TargetPath = $exe; $l.WorkingDirectory = $dest; $l.IconLocation = (Join-Path $app 'core\icon.ico') + ',0'; $l.Description = 'Calisma Takibi'; $l.Save()
}

Write-Host ''
Write-Host 'Kuruldu! Masaustundeki ve Baslat menusundeki "Calisma Takibi" kisayolundan acabilirsin.' -ForegroundColor Green
Write-Host 'Bundan sonraki surumler program icinden kendiliginden guncellenir.'
Start-Process $exe
