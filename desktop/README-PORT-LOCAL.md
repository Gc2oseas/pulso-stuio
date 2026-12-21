# Pulso live — Instalación Privada Local y Ejecutable Nativo para Windows

PulsoLive incluye un servidor local privado (`server.ts`) con puente **RTMP directo por FFmpeg**, y un instalador para Windows que genera el ejecutable nativo **`Pulso live.exe`** y su acceso directo en el Escritorio.

## 1. Instalación automática en Windows 10 / 11

1. Descarga o descomprime esta carpeta en tu PC (por ejemplo `C:\PulsoLive`).
2. Ejecuta en PowerShell:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\scripts\instalar-windows.ps1
   ```
3. El instalador hará automáticamente los 5 pasos:
   - Verifica e instala **Node.js LTS** (`winget`).
   - Verifica e instala **FFmpeg** (`winget`) para emitir directo a Restream o TikTok sin abrir OBS.
   - Instala las dependencias y compila la interfaz web (`npm run build`).
   - Compila el ejecutable nativo sin ventana de consola **`Pulso live.exe`** a partir de `desktop\PulsoLiveLauncher.cs`.
   - Crea el acceso directo **`Pulso live`** en tu Escritorio apuntando a **`Pulso live.exe`**.

### ¿Qué hace `Pulso live.exe` al abrirlo?
- Arranca el servidor local en modo privado (`http://127.0.0.1:3000`) de forma silenciosa (sin consola negra).
- Espera a que el servidor responda listo y abre Google Chrome en **modo ventana de aplicación (`--app`)**.
- Cuando cierras la ventana de **Pulso live**, el ejecutable **detiene el servidor local automáticamente**, sin dejar procesos en segundo plano.

## 2. Instalación en Linux o macOS (`.sh` ejecutable)

```bash
./scripts/instalar-linux-mac.sh
```

El instalador deja con permiso de ejecución (`+x`) el lanzador **`Pulso live.sh`** (tanto en la carpeta del proyecto como en tu Escritorio) y crea el acceso directo **`Pulso live.desktop`** en Linux. Al ejecutar `Pulso live.sh`, arranca el servidor local privado (`127.0.0.1:3000`), abre Google Chrome en ventana de aplicación y detiene el servidor al cerrarla.

## 3. Cómo emitir a TikTok sin abrir OBS (con Restream)

1. Conecta tu cuenta de TikTok una sola vez en **Restream** y copia tu **Stream Key** (`re_...`).
2. Abre **Pulso live** → pestaña **OBS y Salida** → elige **Restream (TikTok)**.
3. Pega tu clave y haz clic en **Iniciar emisión**.
