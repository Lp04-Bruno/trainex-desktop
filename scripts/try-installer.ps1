$ErrorActionPreference = 'Stop'
if (-not $env:CI) { throw 'Only for GitHub: it replaces the installed app' }

if ((Get-Content LICENSE -Raw) -match '[^\x00-\x7F]') { throw 'The installer garbles special characters in LICENSE' }

$setup = Get-Item dist/*-Setup.exe
Start-Process $setup -ArgumentList '/S', '/currentuser' -Wait

$exe = Get-ChildItem "$env:LOCALAPPDATA\Programs" -Recurse -Filter TraiNexDesktop.exe | Select-Object -First 1
if (-not $exe) { throw 'The app was not installed' }
$version = (Get-Content package.json | ConvertFrom-Json).version
Write-Host "Installed $($exe.FullName) $($exe.VersionInfo.FileVersion)"
if ($exe.VersionInfo.FileVersion -ne $version) { throw "Expected version $version" }

if (-not (Test-Path "$($exe.DirectoryName)\resources\licenses.txt")) { throw 'The licenses are missing' }

$app = Start-Process $exe.FullName -PassThru
$end = (Get-Date).AddSeconds(60)
while ($app.MainWindowTitle -ne 'TraiNex Desktop') {
  if ($app.HasExited) { throw "The app ended by itself with code $($app.ExitCode)" }
  if ((Get-Date) -gt $end) { throw "No window of the app, only '$($app.MainWindowTitle)'" }
  Start-Sleep -Milliseconds 500
  $app.Refresh()
}
[void]$app.CloseMainWindow()
if (-not $app.WaitForExit(30000)) { throw 'The app does not end when its window is closed' }
Write-Host 'The app starts and ends'
