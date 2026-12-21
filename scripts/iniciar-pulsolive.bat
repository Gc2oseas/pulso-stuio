@echo off
title PulsoLive - Servidor Local Privado
cd /d "%~dp0.."

set NODE_ENV=production
set PULSOLIVE_PRIVATE=1
set PORT=3000

echo Iniciando servidor privado de PulsoLive en http://127.0.0.1:3000 ...
start /b "" cmd /c "npx tsx server.ts"

timeout /t 2 /nobreak >nul

rem Abrir Google Chrome en modo ventana nativa (sin barra de direcciones ni pestanas)
set "CHROME_EXE=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME_EXE%" set "CHROME_EXE=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME_EXE%" set "CHROME_EXE=%LocalAppData%\Google\Chrome\Application\chrome.exe"

if exist "%CHROME_EXE%" (
    start "" "%CHROME_EXE%" --app=http://127.0.0.1:3000 --window-size=1360,840
) else (
    start "" http://127.0.0.1:3000
)
