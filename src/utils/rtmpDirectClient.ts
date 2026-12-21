/**
 * Browser-side client that streams Chrome MediaRecorder chunks directly to the local
 * Express /ws/rtmp FFmpeg relay so creators can broadcast to Restream or TikTok
 * using only their Stream Key — with zero OBS Studio needed.
 */

export type DirectRtmpStatus = 'idle' | 'connecting' | 'live' | 'error';

export interface DirectRtmpStartParams {
  stream: MediaStream;
  rtmpServer: string;
  streamKey: string;
  fps: number;
  videoBitsPerSecond: number;
  onStatus: (status: DirectRtmpStatus, message?: string) => void;
}

export class DirectRtmpClient {
  private ws: WebSocket | null = null;
  private recorder: MediaRecorder | null = null;
  private onStatus: ((status: DirectRtmpStatus, message?: string) => void) | null = null;

  public start(params: DirectRtmpStartParams): void {
    this.stop(false);
    this.onStatus = params.onStatus;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/rtmp`;
    params.onStatus('connecting', 'Conectando con el servidor local RTMP…');

    try {
      const ws = new WebSocket(wsUrl);
      ws.binaryType = 'arraybuffer';
      this.ws = ws;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: 'start',
            rtmpServer: params.rtmpServer,
            streamKey: params.streamKey,
            fps: params.fps,
            bitrateKbps: Math.round(params.videoBitsPerSecond / 1000),
          })
        );
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as {
            type?: string;
            message?: string;
          };
          if (msg.type === 'ready') {
            this.startRecorder(params.stream, params.videoBitsPerSecond);
            params.onStatus('live', msg.message || 'Transmitiendo en directo por RTMP.');
          } else if (msg.type === 'error') {
            params.onStatus('error', msg.message || 'Error en el puente RTMP local.');
            this.stop(false);
          } else if (msg.type === 'stopped') {
            params.onStatus('idle', msg.message);
            this.stop(false);
          }
        } catch {
          // Ignore non-JSON messages
        }
      };

      ws.onerror = () => {
        params.onStatus(
          'error',
          'No se pudo conectar al puente RTMP local. Verifica que server.ts esté corriendo.'
        );
        this.stop(false);
      };

      ws.onclose = () => {
        if (this.ws === ws) {
          this.stopRecorderOnly();
          this.ws = null;
        }
      };
    } catch {
      params.onStatus('error', 'No se pudo abrir la conexión WebSocket local.');
    }
  }

  private startRecorder(stream: MediaStream, videoBitsPerSecond: number): void {
    const mimeCandidates = [
      'video/webm;codecs=h264,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
    ];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';

    const recorder = new MediaRecorder(stream, {
      ...(mimeType ? { mimeType } : {}),
      videoBitsPerSecond,
    });

    recorder.ondataavailable = (ev) => {
      if (
        ev.data &&
        ev.data.size > 0 &&
        this.ws &&
        this.ws.readyState === WebSocket.OPEN &&
        this.ws.bufferedAmount < 4 * 1024 * 1024
      ) {
        ev.data.arrayBuffer().then((buf) => {
          if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(buf);
          }
        });
      }
    };

    // 300ms slices balance low latency and Chrome CPU overhead
    recorder.start(300);
    this.recorder = recorder;
  }

  private stopRecorderOnly(): void {
    if (this.recorder) {
      try {
        if (this.recorder.state !== 'inactive') {
          this.recorder.stop();
        }
      } catch {
        // Ignore
      }
      this.recorder = null;
    }
  }

  public stop(notify = true): void {
    this.stopRecorderOnly();
    if (this.ws) {
      const socket = this.ws;
      this.ws = null;
      try {
        if (socket.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({ type: 'stop' }));
        }
        socket.close();
      } catch {
        // Ignore
      }
    }
    if (notify) {
      this.onStatus?.('idle', 'Emisión RTMP detenida.');
    }
  }
}

export const directRtmpClient = new DirectRtmpClient();
