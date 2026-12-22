; La app debe tener una carpeta solo suya: al desinstalar o actualizar se vacía entera.
; Si la elegida ya contiene otras cosas, se instala en una subcarpeta.
!macro customPageAfterChangeDir
  Page custom ownFolder
  Function ownFolder
    ${If} ${FileExists} "$INSTDIR\Teyvat Companion.exe" ; el nombre de antes: se actualiza en su misma carpeta
      Abort
    ${EndIf}
    ${StrContains} $0 "${APP_FILENAME}" $INSTDIR
    ${If} $0 == ""
      StrCpy $INSTDIR "$INSTDIR\${APP_FILENAME}"
    ${EndIf}
    ${Do}
      ${DirState} $INSTDIR $0 ; 1 = existe y no está vacía
      ${If} $0 != 1
      ${OrIf} ${FileExists} "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
        ${ExitDo}
      ${EndIf}
      StrCpy $INSTDIR "$INSTDIR\${APP_FILENAME}"
    ${Loop}
    Abort ; no muestra ninguna página
  FunctionEnd
!macroend
