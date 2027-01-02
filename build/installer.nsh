!include window.nsh

# electron-builder leaves these out as soon as customCheckAppRunning exists, but its own check needs them
!include getProcessInfo.nsh
Var pid

!macro customHeader
  ManifestDPIAware true
  !ifdef BUILD_UNINSTALLER
    UninstallCaption "${PRODUCT_NAME} entfernen"
  !else
    Caption "${PRODUCT_NAME} installieren"
    # The window starts a second, silent instance that does the work
    !macroundef ALLOW_ONLY_ONE_INSTALLER_INSTANCE
    !include singleInstance.nsh
  !endif
!macroend

# electron-builder would start PowerShell three times for this, which can take half a minute on a busy PC
!macro customCheckAppRunning
  StrCpy $R1 0
  ${do}
    # 32 is a sharing violation: Windows lets nobody write to a program that is running
    System::Call 'kernel32::CreateFile(t "$INSTDIR\${APP_EXECUTABLE_FILENAME}", i 0x40000000, i 7, p 0, i 3, i 0, p 0) p .R0 ?e'
    Pop $R2
    ${if} $R2 <> 32
      ${break}
    ${endIf}
    IntOp $R1 $R1 + 1
    ${if} $R1 > 100
      SetErrorLevel 2
      Quit
    ${endIf}
    # An update gives the app 5 seconds to end by itself
    ${if} $R1 > 20
    ${orIfNot} ${isUpdated}
      nsExec::Exec '"$SYSDIR\taskkill.exe" /F /IM "${APP_EXECUTABLE_FILENAME}"'
      Pop $0
    ${endIf}
    Sleep 250
  ${loop}
  System::Call 'kernel32::CloseHandle(p R0)'
  # Access denied says nothing about whether the app is running
  ${if} $R2 = 5
    !insertmacro IS_POWERSHELL_AVAILABLE
    !insertmacro _CHECK_APP_RUNNING
  ${endIf}
!macroend

!ifdef BUILD_UNINSTALLER

!macro customUnWelcomePage
  UninstPage custom un.showPage

  Function un.startUninstall
    Pop $0
    SetOutPath $TEMP
    StrCpy $1 "/currentuser"
    ${if} $installMode == "all"
      StrCpy $1 "/allusers"
    ${endIf}
    !insertmacro startWork "/S $1 _?=$INSTDIR" "Wird entfernt …"
  FunctionEnd
!macroend

Function un.showPage
  nsDialogs::Create 1018
  Pop $page
  !insertmacro placePage
  !insertmacro addMainButton 60 "Entfernen" un.startUninstall
  !insertmacro addFocusLine
  !insertmacro addBackground
  nsDialogs::Show
FunctionEnd

!else

!define LICENSE_URL "https://github.com/Lp04-Bruno/trainex-desktop/blob/main/LICENSE"

Var isForEveryone
Var wantsDesktopIcon
Var desktopIconBox
Var checkedPicture
Var uncheckedPicture
Var isUpdate

!macro customInit
  # "Neu starten" in the app asks for a silent update. Ending the app does too, but without starting it again.
  ${if} ${Silent}
  ${andIf} ${isForceRun}
    StrCpy $isUpdate 1
    SetSilent normal
  ${endIf}

  FileOpen $0 "$EXEPATH" r
  FileSeek $0 0 END $setupSize
  FileClose $0
  IntOp $setupSize $setupSize / 1024

  StrCpy $isForEveryone $installMode
  StrCpy $wantsDesktopIcon ${BST_CHECKED}
  ReadRegStr $0 SHELL_CONTEXT "${INSTALL_REGISTRY_KEY}" InstallLocation
  ${if} $0 != ""
  ${andIfNot} ${FileExists} "$DESKTOP\${SHORTCUT_NAME}.lnk"
    StrCpy $wantsDesktopIcon ${BST_UNCHECKED}
  ${endIf}
  ${StdUtils.TestParameter} $0 "desktop-shortcut"
  ${if} $0 == "true"
    StrCpy $wantsDesktopIcon ${BST_CHECKED}
  ${endIf}
  ${if} ${isNoDesktopShortcut}
    StrCpy $wantsDesktopIcon ${BST_UNCHECKED}
  ${endIf}
!macroend

!macro customInstallMode
  !ifndef BUILD_UNINSTALLER
    StrCpy $isForceCurrentInstall "1"
  !endif
!macroend

!macro customPageAfterChangeDir
  Page custom showPage

  Function startApp
    ${if} $isForEveryone == "all"
      ReadRegStr $0 HKLM "${INSTALL_REGISTRY_KEY}" InstallLocation
    ${else}
      ReadRegStr $0 HKCU "${INSTALL_REGISTRY_KEY}" InstallLocation
    ${endIf}
    # Lets the app come to the front although this window stays until the app is there
    System::Call 'user32::AllowSetForegroundWindow(i -1)'
    ${StdUtils.ExecShellAsUser} $1 "$0\${APP_EXECUTABLE_FILENAME}" "open" ""
  FunctionEnd

  Function openLicense
    Pop $0
    ${StdUtils.ExecShellAsUser} $0 "${LICENSE_URL}" "open" ""
  FunctionEnd

  Function startInstall
    Pop $0
    StrCpy $1 "--no-desktop-shortcut"
    ${if} $wantsDesktopIcon = ${BST_CHECKED}
      StrCpy $1 "--desktop-shortcut"
    ${endIf}
    !insertmacro startWork "/S --from-window $1" "Wird installiert …"
  FunctionEnd

  Function startUpdate
    Pop $0
    !insertmacro startWork "/S --from-window --updated" "Wird aktualisiert …"
  FunctionEnd
