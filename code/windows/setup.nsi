Unicode true
!include MUI2.nsh
!include x64.nsh
!include LogicLib.nsh
!define UN "Software\Microsoft\Windows\CurrentVersion\Uninstall\FonadhooMap"
Name "Fonadhoo Map"
OutFile "FonadhooMapSetup.exe"
InstallDir "$LOCALAPPDATA\Programs\FonadhooMap"
RequestExecutionLevel user
SetCompressor /SOLID lzma
VIProductVersion "1.0.0.0"
VIAddVersionKey ProductName "Fonadhoo Map"
VIAddVersionKey FileDescription "Fonadhoo Map setup"
VIAddVersionKey FileVersion "1.0.0"
VIAddVersionKey LegalCopyright ""
!define MUI_ICON icon.ico
!define MUI_UNICON icon.ico
!define MUI_WELCOMEPAGE_TITLE "Fonadhoo Map"
!define MUI_WELCOMEPAGE_TEXT "This installs the Fonadhoo address map with its database. Nothing else needs to be downloaded.$\r$\n$\r$\nTest version 1.0: use made-up owner details for now."
!define MUI_FINISHPAGE_RUN
!define MUI_FINISHPAGE_RUN_TEXT "Open Fonadhoo Map now"
!define MUI_FINISHPAGE_RUN_FUNCTION Launch
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
!macro StopApp
  nsExec::Exec '"$INSTDIR\node\node.exe" "$INSTDIR\launch.mjs" stop'
  Pop $0
  InitPluginsDir
  FileOpen $1 "$PLUGINSDIR\stop.ps1" w
  FileWrite $1 "param([string]$$d)$\r$\nGet-Process node,postgres -ErrorAction SilentlyContinue | Where-Object { $$_.Path -and $$_.Path.StartsWith($$d, 'OrdinalIgnoreCase') } | Stop-Process -Force$\r$\n"
  FileClose $1
  nsExec::Exec 'powershell -NoProfile -ExecutionPolicy Bypass -File "$PLUGINSDIR\stop.ps1" "$INSTDIR"'
  Pop $0
  Sleep 1000
!macroend
Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "This app needs 64-bit Windows 10 or 11." /SD IDOK
    Abort
  ${EndIf}
FunctionEnd
Function Launch
  ExecShell "open" "$SMPROGRAMS\Fonadhoo Map\Fonadhoo Map.lnk"
FunctionEnd
Section
  ${If} ${FileExists} "$INSTDIR\launch.mjs"
    DetailPrint "Stopping the running app..."
    !insertmacro StopApp
    RMDir /r "$INSTDIR\app"
    RMDir /r "$INSTDIR\pgsql"
  ${EndIf}
  SetOutPath "$INSTDIR"
  File /r "stage\*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateDirectory "$SMPROGRAMS\Fonadhoo Map"
  CreateShortcut "$SMPROGRAMS\Fonadhoo Map\Fonadhoo Map.lnk" "$INSTDIR\node\node.exe" '"$INSTDIR\launch.mjs"' "$INSTDIR\icon.ico" 0 SW_SHOWMINIMIZED
  CreateShortcut "$DESKTOP\Fonadhoo Map.lnk" "$INSTDIR\node\node.exe" '"$INSTDIR\launch.mjs"' "$INSTDIR\icon.ico" 0 SW_SHOWMINIMIZED
  CreateShortcut "$SMPROGRAMS\Fonadhoo Map\Reset admin password.lnk" "$INSTDIR\node\node.exe" '"$INSTDIR\launch.mjs" reset-admin' "$INSTDIR\icon.ico"
  CreateShortcut "$SMPROGRAMS\Fonadhoo Map\Uninstall.lnk" "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "${UN}" "DisplayName" "Fonadhoo Map"
  WriteRegStr HKCU "${UN}" "DisplayVersion" "1.0.0"
  WriteRegStr HKCU "${UN}" "DisplayIcon" "$INSTDIR\icon.ico"
  WriteRegStr HKCU "${UN}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${UN}" "NoModify" 1
  WriteRegDWORD HKCU "${UN}" "NoRepair" 1
SectionEnd
Section Uninstall
  !insertmacro StopApp
  RMDir /r "$INSTDIR\app"
  RMDir /r "$INSTDIR\pgsql"
  RMDir /r "$INSTDIR\node"
  RMDir /r "$INSTDIR\licenses"
  Delete "$INSTDIR\icon.ico"
  Delete "$INSTDIR\launch.mjs"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  RMDir /r "$SMPROGRAMS\Fonadhoo Map"
  Delete "$DESKTOP\Fonadhoo Map.lnk"
  DeleteRegKey HKCU "${UN}"
  MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "Also delete all addresses, details and accounts? This cannot be undone.$\r$\n$\r$\nChoose No to keep them for the next install." /SD IDNO IDNO keep
  RMDir /r "$LOCALAPPDATA\FonadhooMap"
  keep:
SectionEnd
