#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$PROJECT_DIR"

echo ""
echo "=== Instalador Local Privado de Pulso live (Linux / macOS) ==="
echo ""

OS_NAME="$(uname -s)"

install_missing_tools() {
  if [ "$OS_NAME" = "Darwin" ]; then
    if ! command -v brew >/dev/null 2>&1; then
      echo "Instala Homebrew primero desde https://brew.sh y vuelve a ejecutar este script."
      exit 1
    fi
    command -v node >/dev/null 2>&1 || brew install node
    command -v ffmpeg >/dev/null 2>&1 || brew install ffmpeg
  elif [ "$OS_NAME" = "Linux" ]; then
    if command -v apt-get >/dev/null 2>&1; then
      sudo apt-get update
      command -v node >/dev/null 2>&1 || sudo apt-get install -y nodejs npm
      command -v ffmpeg >/dev/null 2>&1 || sudo apt-get install -y ffmpeg
    elif command -v dnf >/dev/null 2>&1; then
      command -v node >/dev/null 2>&1 || sudo dnf install -y nodejs npm
      command -v ffmpeg >/dev/null 2>&1 || sudo dnf install -y ffmpeg
    elif command -v pacman >/dev/null 2>&1; then
      command -v node >/dev/null 2>&1 || sudo pacman -S --noconfirm nodejs npm
      command -v ffmpeg >/dev/null 2>&1 || sudo pacman -S --noconfirm ffmpeg
    elif command -v zypper >/dev/null 2>&1; then
      command -v node >/dev/null 2>&1 || sudo zypper install -y nodejs npm
      command -v ffmpeg >/dev/null 2>&1 || sudo zypper install -y ffmpeg
    else
      echo "Instala Node.js (v20+) y FFmpeg manualmente segun tu distribucion."
    fi
  fi
}

echo "[1/4] Verificando Node.js y FFmpeg..."
install_missing_tools

echo "[2/4] Instalando dependencias y compilando Pulso live..."
npm install
npm run build

echo "[3/4] Configurando lanzador ejecutable 'Pulso live.sh'..."
chmod +x "$PROJECT_DIR/scripts/instalar-linux-mac.sh" "$PROJECT_DIR/scripts/pulso-live.sh"
cp "$PROJECT_DIR/scripts/pulso-live.sh" "$PROJECT_DIR/Pulso live.sh"
chmod +x "$PROJECT_DIR/Pulso live.sh"

echo "[4/4] Creando acceso directo en el Escritorio..."
DESKTOP_DIR=""
if command -v xdg-user-dir >/dev/null 2>&1; then
  DESKTOP_DIR="$(xdg-user-dir DESKTOP 2>/dev/null || true)"
fi
if [ -z "$DESKTOP_DIR" ] || [ ! -d "$DESKTOP_DIR" ]; then
  if [ -d "$HOME/Desktop" ]; then
    DESKTOP_DIR="$HOME/Desktop"
  elif [ -d "$HOME/Escritorio" ]; then
    DESKTOP_DIR="$HOME/Escritorio"
  fi
fi

if [ "$OS_NAME" = "Linux" ] && [ -n "$DESKTOP_DIR" ] && [ -d "$DESKTOP_DIR" ]; then
  DESKTOP_FILE="$DESKTOP_DIR/Pulso live.desktop"
  cat > "$DESKTOP_FILE" <<EOF
[Desktop Entry]
Type=Application
Name=Pulso live
Comment=Estudio Local Privado para TikTok Live
Exec="$PROJECT_DIR/Pulso live.sh"
Path=$PROJECT_DIR
Terminal=false
Categories=AudioVideo;Video;
EOF
  chmod +x "$DESKTOP_FILE"
  cp "$PROJECT_DIR/Pulso live.sh" "$DESKTOP_DIR/Pulso live.sh"
  chmod +x "$DESKTOP_DIR/Pulso live.sh"
  echo "      Acceso directo creado: $DESKTOP_FILE"
  echo "      Script ejecutable creado: $DESKTOP_DIR/Pulso live.sh"
fi

echo ""
echo "Instalacion completada."
echo "Puedes abrir Pulso live ejecutando: \"$PROJECT_DIR/Pulso live.sh\""
echo ""
