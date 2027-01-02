!include LogicLib.nsh
!include WinMessages.nsh
!include nsDialogs.nsh

!ifdef BUILD_UNINSTALLER
  !define UN "un."
  !define MUI_CUSTOMFUNCTION_UNGUIINIT un.initWindow
!else
  !define UN ""
  !define MUI_CUSTOMFUNCTION_GUIINIT initWindow
!endif

!define WINDOW_WIDTH 440
!define WINDOW_HEIGHT 440
!define PAGE_TOP 236
!define /math PAGE_HEIGHT ${WINDOW_HEIGHT} - ${PAGE_TOP}
!define BUTTON_FRAME 4
!define /ifndef WM_CHANGEUISTATE 0x127
!define /ifndef WM_QUERYUISTATE 0x129

!define TOP_COLOR 0xFF3F86CA
!define BOTTOM_COLOR 0xFF22598F
!define WHITE 0xFFFFFFFF
!define NAVY 0xFF0F2D4A
!define NAVY_GDI 0x4A2D0F
!define WHITE_GDI 0xFFFFFF

!define TEXT_LEFT 0x24
!define TEXT_CENTER 0x25

Var dpi
Var page
Var mainButton
Var focusLine
Var failureText
Var process
Var progress
Var progressText
Var progressTrack
Var progressBar
Var canvas
Var canvasTop
Var bitmap
Var graphics
Var titleFont
Var buttonFont
Var textFont
Var smallFont

!macro scale RESULT VALUE
  IntOp ${RESULT} ${VALUE} * $dpi
  IntOp ${RESULT} ${RESULT} / 96
!macroend

!macro scaleBox X Y W H
  !insertmacro scale $R2 "${X}"
  !insertmacro scale $R3 "${Y}"
  !insertmacro scale $R4 "${W}"
  !insertmacro scale $R5 "${H}"
!macroend

!macro hideControls
  !insertmacro hideControl 1
  !insertmacro hideControl 2
  !insertmacro hideControl 3
!macroend

!macro hideControl ID
  GetDlgItem $0 $HWNDPARENT ${ID}
  ShowWindow $0 ${SW_HIDE}
!macroend

!macro startCanvas TOP W H
  !define /math CANVAS_TOP ${TOP}
  !insertmacro scaleBox 0 ${CANVAS_TOP} ${W} ${H}
  !undef CANVAS_TOP
  Call ${UN}startCanvas
!macroend

Function ${UN}startCanvas
  StrCpy $canvasTop $R3
  System::Call 'gdi32::CreateCompatibleDC(p 0) p .s'
  Pop $canvas
  # 24 bits per pixel: with 32, Windows takes the text for transparent and blurs it
  System::Call '*(i 40, i R4, i R5, &i2 1, &i2 24, i 0, i 0, i 0, i 0, i 0, i 0) p .r0'
  System::Call 'gdi32::CreateDIBSection(p $canvas, p r0, i 0, *p .r1, p 0, i 0) p .s'
  Pop $bitmap
  System::Free $0
  System::Call 'gdi32::SelectObject(p $canvas, p $bitmap)'
  System::Call 'gdi32::SetBkMode(p $canvas, i 1)'
  System::Call 'gdiplus::GdipCreateFromHDC(p $canvas, *p .s)'
  Pop $graphics

  IntOp $0 0 - $canvasTop
  !insertmacro scale $1 ${WINDOW_HEIGHT}
  System::Call '*(i 0, i r0, i 1, i r1) p .r2'
  System::Call 'gdiplus::GdipCreateLineBrushFromRectI(p r2, i ${TOP_COLOR}, i ${BOTTOM_COLOR}, i 1, i 0, *p .r3)'
  System::Call 'gdiplus::GdipFillRectangleI(p $graphics, p r3, i 0, i 0, i R4, i R5)'
  System::Call 'gdiplus::GdipDeleteBrush(p r3)'
  System::Free $2
  System::Call 'gdiplus::GdipSetSmoothingMode(p $graphics, i 4)'
  System::Call 'gdiplus::GdipSetInterpolationMode(p $graphics, i 7)'
FunctionEnd

!macro drawBox X Y W H DIAMETER COLOR
  !insertmacro scaleBox "${X}" "${Y}" "${W}" "${H}"
  !insertmacro scale $R6 "${DIAMETER}"
  StrCpy $R7 ${COLOR}
  Call ${UN}drawBox
