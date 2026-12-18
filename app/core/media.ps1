# Windows medya oturumunu okur (şu an çalan) ve kontrol eder.
# stdout: her değişiklikte tek satır JSON. stdin: komutlar (play, next, prev, volup, voldown, mute).
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
[Console]::InputEncoding = [System.Text.Encoding]::UTF8

Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
[Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioEndpointVolume {
  int f(); int g(); int h(); int i();
  int SetMasterVolumeLevelScalar(float fLevel, Guid pguidEventContext);
  int j();
  int GetMasterVolumeLevelScalar(out float pfLevel);
  int k(); int l(); int m(); int n();
  int SetMute([MarshalAs(UnmanagedType.Bool)] bool bMute, Guid pguidEventContext);
  int GetMute(out bool pbMute);
}
[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice { int Activate(ref Guid id, int clsCtx, int activationParams, out IAudioEndpointVolume aev); }
[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator { int f(); int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice endpoint); }
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDeviceEnumeratorComObject { }
public static class CtAudio {
  static IAudioEndpointVolume Vol() {
    var en = new MMDeviceEnumeratorComObject() as IMMDeviceEnumerator; IMMDevice dev = null;
    Marshal.ThrowExceptionForHR(en.GetDefaultAudioEndpoint(0, 1, out dev));
    IAudioEndpointVolume v = null; var id = typeof(IAudioEndpointVolume).GUID;
    Marshal.ThrowExceptionForHR(dev.Activate(ref id, 23, 0, out v)); return v;
  }
  public static float Volume { get { float v = -1; Marshal.ThrowExceptionForHR(Vol().GetMasterVolumeLevelScalar(out v)); return v; } set { Marshal.ThrowExceptionForHR(Vol().SetMasterVolumeLevelScalar(value, Guid.Empty)); } }
  public static bool Mute { get { bool m; Marshal.ThrowExceptionForHR(Vol().GetMute(out m)); return m; } set { Marshal.ThrowExceptionForHR(Vol().SetMute(value, Guid.Empty)); } }
}
public static class CtKeys {
  [DllImport("user32.dll")] public static extern void keybd_event(byte b, byte s, uint f, UIntPtr e);
  public static void Press(byte k) { keybd_event(k, 0, 0, UIntPtr.Zero); keybd_event(k, 0, 2, UIntPtr.Zero); }
}
'@

$winrt = $false
try {
  Add-Type -AssemblyName System.Runtime.WindowsRuntime
  $asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
  })[0]
  function Await($op, [Type]$t) {
    $task = $asTaskGeneric.MakeGenericMethod($t).Invoke($null, @($op))
    $null = $task.Wait(4000)
    if ($task.IsCompleted) { return $task.Result } else { return $null }
  }
  $null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
  $null = [Windows.Storage.Streams.IRandomAccessStreamWithContentType, Windows.Storage.Streams, ContentType = WindowsRuntime]
  $null = [Windows.Storage.Streams.DataReader, Windows.Storage.Streams, ContentType = WindowsRuntime]
  $mgr = Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
  if ($mgr) { $winrt = $true }
} catch { $winrt = $false }

$last = ''
$lastKey = ''
$img = $null
$why = ''

