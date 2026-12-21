# Instalador Nativo Local de Pulso live para Windows 10 / 11
# 1. Instala Node.js LTS y FFmpeg (para emitir por clave RTMP sin OBS)
# 2. Instala dependencias y compila la interfaz web optimizada
# 3. Compila el ejecutable nativo sin consola "Pulso live.exe"
# 4. Crea el acceso directo "Pulso live" en el Escritorio apuntando a "Pulso live.exe"

$ErrorActionPreference = "Stop"

Write-Host ""
Write-Host "=== Instalador Local Privado de Pulso live (Windows) ===" -ForegroundColor Cyan
Write-Host ""

$ProjectDir = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectDir

# 1. Verificar o instalar Node.js LTS
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "[1/5] Instalando Node.js LTS mediante winget..." -ForegroundColor Yellow
    winget install --id OpenJS.NodeJS.LTS -e --accept-source-agreements --accept-package-agreements
    $env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")
} else {
    Write-Host "[1/5] Node.js detectado: $(node -v)" -ForegroundColor Green
}

# 2. Verificar o instalar FFmpeg (motor ligero para RTMP directo a Restream / TikTok)
if (-not (Get-Command ffmpeg -ErrorAction SilentlyContinue)) {
    Write-Host "[2/5] Instalando FFmpeg mediante winget..." -ForegroundColor Yellow
    winget install --id Gyan.FFmpeg -e --accept-source-agreements --accept-package-agreements
    $env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")
} else {
    Write-Host "[2/5] FFmpeg detectado correctamente." -ForegroundColor Green
}

# 3. Instalar dependencias y compilar la suite web
Write-Host "[3/5] Instalando dependencias locales y compilando Pulso live..." -ForegroundColor Yellow
npm install
npm run build

# 4. Compilar el ejecutable nativo "Pulso live.exe" (sin ventana negra de consola)
Write-Host "[4/5] Compilando ejecutable nativo 'Pulso live.exe'..." -ForegroundColor Yellow
$SourceCs = Join-Path $ProjectDir "desktop\PulsoLiveLauncher.cs"
$OutputExe = Join-Path $ProjectDir "Pulso live.exe"

$CscCandidates = @(
    "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe",
    "$env:WINDIR\Microsoft.NET\Framework\v4.0.30319\csc.exe"
)
$CscExe = $CscCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1

if ($CscExe -and (Test-Path $SourceCs)) {
    & $CscExe /nologo /optimize+ /target:winexe /out:"$OutputExe" /r:System.Windows.Forms.dll "$SourceCs"
    if (-not (Test-Path $OutputExe)) {
        throw "No se pudo compilar Pulso live.exe."
    }
    Write-Host "      Ejecutable generado: $OutputExe" -ForegroundColor Green
    $ShortcutTarget = $OutputExe
} else {
    Write-Host "      Aviso: csc.exe no encontrado, usando iniciador .bat alternativo." -ForegroundColor Yellow
    $ShortcutTarget = Join-Path $ProjectDir "scripts\iniciar-pulsolive.bat"
}

# 5. Crear acceso directo "Pulso live" en el Escritorio apuntando a "Pulso live.exe"
Write-Host "[5/5] Creando acceso directo 'Pulso live' en el Escritorio..." -ForegroundColor Yellow
$Desktop = [Environment]::GetFolderPath("Desktop")
$ShortcutPath = Join-Path $Desktop "Pulso live.lnk"

$WScriptShell = New-Object -ComObject WScript.Shell
$Shortcut = $WScriptShell.CreateShortcut($ShortcutPath)
$Shortcut.TargetPath = $ShortcutTarget
$Shortcut.WorkingDirectory = $ProjectDir
$Shortcut.Description = "Pulso live — Estudio Local Privado para TikTok Live"
$Shortcut.Save()

Write-Host ""
Write-Host "Instalacion terminada con exito." -ForegroundColor Green
Write-Host "Ejecutable: $ShortcutTarget" -ForegroundColor Cyan
Write-Host "Acceso directo creado en tu Escritorio: $ShortcutPath" -ForegroundColor Cyan
Write-Host "Al cerrar la ventana de Pulso live, el servidor local se detiene automaticamente." -ForegroundColor Gray
Write-Host ""