!macroend

Function ${UN}drawBox
  !define F90 0x42B40000
  !define F180 0x43340000
  !define F270 0x43870000
  IntOp $0 $R2 + $R4
  IntOp $0 $0 - $R6
  IntOp $0 $0 - 1
  IntOp $1 $R3 + $R5
  IntOp $1 $1 - $R6
  IntOp $1 $1 - 1
  System::Call 'gdiplus::GdipCreatePath(i 0, *p .r2)'
  System::Call 'gdiplus::GdipAddPathArcI(p r2, i R2, i R3, i R6, i R6, i ${F180}, i ${F90})'
  System::Call 'gdiplus::GdipAddPathArcI(p r2, i r0, i R3, i R6, i R6, i ${F270}, i ${F90})'
  System::Call 'gdiplus::GdipAddPathArcI(p r2, i r0, i r1, i R6, i R6, i 0, i ${F90})'
  System::Call 'gdiplus::GdipAddPathArcI(p r2, i R2, i r1, i R6, i R6, i ${F90}, i ${F90})'
  System::Call 'gdiplus::GdipCreateSolidFill(i R7, *p .r3)'
  System::Call 'gdiplus::GdipFillPath(p $graphics, p r3, p r2)'
  System::Call 'gdiplus::GdipDeleteBrush(p r3)'
  System::Call 'gdiplus::GdipDeletePath(p r2)'
FunctionEnd

!macro drawText X Y W H TEXT FONT COLOR FLAGS
  !insertmacro scaleBox "${X}" "${Y}" "${W}" "${H}"
  IntOp $R4 $R4 + $R2
  IntOp $R5 $R5 + $R3
  System::Call 'gdiplus::GdipFlush(p $graphics, i 1)'
  System::Call 'gdi32::SelectObject(p $canvas, p ${FONT})'
  System::Call 'gdi32::SetTextColor(p $canvas, i ${COLOR})'
  System::Call '*(i R2, i R3, i R4, i R5) p .r0'
  System::Call 'user32::DrawTextW(p $canvas, w "${TEXT}", i -1, p r0, i ${FLAGS})'
  System::Free $0
!macroend

!macro finishCanvas
  System::Call 'gdiplus::GdipDeleteGraphics(p $graphics)'
  System::Call 'gdi32::DeleteDC(p $canvas)'
!macroend

!macro addPicture PARENT Y W H
  !insertmacro scaleBox 0 "${Y}" "${W}" "${H}"
  System::Call 'user32::CreateWindowExW(i 0, w "STATIC", p 0, i ${WS_CHILD}|${WS_VISIBLE}|${WS_CLIPSIBLINGS}|${SS_BITMAP}, i 0, i R3, i R4, i R5, p ${PARENT}, p 0, p 0, p 0) p .r0'
  SendMessage $0 ${STM_SETIMAGE} ${IMAGE_BITMAP} $bitmap
  System::Call 'user32::SetWindowPos(p r0, p 1, i 0, i 0, i 0, i 0, i 0x13)'
!macroend

# Only the inside of the button stays visible, Windows would draw its own frame around the picture
!macro addPictureButton X Y W H STYLE TEXT ONCLICK RESULT
  !insertmacro scaleBox "${X}" "${Y}" "${W}" "${H}"
  IntOp $R2 $R2 - ${BUTTON_FRAME}
  IntOp $R3 $R3 - ${BUTTON_FRAME}
  IntOp $0 $R4 + ${BUTTON_FRAME}
  IntOp $1 $R5 + ${BUTTON_FRAME}
  IntOp $R4 $0 + ${BUTTON_FRAME}
  IntOp $R5 $1 + ${BUTTON_FRAME}
  System::Call 'gdi32::CreateRectRgn(i ${BUTTON_FRAME}, i ${BUTTON_FRAME}, i r0, i r1) p .R6'
  nsDialogs::CreateControl BUTTON ${DEFAULT_STYLES}|${WS_TABSTOP}|${BS_BITMAP}|${STYLE} 0 $R2 $R3 $R4 $R5 "${TEXT}"
  Pop ${RESULT}
  System::Call 'user32::SetWindowRgn(p ${RESULT}, p R6, i 0)'
  SendMessage ${RESULT} ${BM_SETIMAGE} ${IMAGE_BITMAP} $bitmap
  ${NSD_OnClick} ${RESULT} ${ONCLICK}
