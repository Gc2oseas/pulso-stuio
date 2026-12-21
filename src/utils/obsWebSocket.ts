/**
 * Lightweight native browser client for OBS Studio WebSocket v5 (ws://127.0.0.1:4455).
 * Zero external libraries — uses native WebSocket and Web Crypto SHA-256.
 */

export type ObsStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export interface ObsStateSnapshot {
  status: ObsStatus;
  errorMessage?: string;
  scenes: string[];
  currentScene: string;
  streaming: boolean;
  recording: boolean;
}

type StateListener = (state: ObsStateSnapshot) => void;

async function sha256Base64(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const bytes = new Uint8Array(hashBuffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export class ObsBridgeClient {
  private ws: WebSocket | null = null;
  private password = '';
  private reqCounter = 1;
  private pending = new Map<string, (data: Record<string, unknown>) => void>();
  private listeners = new Set<StateListener>();

  private state: ObsStateSnapshot = {
    status: 'disconnected',
    scenes: [],
    currentScene: '',
    streaming: false,
    recording: false,
  };

  public subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(partial: Partial<ObsStateSnapshot>): void {
    this.state = { ...this.state, ...partial };
    this.listeners.forEach((fn) => fn(this.state));
  }

  public connect(url: string, password = ''): void {
    this.disconnect();
    const cleanUrl = url.trim();
    if (!cleanUrl.startsWith('ws://') && !cleanUrl.startsWith('wss://')) {
      this.emit({
        status: 'error',
        errorMessage: 'La URL debe comenzar con ws:// o wss:// (ej. ws://127.0.0.1:4455)',
      });
      return;
    }

    this.password = password;
    this.emit({ status: 'connecting', errorMessage: undefined });

    try {
      const ws = new WebSocket(cleanUrl);
      this.ws = ws;

      ws.onmessage = async (event) => {
        try {
          const msg = JSON.parse(event.data as string);
          await this.handleMessage(msg);
        } catch {
          // Ignore malformed frames
        }
      };

      ws.onerror = () => {
        this.emit({
          status: 'error',
          errorMessage:
            'No se pudo conectar con OBS Studio. Activa Herramientas > Ajustes del servidor WebSocket en OBS.',
        });
      };

      ws.onclose = () => {
        if (this.ws === ws) {
          this.ws = null;
          this.pending.clear();
          if (this.state.status !== 'error') {
            this.emit({ status: 'disconnected' });
          }
        }
      };
    } catch {
      this.emit({
        status: 'error',
        errorMessage: 'Dirección WebSocket inválida o bloqueada por el navegador.',
      });
    }
  }

  public disconnect(): void {
    if (this.ws) {
      const socket = this.ws;
      this.ws = null;
      socket.close();
    }
    this.pending.clear();
    this.emit({
      status: 'disconnected',
      errorMessage: undefined,
      scenes: [],
      currentScene: '',
      streaming: false,
      recording: false,
    });
  }

  private async handleMessage(msg: { op: number; d?: Record<string, unknown> }): Promise<void> {
    if (msg.op === 0 && msg.d) {
      // Hello (op 0) -> respond with Identify (op 1)
      let authentication: string | undefined;
      const auth = msg.d.authentication as { challenge?: string; salt?: string } | undefined;
      if (auth?.challenge && auth?.salt && this.password) {
        const secret = await sha256Base64(this.password + auth.salt);
        authentication = await sha256Base64(secret + auth.challenge);
      }

      this.sendRaw({
        op: 1,
        d: {
          rpcVersion: 1,
          ...(authentication ? { authentication } : {}),
        },
      });
      return;
    }

    if (msg.op === 2) {
      // Identified (op 2)
      this.emit({ status: 'connected', errorMessage: undefined });
      await this.refreshObsStatus();
      return;
    }

    if (msg.op === 5 && msg.d) {
      // Event (op 5)
      const eventType = msg.d.eventType as string;
      const eventData = (msg.d.eventData || {}) as Record<string, unknown>;
      if (eventType === 'CurrentProgramSceneChanged' && typeof eventData.sceneName === 'string') {
        this.emit({ currentScene: eventData.sceneName });
      } else if (eventType === 'StreamStateChanged' && typeof eventData.outputActive === 'boolean') {
        this.emit({ streaming: eventData.outputActive });
      } else if (eventType === 'RecordStateChanged' && typeof eventData.outputActive === 'boolean') {
        this.emit({ recording: eventData.outputActive });
      }
      return;
    }

    if (msg.op === 7 && msg.d) {
      // RequestResponse (op 7)
      const requestId = msg.d.requestId as string;
      const resolver = this.pending.get(requestId);
      if (resolver) {
        this.pending.delete(requestId);
        resolver((msg.d.responseData as Record<string, unknown>) || {});
      }
    }
  }

  private sendRaw(payload: unknown): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  private request(requestType: string, requestData?: Record<string, unknown>): Promise<Record<string, unknown>> {
    return new Promise((resolve) => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        resolve({});
        return;
      }
      const requestId = `req_${this.reqCounter++}`;
      this.pending.set(requestId, resolve);
      this.sendRaw({
        op: 6,
        d: {
          requestType,
          requestId,
          ...(requestData ? { requestData } : {}),
        },
      });
      setTimeout(() => {
        if (this.pending.has(requestId)) {
          this.pending.delete(requestId);
          resolve({});
        }
      }, 4000);
    });
  }

  public async refreshObsStatus(): Promise<void> {
    const [sceneRes, streamRes, recordRes] = await Promise.all([
      this.request('GetSceneList'),
      this.request('GetStreamStatus'),
      this.request('GetRecordStatus'),
    ]);

    const rawScenes = Array.isArray(sceneRes.scenes) ? sceneRes.scenes : [];
    const scenes = rawScenes
      .map((s) => (s as { sceneName?: string }).sceneName || '')
      .filter(Boolean)
      .reverse();

    this.emit({
      scenes,
      currentScene: (sceneRes.currentProgramSceneName as string) || scenes[0] || '',
      streaming: Boolean(streamRes.outputActive),
      recording: Boolean(recordRes.outputActive),
    });
  }

  public async setScene(sceneName: string): Promise<void> {
    await this.request('SetCurrentProgramScene', { sceneName });
    this.emit({ currentScene: sceneName });
  }

  public async toggleStream(): Promise<void> {
    await this.request(this.state.streaming ? 'StopStream' : 'StartStream');
    await this.refreshObsStatus();
  }

  public async toggleRecord(): Promise<void> {
    await this.request(this.state.recording ? 'StopRecord' : 'StartRecord');
    await this.refreshObsStatus();
  }
}

export const obsBridge = new ObsBridgeClient();
