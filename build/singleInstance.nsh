!macro ALLOW_ONLY_ONE_INSTALLER_INSTANCE
  ${StdUtils.TestParameter} $0 "from-window"
  ${if} $0 != "true"
    System::Call 'kernel32::CreateMutexW(p 0, i 1, w "${APP_GUID}") ?e'
    Pop $0
    ${if} $0 = 183
      FindWindow $0 "#32770" "$(^SetupCaption)"
      System::Call 'user32::SetForegroundWindow(p r0)'
      Abort
    ${endIf}
  ${endIf}
!macroend
