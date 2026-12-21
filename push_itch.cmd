call node build build
@if ERRORLEVEL 1 exit /b
call node build itchnative-zip
@if ERRORLEVEL 1 exit /b
call butler push dist/game/build.prod/client/itch.zip dashingstrike/egg-haven:web
@if ERRORLEVEL 1 exit /b
call butler push dist/game/build.prod/client/itchnative.zip dashingstrike/egg-haven:native