!macroend

Function ${UN}initWindow
  System::Call 'user32::GetDC(p 0) p .r0'
  System::Call 'gdi32::GetDeviceCaps(p r0, i 88) i .s'
  Pop $dpi
  System::Call 'user32::ReleaseDC(p 0, p r0)'
  System::Call '*(i 1, p 0, i 0, i 0) p .r0'
  System::Call 'gdiplus::GdiplusStartup(*p .r1, p r0, p 0)'
  System::Free $0

  StrCpy $failureText 0
  CreateFont $titleFont "Segoe UI" 20 600
  CreateFont $buttonFont "Segoe UI" 11 600
  CreateFont $textFont "Segoe UI" 10 400
  CreateFont $smallFont "Segoe UI" 9 400

  System::Call '*(i, i, i, i) p .r0'
  System::Call 'user32::GetWindowRect(p $HWNDPARENT, p r0)'
  System::Call '*$0(i .r1, i .r2, i .r3, i .r4)'
  System::Call 'user32::GetClientRect(p $HWNDPARENT, p r0)'
  System::Call '*$0(i, i, i .r5, i .r6)'
  System::Free $0
  !insertmacro scaleBox 0 0 ${WINDOW_WIDTH} ${WINDOW_HEIGHT}
  IntOp $7 $3 - $1
  IntOp $7 $7 - $5
  IntOp $7 $7 + $R4
  IntOp $8 $4 - $2
  IntOp $8 $8 - $6
  IntOp $8 $8 + $R5
  System::Call 'user32::GetSystemMetrics(i 0) i .r5'
  System::Call 'user32::GetSystemMetrics(i 1) i .r6'
  IntOp $5 $5 - $7
  IntOp $5 $5 / 2
  IntOp $6 $6 - $8
  IntOp $6 $6 / 2
  System::Call 'user32::SetWindowPos(p $HWNDPARENT, p 0, i r5, i r6, i r7, i r8, i 0x14)'

  # WS_EX_COMPOSITED: without it the pictures flicker
  System::Call 'user32::GetWindowLongW(p $HWNDPARENT, i -20) i .r0'
  IntOp $0 $0 | 0x02000000
  System::Call 'user32::SetWindowLongW(p $HWNDPARENT, i -20, i r0)'

  !insertmacro hideControls
  !insertmacro hideControl 1028
  !insertmacro hideControl 1034
  !insertmacro hideControl 1035
  !insertmacro hideControl 1036
  !insertmacro hideControl 1037
  !insertmacro hideControl 1038
  !insertmacro hideControl 1039
  !insertmacro hideControl 1045
  !insertmacro hideControl 1256

  InitPluginsDir
  File "/oname=$PLUGINSDIR\icon.png" "${PROJECT_DIR}\resources\icon.png"
  !insertmacro startCanvas "0 + 0" ${WINDOW_WIDTH} ${PAGE_TOP}
  !insertmacro scaleBox 164 36 112 112
  System::Call 'gdiplus::GdipCreateBitmapFromFile(w "$PLUGINSDIR\icon.png", *p .r0)'
  System::Call 'gdiplus::GdipDrawImageRectI(p $graphics, p r0, i R2, i R3, i R4, i R5)'
  System::Call 'gdiplus::GdipDisposeImage(p r0)'
  !insertmacro drawText 0 160 ${WINDOW_WIDTH} 40 "${PRODUCT_NAME}" $titleFont ${WHITE_GDI} ${TEXT_CENTER}
  !insertmacro drawText 0 200 ${WINDOW_WIDTH} 22 "Version ${VERSION}" $textFont ${WHITE_GDI} ${TEXT_CENTER}
  !insertmacro finishCanvas
  !insertmacro addPicture $HWNDPARENT 0 ${WINDOW_WIDTH} ${PAGE_TOP}
FunctionEnd

!macro placePage
  !insertmacro hideControls
  System::Call 'user32::GetWindowLongW(p $page, i -16) i .r0'
  IntOp $0 $0 | ${WS_CLIPCHILDREN}
  System::Call 'user32::SetWindowLongW(p $page, i -16, i r0)'
  !insertmacro scaleBox 0 ${PAGE_TOP} ${WINDOW_WIDTH} ${PAGE_HEIGHT}
  System::Call 'user32::SetWindowPos(p $page, p 0, i 0, i R3, i R4, i R5, i 0x14)'
