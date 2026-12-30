$ErrorActionPreference = 'Stop'
if (-not $env:CI) { throw 'Only for GitHub: it replaces the installed app' }

Add-Type @'
using System;
using System.Runtime.InteropServices;
using System.Text;

public static class Buttons {
  delegate bool Visit(IntPtr window, IntPtr data);
  [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr parent, Visit visit, IntPtr data);
  [DllImport("user32.dll")] static extern bool PostMessage(IntPtr window, uint message, IntPtr w, IntPtr l);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)]
  static extern IntPtr SendMessage(IntPtr window, uint message, IntPtr size, StringBuilder text);

  public static bool Press(IntPtr window, string name) {
    var pressed = false;
    EnumChildWindows(window, (child, data) => {
      var text = new StringBuilder(100);
      SendMessage(child, 0x000D, (IntPtr)100, text);
      if (text.ToString() != name) return true;
      PostMessage(child, 0x0100, (IntPtr)0x20, IntPtr.Zero);
      PostMessage(child, 0x0101, (IntPtr)0x20, IntPtr.Zero);
      pressed = true;
      return false;
    }, IntPtr.Zero);
    return pressed;
  }
}
'@

function Wait-Until($what, $check) {
  $end = (Get-Date).AddSeconds(90)
  while (-not (& $check)) {
    if ((Get-Date) -gt $end) { throw "Waited in vain: $what" }
    Start-Sleep -Milliseconds 300
  }
  Write-Host $what
}

function Use-Window($file, $title, $buttons) {
  Start-Process $file
  Wait-Until "$title is open" { $script:window = Get-Process | Where-Object MainWindowTitle -eq $title; $window }
  Start-Sleep -Seconds 1
  foreach ($button in $buttons) {
    if (-not [Buttons]::Press($window.MainWindowHandle, $button)) { throw "$title has no button '$button'" }
    Start-Sleep -Milliseconds 300
  }
  Wait-Until "$title has closed" { $window.HasExited }
}

function Find-App {
  Get-ChildItem "$env:LOCALAPPDATA\Programs" -Recurse -Filter TraiNexDesktop.exe -ErrorAction SilentlyContinue | Select-Object -First 1
}

function Close-App {
  Wait-Until 'The app has started' { $script:app = Get-Process TraiNexDesktop -ErrorAction SilentlyContinue | Where-Object MainWindowTitle -eq 'TraiNex Desktop'; $app }
  [void]$app.CloseMainWindow()
  Wait-Until 'The app has ended' { -not (Get-Process TraiNexDesktop -ErrorAction SilentlyContinue) }
}

$setup = (Get-Item dist/*-Setup.exe).FullName
$desktopIcon = "$([Environment]::GetFolderPath('Desktop'))\TraiNex Desktop.lnk"
$uninstallKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\993ff691-c6a1-5082-904a-024e13d839be'

Use-Window $setup 'TraiNex Desktop installieren' 'Symbol auf dem Desktop anlegen', 'Installieren'
Close-App
$exe = Find-App
if (-not $exe) { throw 'The app was not installed for the current user' }
$version = (Get-Content package.json | ConvertFrom-Json).version
if ($exe.VersionInfo.FileVersion -ne $version) { throw "Expected version $version, not $($exe.VersionInfo.FileVersion)" }
if (Test-Path $desktopIcon) { throw 'There is a desktop icon although it was not wanted' }

Start-Process $setup -ArgumentList '/S', '--updated' -Wait
if (Test-Path $desktopIcon) { throw 'The update has added a desktop icon' }

$uninstaller = (Get-ChildItem $exe.DirectoryName -Filter 'Uninstall*.exe').FullName
Use-Window $uninstaller 'TraiNex Desktop entfernen' 'Entfernen'
if ((Find-App) -or (Test-Path $uninstallKey)) { throw 'The app is still there' }

Use-Window $setup 'TraiNex Desktop installieren' 'Installieren'
Close-App
if (-not (Test-Path $desktopIcon)) { throw 'The desktop icon is missing' }