!macroend

!macro customFinishPage
!macroend

!macro drawDesktopIconBox MARK
  !insertmacro startCanvas "${PAGE_TOP} + 20" 240 28
  !insertmacro drawBox 4 4 20 20 9 ${WHITE}
  !if "${MARK}" == ""
    !insertmacro drawBox 6 6 16 16 6 0xFF2C6BA8
  !else
    CreateFont $0 "Segoe MDL2 Assets" 10 400
    !insertmacro drawText 4 4 20 20 "${MARK}" $0 ${NAVY_GDI} ${TEXT_CENTER}
  !endif
  !insertmacro drawText 34 0 206 28 "Symbol auf dem Desktop anlegen" $textFont ${WHITE_GDI} ${TEXT_LEFT}
  !insertmacro finishCanvas
!macroend

Function showUpdate
  SendMessage $HWNDPARENT ${WM_SETTEXT} 0 "STR:${PRODUCT_NAME} aktualisieren"
  !insertmacro scaleBox 0 32 ${WINDOW_WIDTH} 24
  nsDialogs::CreateControl STATIC ${DEFAULT_STYLES}|${SS_CENTER} ${WS_EX_TRANSPARENT} 0 $R3 $R4 $R5 "Das Update hat nicht geklappt."
  Pop $failureText
  SendMessage $failureText ${WM_SETFONT} $textFont 0
  SetCtlColors $failureText FFFFFF transparent
  !insertmacro addMainButton 76 "Noch einmal versuchen" startUpdate
  !insertmacro addFocusLine
  Push 0
  Call startUpdate
  ${NSD_CreateTimer} tellApp 50
  nsDialogs::Show
FunctionEnd

# The app waits for this file before it ends, so that there is always a window to see
Function tellApp
  ${NSD_KillTimer} tellApp
  FileOpen $0 "$EXEPATH.open" w
  FileClose $0
FunctionEnd

Function showPage
  nsDialogs::Create 1018
  Pop $page
  !insertmacro placePage
  ${if} $isUpdate = 1
    Call showUpdate
    Return
  ${endIf}

  !insertmacro drawDesktopIconBox ""
  StrCpy $uncheckedPicture $bitmap
  !insertmacro drawDesktopIconBox "${U+E73E}"
  StrCpy $checkedPicture $bitmap
  !insertmacro addPictureButton 100 20 240 28 ${BS_AUTOCHECKBOX}|${BS_PUSHLIKE} "Symbol auf dem Desktop anlegen" toggleDesktopIcon $desktopIconBox
  ${NSD_SetState} $desktopIconBox $wantsDesktopIcon
  Push $desktopIconBox
  Call toggleDesktopIcon

  !insertmacro addMainButton 76 "Installieren" startInstall

  !insertmacro scaleBox 60 150 238 18
  nsDialogs::CreateControl STATIC ${DEFAULT_STYLES}|${SS_RIGHT} ${WS_EX_TRANSPARENT} $R2 $R3 $R4 $R5 "Mit der Installation akzeptierst du die"
  Pop $0
  SendMessage $0 ${WM_SETFONT} $smallFont 0
  SetCtlColors $0 FFFFFF transparent
  !insertmacro scaleBox 301 150 40 18
  nsDialogs::CreateControl LINK ${__NSD_Link_STYLE} 0 $R2 $R3 $R4 $R5 "Lizenz"
  Pop $0
  CreateFont $1 "Segoe UI" 9 400 /UNDERLINE
  SendMessage $0 ${WM_SETFONT} $1 0
  SetCtlColors $0 FFFFFF 255E95
  ${NSD_OnClick} $0 openLicense

  !insertmacro addFocusLine
  !insertmacro addBackground
  nsDialogs::Show
FunctionEnd

Function toggleDesktopIcon
  Pop $0
  ${NSD_GetState} $desktopIconBox $wantsDesktopIcon
  ${if} $wantsDesktopIcon = ${BST_CHECKED}
    SendMessage $desktopIconBox ${BM_SETIMAGE} ${IMAGE_BITMAP} $checkedPicture
  ${else}
    SendMessage $desktopIconBox ${BM_SETIMAGE} ${IMAGE_BITMAP} $uncheckedPicture
  ${endIf}
FunctionEnd

!macro createLink LINK
  CreateShortCut "${LINK}" "$appExe" "" "$INSTDIR\resources\app.asar.unpacked\resources\icon.ico" 0 "" "" "${APP_DESCRIPTION}"
  WinShell::SetLnkAUMI "${LINK}" "${APP_ID}"
!macroend

!macro customInstall
  ${if} ${FileExists} "$newStartMenuLink"
    !insertmacro createLink "$newStartMenuLink"
  ${endIf}
  ${if} $wantsDesktopIcon = ${BST_CHECKED}
    !insertmacro createLink "$newDesktopLink"
  ${else}
    WinShell::UninstShortcut "$newDesktopLink"
    Delete "$newDesktopLink"
  ${endIf}
  System::Call 'Shell32::SHChangeNotify(i 0x8000000, i 0, i 0, i 0)'
!macroend

!endif