function Read-Thumb($props) {
  try {
    if (-not $props.Thumbnail) { $script:why = 'windows: uygulama kapak vermiyor'; return $null }
    $st = Await ($props.Thumbnail.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
    if (-not $st) { $script:why = 'windows: kapak açılamadı'; return $null }
    $size = [uint32]$st.Size
    if ($size -lt 50 -or $size -gt 2000000) { $script:why = "windows: kapak boyutu $size"; return $null }
    $bytes = $null
    try {
      $dr = [Windows.Storage.Streams.DataReader]::new($st.GetInputStreamAt(0))
      $null = Await ($dr.LoadAsync($size)) ([uint32])
      $bytes = New-Object byte[] $size
      $dr.ReadBytes($bytes)
      $dr.Dispose()
    } catch {
      $script:why = 'windows: DataReader ' + $_.Exception.Message
      $s2 = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($st)
      $ms = New-Object System.IO.MemoryStream
      $s2.CopyTo($ms); $bytes = $ms.ToArray(); $ms.Dispose()
    }
    try { $st.Dispose() } catch { }
    if (-not $bytes -or $bytes.Length -lt 50) { $script:why = 'windows: kapak boş'; return $null }
    $script:why = 'windows: tamam'
    $mime = 'image/jpeg'
    if ($bytes[0] -eq 0x89) { $mime = 'image/png' }
    return 'data:' + $mime + ';base64,' + [Convert]::ToBase64String($bytes)
  } catch { $script:why = 'windows: ' + $_.Exception.Message; return $null }
}

function Get-State {
  $o = [ordered]@{ ok = $winrt; t = $null; a = $null; app = $null; st = $null; img = $null; vol = $null; mute = $null }
  try { $o.vol = [int][Math]::Round([CtAudio]::Volume * 100); $o.mute = [CtAudio]::Mute } catch { }
  if (-not $winrt) { return $o }
  try {
    $s = $mgr.GetCurrentSession()
    if (-not $s) { return $o }
    $p = Await ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
    $o.app = $s.SourceAppUserModelId
    $o.st = [string]$s.GetPlaybackInfo().PlaybackStatus
    if ($p) {
      $o.t = $p.Title
      $o.a = $p.Artist
      $key = "$($o.app)|$($p.Title)|$($p.Artist)"
      if ($key -ne $script:lastKey) { $script:lastKey = $key; $script:img = Read-Thumb $p }
      $o.img = $script:img
      $o.why = $script:why
    }
  } catch { }
  return $o
}

function Do-Cmd([string]$c) {
  if ($c -match '^vol (\d{1,3})$') {
    $v = [Math]::Min(100, [int]$Matches[1])
    try { [CtAudio]::Volume = [float]($v / 100); if ($v -gt 0 -and [CtAudio]::Mute) { [CtAudio]::Mute = $false } } catch { }
    return
  }
  switch ($c) {
    'volup'   { [CtKeys]::Press(0xAF); return }
    'voldown' { [CtKeys]::Press(0xAE); return }
    'mute'    { try { [CtAudio]::Mute = -not [CtAudio]::Mute } catch { [CtKeys]::Press(0xAD) }; return }
  }
  $s = $null
  if ($winrt) { try { $s = $mgr.GetCurrentSession() } catch { } }
  if ($s) {
    switch ($c) {
      'play' { $null = Await ($s.TryTogglePlayPauseAsync()) ([bool]) }
      'next' { $null = Await ($s.TrySkipNextAsync()) ([bool]) }
      'prev' { $null = Await ($s.TrySkipPreviousAsync()) ([bool]) }
    }
  } else {
    switch ($c) {
      'play' { [CtKeys]::Press(0xB3) }
      'next' { [CtKeys]::Press(0xB0) }
      'prev' { [CtKeys]::Press(0xB1) }
    }
  }
}

$reader = New-Object System.IO.StreamReader([Console]::OpenStandardInput(), (New-Object System.Text.UTF8Encoding($false)))
$pending = $reader.ReadLineAsync()
$tick = 0
while ($true) {
  if ($pending.IsCompleted) {
    $line = $pending.Result
    if ($null -eq $line) { break }
    $line = $line.Trim()
    if ($line -eq 'quit') { break }
    if ($line) { Do-Cmd $line; $tick = 3 }
    $pending = $reader.ReadLineAsync()
  }
  $tick++
  if ($tick -ge 4) {
    $tick = 0
    $json = (Get-State | ConvertTo-Json -Compress)
    if ($json -ne $last) { $last = $json; [Console]::Out.WriteLine($json); [Console]::Out.Flush() }
  }
  Start-Sleep -Milliseconds 120
}
