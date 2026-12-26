; The installer for Windows: for the one who runs it, so it needs no administrator. Filled in by build/bundle.ts.
Unicode true
Name "{NAME}"
OutFile "{TO}"
InstallDir "$LOCALAPPDATA\Programs\{NAME}"
RequestExecutionLevel user
SetCompressor /SOLID lzma
!include MUI2.nsh
!define MUI_ICON "{FROM}\icon.ico"
!define MUI_UNICON "{FROM}\icon.ico"
!define MUI_FINISHPAGE_RUN "$INSTDIR\{NAME}.exe"
{COVERS}
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
!define GONE "Software\Microsoft\Windows\CurrentVersion\Uninstall\{NAME}"

Section
  SetOutPath "$INSTDIR"
  File /r "{FROM}\*"
  WriteUninstaller "$INSTDIR\uninstall.exe"
  CreateShortcut "$SMPROGRAMS\{NAME}.lnk" "$INSTDIR\{NAME}.exe"
  CreateShortcut "$DESKTOP\{NAME}.lnk" "$INSTDIR\{NAME}.exe"
  WriteRegStr HKCU "${GONE}" "DisplayName" "{NAME}"
  WriteRegStr HKCU "${GONE}" "DisplayVersion" "{VERSION}"
  WriteRegStr HKCU "${GONE}" "Publisher" "{AUTHOR}"
  WriteRegStr HKCU "${GONE}" "DisplayIcon" "$INSTDIR\icon.ico"
  WriteRegStr HKCU "${GONE}" "UninstallString" '"$INSTDIR\uninstall.exe"'
  WriteRegDWORD HKCU "${GONE}" "EstimatedSize" {KB}
SectionEnd

Section "Uninstall"
  RMDir /r "$INSTDIR\game"
  Delete "$INSTDIR\{NAME}.exe"
  Delete "$INSTDIR\icon.ico"
  Delete "$INSTDIR\uninstall.exe"
  RMDir "$INSTDIR"
  Delete "$SMPROGRAMS\{NAME}.lnk"
  Delete "$DESKTOP\{NAME}.lnk"
  DeleteRegKey HKCU "${GONE}"
SectionEnd
