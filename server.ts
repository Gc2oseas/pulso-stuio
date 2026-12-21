import 'dotenv/config';
import { type ChildProcess, spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.PULSOLIVE_PRIVATE === '1' ? '127.0.0.1' : '0.0.0.0';
const IS_PROD = process.env.NODE_ENV === 'production';

// Check once at startup (and on demand) whether FFmpeg is installed locally
function detectFfmpeg(): { available: boolean; version: string | null } {
  try {
    const res = spawnSync('ffmpeg', ['-version'], {
      shell: false,
      encoding: 'utf8',
      timeout: 3000,
    });
    if (res.status === 0 && res.stdout) {
      const firstLine = res.stdout.split('\n')[0]?.trim() || 'FFmpeg detectado';
      return { available: true, version: firstLine };
    }
  } catch {
    // FFmpeg not found on PATH
  }
  return { available: false, version: null };
}

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    lower === 'localhost' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }

  const ipVersion = net.isIP(lower);
  if (ipVersion === 4) {
    const parts = lower.split('.').map(Number);
    if (parts[0] === 127) return true;
    if (parts[0] === 10) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
  } else if (ipVersion === 6) {
    if (lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80')) {
      return true;
    }
  }
  return false;
}

const STREAM_KEY_PATTERN = /^[A-Za-z0-9_\-./=?&:+]{4,256}$/;