!macroend

!macro addBackground
  !insertmacro startCanvas "${PAGE_TOP} + 0" ${WINDOW_WIDTH} ${PAGE_HEIGHT}
  !insertmacro finishCanvas
  !insertmacro addPicture $page 0 ${WINDOW_WIDTH} ${PAGE_HEIGHT}
!macroend

!macro addMainButton Y TEXT ONCLICK
  !insertmacro startCanvas "${PAGE_TOP} + ${Y}" 220 46
  !insertmacro drawBox 0 0 220 46 20 ${WHITE}
  !insertmacro drawText 0 0 220 46 "${TEXT}" $buttonFont ${NAVY_GDI} ${TEXT_CENTER}
  !insertmacro finishCanvas
  !insertmacro addPictureButton 110 ${Y} 220 46 ${BS_DEFPUSHBUTTON} "${TEXT}" ${ONCLICK} $mainButton
  ${NSD_SetFocus} $mainButton
!macroend

!macro addFocusLine
  nsDialogs::CreateControl STATIC ${DEFAULT_STYLES} 0 0 0 0 0 ""
  Pop $focusLine
  SetCtlColors $focusLine "" FFFFFF
  SendMessage $HWNDPARENT ${WM_CHANGEUISTATE} 0x10001 0
  ${NSD_CreateTimer} ${UN}showFocus 50
!macroend

Function ${UN}showFocus
  SendMessage $mainButton ${WM_QUERYUISTATE} 0 0 $0
  IntOp $0 $0 & 1
  ${if} $0 != 0
    Return
  ${endIf}
  System::Call 'user32::GetFocus() p .r0'
  System::Call '*(i, i, i, i) p .r1'
  System::Call 'user32::GetWindowRect(p r0, p r1)'
  System::Call 'user32::MapWindowPoints(p 0, p $page, p r1, i 2)'
  System::Call '*$1(i .r2, i .r3, i .r4, i .r5)'
  System::Free $1
  IntOp $4 $4 - $2
  !insertmacro scale $6 2
  System::Call 'user32::SetWindowPos(p $focusLine, p 0, i r2, i r5, i r4, i r6, i 0x50)'
FunctionEnd

!macro allowClosing ENABLED MENU_STATE
  GetDlgItem $0 $HWNDPARENT 2
  EnableWindow $0 ${ENABLED}
  System::Call 'user32::GetSystemMenu(p $HWNDPARENT, i 0) p .r0'
  System::Call 'user32::EnableMenuItem(p r0, i 0xF060, i ${MENU_STATE})'
!macroend

Function ${UN}showControls
  Exch $1
  StrCpy $0 0
  ${do}
    FindWindow $0 "" "" $page $0
    ${if} $0 = 0
      ${break}
    ${endIf}
    ShowWindow $0 $1
  ${loop}
  Pop $1
FunctionEnd

!macro addBar X Y W H COLOR RESULT
  !insertmacro scaleBox ${X} ${Y} ${W} ${H}
  nsDialogs::CreateControl STATIC ${DEFAULT_STYLES} 0 $R2 $R3 $R4 $R5 ""
  Pop ${RESULT}
  SetCtlColors ${RESULT} "" ${COLOR}
!macroend

!macro startWork ARGUMENTS TEXT
  ${NSD_KillTimer} ${UN}showFocus
  ${StdUtils.ExecShellWaitEx} $0 $process "$EXEPATH" "open" `${ARGUMENTS}`
  StrCpy $process $process "" 6

  !insertmacro allowClosing 0 1
  SendMessage $page ${WM_SETREDRAW} 0 0
  Push ${SW_HIDE}
  Call ${UN}showControls

  !insertmacro scaleBox 0 58 ${WINDOW_WIDTH} 24
  nsDialogs::CreateControl STATIC ${DEFAULT_STYLES}|${SS_CENTER} ${WS_EX_TRANSPARENT} 0 $R3 $R4 $R5 "${TEXT}"
  Pop $progressText
  SendMessage $progressText ${WM_SETFONT} $textFont 0
  SetCtlColors $progressText FFFFFF transparent
  !insertmacro addBar 100 94 240 4 6BA3D6 $progressTrack
  !insertmacro addBar 100 94 0 4 FFFFFF $progressBar
  System::Call 'user32::SetWindowPos(p $progressTrack, p 1, i 0, i 0, i 0, i 0, i 0x13)'
  !insertmacro addBackground
  SendMessage $page ${WM_SETREDRAW} 1 0
  System::Call 'user32::RedrawWindow(p $page, p 0, p 0, i 0x85)'

  StrCpy $progress 0
  ${NSD_CreateTimer} ${UN}moveProgress 15
