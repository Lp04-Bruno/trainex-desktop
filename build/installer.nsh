!include window.nsh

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

Function un.finishWork
  SetErrorLevel 0
  SendMessage $HWNDPARENT ${WM_CLOSE} 0 0
FunctionEnd

!else

!define LICENSE_URL "https://github.com/Lp04-Bruno/trainex-desktop/blob/main/LICENSE"

Var isForEveryone
Var wantsDesktopIcon
Var desktopIconBox
Var checkedPicture
Var uncheckedPicture

!macro customInit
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

  Function finishWork
    ${if} $isForEveryone == "all"
      ReadRegStr $0 HKLM "${INSTALL_REGISTRY_KEY}" InstallLocation
    ${else}
      ReadRegStr $0 HKCU "${INSTALL_REGISTRY_KEY}" InstallLocation
    ${endIf}
    HideWindow
    ${StdUtils.ExecShellAsUser} $1 "$0\${APP_EXECUTABLE_FILENAME}" "open" ""
    SetErrorLevel 0
    SendMessage $HWNDPARENT ${WM_CLOSE} 0 0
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

Function showPage
  nsDialogs::Create 1018
  Pop $page
  !insertmacro placePage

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
