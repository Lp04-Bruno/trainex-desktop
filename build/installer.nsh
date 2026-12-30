!macro useIconFile link
  ${if} ${FileExists} "${link}"
    CreateShortCut "${link}" "$appExe" "" "$INSTDIR\resources\app.asar.unpacked\resources\icon.ico" 0 "" "" "${APP_DESCRIPTION}"
    WinShell::SetLnkAUMI "${link}" "${APP_ID}"
  ${endIf}
!macroend

!macro customInstall
  !insertmacro useIconFile "$newStartMenuLink"
  !insertmacro useIconFile "$newDesktopLink"
  System::Call 'Shell32::SHChangeNotify(i 0x8000000, i 0, i 0, i 0)'
!macroend