function buildValidatedRtmpDestination(rtmpServer: unknown, streamKey: unknown): string | null {
  if (typeof rtmpServer !== 'string' || typeof streamKey !== 'string') return null;

  const trimmedServer = rtmpServer.trim();
  const trimmedKey = streamKey.trim();

  if (!trimmedServer || !trimmedKey) return null;
  if (trimmedServer.startsWith('-') || trimmedKey.startsWith('-')) return null;
  if (/[\s\r\n\0]/.test(trimmedServer) || /[\s\r\n\0]/.test(trimmedKey)) return null;
  if (!STREAM_KEY_PATTERN.test(trimmedKey)) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmedServer);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'rtmp:' && parsed.protocol !== 'rtmps:') {
    return null;
  }

  if (!parsed.hostname || isPrivateOrLoopbackHost(parsed.hostname)) {
    return null;
  }

  const normalizedBase = trimmedServer.endsWith('/') ? trimmedServer : `${trimmedServer}/`;
  return `${normalizedBase}${trimmedKey}`;
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function isSameOriginUpgrade(req: http.IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const expectedHost = String(
      req.headers['x-forwarded-host'] || req.headers.host || ''
    )
      .split(',')[0]
      .trim()
      .toLowerCase();
    return Boolean(expectedHost) && originHost === expectedHost;
  } catch {
    return false;
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  let activeRelays = 0;

  // Lightweight local runtime & OS status endpoint (called on demand)
  app.get('/api/system/status', (_req, res) => {
    const ffmpeg = detectFfmpeg();
    res.json({
      platform: process.platform,
      arch: process.arch,
      nodeVersion: process.version,
      hostname: os.hostname(),
      privateMode: HOST === '127.0.0.1',
      port: PORT,
      ffmpegAvailable: ffmpeg.available,
      ffmpegVersion: ffmpeg.version,
      activeRelays,
    });
  });

  // Serve built assets in production or mount Vite middleware in development
  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('/{*splat}', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(503).send('Ejecuta npm run build antes de iniciar en modo producción.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true, maxPayload: 4 * 1024 * 1024 });

  const activeChildren = new Set<ChildProcess>();

  server.on('upgrade', (req, socket, head) => {
    const reqPath = (req.url || '').split('?')[0];
    if (reqPath !== '/ws/rtmp') {
      // Allow Vite or other non-RTMP upgrades to pass/close cleanly
      return;
    }

    if (!isSameOriginUpgrade(req)) {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', (ws: WebSocket) => {
    let ffmpegProc: ChildProcess | null = null;
    let started = false;

    const safeSend = (payload: Record<string, unknown>) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(payload));
      }
    };

    const cleanup = () => {
      if (ffmpegProc) {
        const proc = ffmpegProc;
        ffmpegProc = null;
        activeChildren.delete(proc);
        activeRelays = Math.max(0, activeRelays - 1);
        try {
          proc.stdin?.end();
        } catch {
          // Ignore broken pipe
        }
        setTimeout(() => {
          if (!proc.killed) {
            proc.kill('SIGTERM');
          }
        }, 500);
      }
    };

    ws.on('message', (data, isBinary) => {
      if (!isBinary) {
        try {
          const msg = JSON.parse(data.toString('utf8')) as {
            type?: string;
            rtmpServer?: string;
            streamKey?: string;
            fps?: number;
            bitrateKbps?: number;
          };

          if (msg.type === 'start' && !started) {
            const ffmpegCheck = detectFfmpeg();
            if (!ffmpegCheck.available) {
              safeSend({
                type: 'error',
                code: 'FFMPEG_MISSING',
                message:
                  'FFmpeg no está instalado en este equipo. Ejecuta el instalador local de Windows/Linux/macOS para habilitar la emisión RTMP directa sin OBS.',
              });
              ws.close(1011, 'FFmpeg missing');
              return;
            }

            const destination = buildValidatedRtmpDestination(msg.rtmpServer, msg.streamKey);
            if (!destination) {
              safeSend({
                type: 'error',
                code: 'INVALID_DESTINATION',
                message:
                  'URL RTMP o clave de transmisión inválida. Verifica el servidor (rtmp:// o rtmps://) y pega tu clave.',
              });
              ws.close(1008, 'Invalid RTMP destination');
              return;
            }

            const fps = clampInt(msg.fps, 15, 60, 30);
            const bitrateKbps = clampInt(msg.bitrateKbps, 500, 6000, 2500);
            const bufSizeKbps = Math.round(bitrateKbps * 1.5);
            const gop = fps * 2;

            // Low-latency ultrafast profile tuned for low-resource PCs (Restream / TikTok FLV)
            const args = [
              '-hide_banner',
              '-loglevel',
              'error',
              '-fflags',
              '+genpts+nobuffer',
              '-i',
              'pipe:0',
              '-c:v',
              'libx264',
              '-preset',
              'ultrafast',
              '-tune',
              'zerolatency',
              '-pix_fmt',
              'yuv420p',
              '-r',
              String(fps),
              '-g',
              String(gop),
              '-b:v',
              `${bitrateKbps}k`,
              '-maxrate',
              `${bitrateKbps}k`,
              '-bufsize',
              `${bufSizeKbps}k`,
              '-c:a',
              'aac',
              '-b:a',
              '128k',
              '-ar',
              '44100',
              '-f',
              'flv',
              destination,
            ];

            started = true;
            ffmpegProc = spawn('ffmpeg', args, {
              shell: false,
              stdio: ['pipe', 'ignore', 'pipe'],
            });
            activeChildren.add(ffmpegProc);
            activeRelays += 1;

            ffmpegProc.stderr?.on('data', (chunk: Buffer) => {
              // Redact stream key if FFmpeg prints target URL in an error line
              const rawText = chunk.toString('utf8').trim();
              const sanitized = rawText.replace(/(rtmps?:\/\/[^\s]+)/gi, '[destino-rtmp]');
              if (sanitized) {
                safeSend({ type: 'log', message: sanitized });
              }
            });

            ffmpegProc.on('error', () => {
              safeSend({
                type: 'error',
                code: 'FFMPEG_SPAWN_ERROR',
                message: 'Error al iniciar el proceso local de FFmpeg.',
              });
              cleanup();
              ws.close(1011);
            });

            ffmpegProc.on('close', (code) => {
              cleanup();
              if (ws.readyState === WebSocket.OPEN) {
                safeSend({
                  type: 'stopped',
                  message:
                    code === 0
                      ? 'Transmisión RTMP finalizada correctamente.'
                      : 'La conexión RTMP se cerró. Revisa que tu clave de Restream/TikTok siga activa.',
                });
                ws.close();
              }
            });

            safeSend({
              type: 'ready',
              message: `Puente RTMP iniciado (${fps} fps · ${bitrateKbps} kbps).`,
            });
          } else if (msg.type === 'stop') {
            cleanup();
            safeSend({ type: 'stopped', message: 'Transmisión detenida.' });
            ws.close();
          }
        } catch {
          safeSend({ type: 'error', message: 'Mensaje de control inválido.' });
        }
        return;
      }

      // Binary media chunk from Chrome MediaRecorder -> pipe straight to FFmpeg stdin
      if (ffmpegProc && ffmpegProc.stdin && !ffmpegProc.stdin.destroyed) {
        const buffer = Buffer.isBuffer(data) ? data : Buffer.from(data as ArrayBuffer);
        if (ffmpegProc.stdin.writable) {
          ffmpegProc.stdin.write(buffer);
        }
      }
    });

    ws.on('close', cleanup);
    ws.on('error', cleanup);
  });

  const shutdown = () => {
    activeChildren.forEach((proc) => {
      try {
        proc.kill('SIGTERM');
      } catch {
        // Ignore
      }
    });
    server.close(() => process.exit(0));
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  server.listen(PORT, HOST, () => {
    console.log(`PulsoLive listo en http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Error iniciando PulsoLive:', err);
  process.exit(1);
});
