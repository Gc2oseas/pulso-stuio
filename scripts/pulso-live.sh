#!/usr/bin/env bash
set -euo pipefail

# Iniciador local privado de Pulso live para Linux / macOS
# Arranca el servidor privado en http://127.0.0.1:3000, abre Chrome en ventana nativa
# y detiene el servidor automaticamente al cerrar la ventana.

SCRIPT_PATH="$(readlink -f "${BASH_SOURCE[0]}" 2>/dev/null || echo "${BASH_SOURCE[0]}")"
SCRIPT_DIR="$(cd "$(dirname "$SCRIPT_PATH")" && pwd)"
if [ -f "$SCRIPT_DIR/server.ts" ]; then
  PROJECT_DIR="$SCRIPT_DIR"
else
  PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
fi

cd "$PROJECT_DIR"

SERVER_URL="http://127.0.0.1:3000"
HEALTH_URL="http://127.0.0.1:3000/api/system/status"
SERVER_PID=""
STARTED_HERE=0

cleanup() {
  if [ "$STARTED_HERE" -eq 1 ] && [ -n "$SERVER_PID" ]; then
    kill "$SERVER_PID" >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT INT TERM

is_server_ready() {
  if command -v curl >/dev/null 2>&1; then
    curl -fsS --max-time 1 "$HEALTH_URL" >/dev/null 2>&1
  elif command -v wget >/dev/null 2>&1; then
    wget -qO- --timeout=1 "$HEALTH_URL" >/dev/null 2>&1
  else
    node -e "fetch('$HEALTH_URL').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" >/dev/null 2>&1
  fi
}

if ! is_server_ready; then
  export NODE_ENV=production
  export PULSOLIVE_PRIVATE=1
  export PORT=3000

  TSX_CLI="$PROJECT_DIR/node_modules/tsx/dist/cli.mjs"
  if [ -f "$TSX_CLI" ]; then
    node "$TSX_CLI" "$PROJECT_DIR/server.ts" >/dev/null 2>&1 &
  else
    npx tsx "$PROJECT_DIR/server.ts" >/dev/null 2>&1 &
  fi
  SERVER_PID=$!
  STARTED_HERE=1

  READY=0
  for _ in $(seq 1 60); do
    if is_server_ready; then
      READY=1
      break
    fi
    sleep 0.25
  done

  if [ "$READY" -ne 1 ]; then
    echo "No se pudo iniciar el servidor local de Pulso live en $SERVER_URL." >&2
    exit 1
  fi
fi

PROFILE_DIR="${XDG_DATA_HOME:-$HOME/.local/share}/pulsolive-chrome-app"
mkdir -p "$PROFILE_DIR"

CHROME_BIN=""
for candidate in google-chrome google-chrome-stable chromium chromium-browser brave-browser microsoft-edge; do
  if command -v "$candidate" >/dev/null 2>&1; then
    CHROME_BIN="$candidate"
    break
  fi
done

if [ -n "$CHROME_BIN" ]; then
  "$CHROME_BIN" \
    --app="$SERVER_URL" \
    --window-size=1360,840 \
    --user-data-dir="$PROFILE_DIR" \
    --no-first-run \
    >/dev/null 2>&1
elif [ "$(uname -s)" = "Darwin" ] && [ -d "/Applications/Google Chrome.app" ]; then
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
    --app="$SERVER_URL" \
    --window-size=1360,840 \
    --user-data-dir="$PROFILE_DIR" \
    --no-first-run \
    >/dev/null 2>&1
else
  echo "Pulso live disponible en $SERVER_URL (presiona Ctrl+C para detener)"
  command -v xdg-open >/dev/null 2>&1 && xdg-open "$SERVER_URL" >/dev/null 2>&1 || true
  [ -n "$SERVER_PID" ] && wait "$SERVER_PID"
fi