!macroend

!macro stepTowards GOAL SLOWNESS
  IntOp $1 ${GOAL} - $progress
  IntOp $1 $1 / ${SLOWNESS}
  ${if} $1 < 0
    StrCpy $1 0
  ${endIf}
!macroend

!ifdef BUILD_UNINSTALLER

!macro stepWhileWorking
  !insertmacro stepTowards 100000 260
!macroend

!macro stepWhenDone
  StrCpy $1 4000
!macroend

!else

Var setupSize
Var startingFor

# The second instance reads itself once to check itself. Then it reads and writes the packed app five times and
# the unpacked one three times, so what Windows counts for it tells how far it is.
!macro stepWhileWorking
  System::Call '*(l, l, l, l, l, l) p .r2'
  System::Call 'kernel32::GetProcessIoCounters(p 0x$process, p r2)'
  System::Call '*$2(l, l, l, l .r3, l .r4, l)'
  System::Free $2
  System::Int64Op $3 + $4
  Pop $3
  System::Int64Op $3 / 1024
  Pop $3
  IntOp $3 $3 - $setupSize
  ${if} $3 < 4096
    !insertmacro stepTowards 20000 1000
  ${else}
    IntOp $4 $setupSize * 5
    IntOp $5 ${ESTIMATED_SIZE} * 3
    IntOp $4 $4 + $5
    IntOp $4 $4 / 1000
    IntOp $3 $3 / $4
    ${if} $3 > 1000
      StrCpy $3 1000
    ${endIf}
    IntOp $3 $3 * 60
    IntOp $3 $3 + 20000
    !insertmacro stepTowards $3 20
  ${endIf}
!macroend

!macro stepWhenDone
  ${if} $startingFor = 0
    Call startApp
  ${endIf}
  IntOp $startingFor $startingFor + 1
  FindWindow $0 "Chrome_WidgetWin_1" "${PRODUCT_NAME}"
  System::Call 'user32::IsWindowVisible(p r0) i .r1'
  ${if} $1 <> 0
  ${orIf} $startingFor > 1300
    StrCpy $1 3000
  ${else}
    !insertmacro stepTowards 100000 250
  ${endIf}
!macroend

!endif

Function ${UN}moveProgress
  System::Call 'kernel32::GetExitCodeProcess(p 0x$process, *i 2 r0)'
  ${if} $0 = 259
    !insertmacro stepWhileWorking
  ${elseIf} $0 = 0
    !insertmacro stepWhenDone
  ${else}
    ${NSD_KillTimer} ${UN}moveProgress
    System::Call 'user32::DestroyWindow(p $progressText)'
    System::Call 'user32::DestroyWindow(p $progressTrack)'
    System::Call 'user32::DestroyWindow(p $progressBar)'
    !insertmacro allowClosing 1 0
    Push ${SW_SHOW}
    Call ${UN}showControls
    ${NSD_SetFocus} $mainButton
    ${if} $failureText = 0
      MessageBox MB_OK|MB_ICONEXCLAMATION "Das hat nicht geklappt. Versuche es bitte noch einmal."
    ${endIf}
    ${NSD_CreateTimer} ${UN}showFocus 50
    Return
  ${endIf}
  IntOp $progress $progress + $1
  ${if} $progress > 100000
    StrCpy $progress 100000
  ${endIf}

  !insertmacro scaleBox 100 94 240 4
  IntOp $R4 $R4 * $progress
  IntOp $R4 $R4 / 100000
  System::Call 'user32::SetWindowPos(p $progressBar, p 0, i 0, i 0, i R4, i R5, i 0x16)'
  ${if} $progress = 100000
    ${NSD_KillTimer} ${UN}moveProgress
    !insertmacro allowClosing 1 0
    SetErrorLevel 0
    SendMessage $HWNDPARENT ${WM_CLOSE} 0 0
  ${endIf}
FunctionEnd
