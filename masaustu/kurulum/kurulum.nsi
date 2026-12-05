; Dosya Arşivi — Windows kurulum dosyası (kullanıcıya özel, yönetici izni gerekmez)
; Yayımlanan kurulum dosyası bununla üretildi. Linux'ta Wine olmadan Windows kurulumu yapmak için:
;   cd masaustu && npm run hazirla && npx electron-builder --win dir
;   dist/win-unpacked klasörünü kurulum/stage/app olarak kopyalayın, sonra: makensis kurulum/kurulum.nsi
; Windows'ta buna gerek yok: "npm run dist" electron-builder'ın kendi kurulumunu üretir.
Unicode true
ManifestDPIAware true
SetCompressor /SOLID lzma
SetCompressorDictSize 64

!define APP "Dosya Arşivi"
!define EXE "Dosya Arsivi.exe"
!define VER "1.2.0"
!define UKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\DosyaArsivi"

Name "${APP}"
Caption "${APP} kurulumu"
BrandingText "${APP} ${VER}"
OutFile "../dist/Dosya-Arsivi-Kurulum-${VER}.exe"
InstallDir "$LOCALAPPDATA\Programs\${APP}"
RequestExecutionLevel user
ShowInstDetails nevershow
ShowUninstDetails nevershow

VIProductVersion "${VER}.0"
VIAddVersionKey /LANG=1055 "ProductName" "${APP}"
VIAddVersionKey /LANG=1055 "FileDescription" "${APP} kurulumu"
VIAddVersionKey /LANG=1055 "FileVersion" "${VER}"
VIAddVersionKey /LANG=1055 "ProductVersion" "${VER}"
VIAddVersionKey /LANG=1055 "CompanyName" "${APP}"
VIAddVersionKey /LANG=1055 "LegalCopyright" "${APP}"

!include "MUI2.nsh"
!include "LogicLib.nsh"
!define MUI_ICON "../build/icon.ico"
!define MUI_UNICON "../build/icon.ico"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "${APP} kuruluyor"
!define MUI_WELCOMEPAGE_TEXT "Belgelerinizi bilgisayarınızda düzenli tutan programı kuracağız.$\r$\n$\r$\nDosyalarınız bu bilgisayardaki $\"Dosya Arşivi$\" klasöründe durur; internete yüklenmez.$\r$\n$\r$\nDevam etmek için $\"İleri$\"ye basın."
!define MUI_FINISHPAGE_TITLE "${APP} kuruldu"
!define MUI_FINISHPAGE_TEXT "Masaüstüne ve Başlat menüsüne $\"${APP}$\" kısayolu eklendi."
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "${APP}'ni şimdi aç"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Turkish"

; close a running copy so its files can be replaced (it saves its data while closing)
!macro CloseRunning
  nsExec::ExecToStack 'cmd /c tasklist /FI "IMAGENAME eq ${EXE}" /NH | find /I "${EXE}"'
  Pop $0
  Pop $1
  ${If} $0 == 0
    nsExec::Exec 'taskkill /IM "${EXE}"'
    Sleep 2500
    nsExec::Exec 'taskkill /F /IM "${EXE}"'
    Sleep 500
  ${EndIf}
!macroend

Section "Program"
  SetShellVarContext current
  !insertmacro CloseRunning
  RMDir /r "$INSTDIR\resources"
  RMDir /r "$INSTDIR\locales"
  SetOutPath "$INSTDIR"
  File /r "stage/app/*.*"
  WriteUninstaller "$INSTDIR\Kaldir.exe"
  CreateShortCut "$DESKTOP\${APP}.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0
  CreateShortCut "$SMPROGRAMS\${APP}.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0
  WriteRegStr HKCU "${UKEY}" "DisplayName" "${APP}"
  WriteRegStr HKCU "${UKEY}" "DisplayVersion" "${VER}"
  WriteRegStr HKCU "${UKEY}" "Publisher" "${APP}"
  WriteRegStr HKCU "${UKEY}" "DisplayIcon" "$INSTDIR\${EXE},0"
  WriteRegStr HKCU "${UKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UKEY}" "UninstallString" '"$INSTDIR\Kaldir.exe"'
  WriteRegStr HKCU "${UKEY}" "QuietUninstallString" '"$INSTDIR\Kaldir.exe" /S'
  WriteRegDWORD HKCU "${UKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UKEY}" "NoRepair" 1
  WriteRegDWORD HKCU "${UKEY}" "EstimatedSize" 330000
SectionEnd

; removing the program never touches the archive folder or its records
Section "Uninstall"
  SetShellVarContext current
  !insertmacro CloseRunning
  Delete "$DESKTOP\${APP}.lnk"
  Delete "$SMPROGRAMS\${APP}.lnk"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "${UKEY}"
SectionEnd
