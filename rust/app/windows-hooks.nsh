; The version before this one was made with another toolkit, and Windows sees it as a different app. Installing this one takes it away, so that there's only one Kakueki.
; Its folder of progress stays. The app copies what's in it the first time it opens (src/carry.rs).
!macro NSIS_HOOK_PREINSTALL
  ReadRegStr $R0 HKCU "Software\c689e312-81d3-5df8-991a-469597180e4f" "InstallLocation"
  ${If} $R0 != ""
  ${AndIf} ${FileExists} "$R0\Uninstall Kakueki.exe"
    InitPluginsDir
    CopyFiles /SILENT "$R0\Uninstall Kakueki.exe" "$PLUGINSDIR\old.exe"
    ExecWait '"$PLUGINSDIR\old.exe" /S /KEEP_APP_DATA /currentuser _?=$R0'
  ${EndIf}
!macroend
