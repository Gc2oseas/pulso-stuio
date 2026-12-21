import { AlertKind, ChatMessage } from '../types/studio';

export type ChatBridgeStatus = 'idle' | 'connecting' | 'connected' | 'error';

export interface IncomingLiveEvent {
  chat?: ChatMessage;
  alert?: {
    kind: AlertKind;
    username: string;
    detail: string;
    coins?: number;
  };
}

type EventCallback = (evt: IncomingLiveEvent) => void;
type StatusCallback = (status: ChatBridgeStatus, message?: string) => void;

function nowTimeString(): string {
  const d = new Date();
  return d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

/**
 * Lightweight browser WebSocket bridge for TikFinity (ws://localhost:21213)
 * and custom TikTok Live relay servers. Zero background activity when idle.
 */
export class TikTokChatBridge {
  private ws: WebSocket | null = null;
  private onEvent: EventCallback | null = null;
  private onStatus: StatusCallback | null = null;

  public connect(url: string, onEvent: EventCallback, onStatus: StatusCallback): void {
    this.disconnect();
    this.onEvent = onEvent;
    this.onStatus = onStatus;

    const cleanUrl = url.trim();
    if (!cleanUrl.startsWith('ws://') && !cleanUrl.startsWith('wss://')) {
      onStatus('error', 'Usa una URL WebSocket válida (ej. ws://localhost:21213)');
      return;
    }

    onStatus('connecting');

    try {
      const ws = new WebSocket(cleanUrl);
      this.ws = ws;

      ws.onopen = () => {
        onStatus('connected', 'Conectado al puente de chat en tiempo real');
      };

      ws.onmessage = (msgEvent) => {
        try {
          const payload = JSON.parse(msgEvent.data as string);
          this.parseIncoming(payload);
        } catch {
          // Ignore non-JSON frames
        }
      };

      ws.onerror = () => {
        onStatus(
          'error',
          'No se detectó servidor local en esa dirección. Abre TikFinity o usa las pruebas integradas.'
        );
      };

      ws.onclose = () => {
        if (this.ws === ws) {
          this.ws = null;
          onStatus('idle');
        }
      };
    } catch {
      onStatus('error', 'Error al abrir conexión WebSocket.');
    }
  }

  public disconnect(): void {
    if (this.ws) {
      const socket = this.ws;
      this.ws = null;
      socket.close();
    }
    this.onStatus?.('idle');
  }

  private parseIncoming(raw: Record<string, unknown>): void {
    const eventType = String(raw.event || raw.type || '').toLowerCase();
    const data = (raw.data as Record<string, unknown>) || raw;
    const username = String(
      data.uniqueId || data.nickname || data.username || data.user || 'espectador'
    );

    if (eventType === 'chat' || eventType === 'comment') {
      const text = String(data.comment || data.text || data.message || '').trim();
      if (!text) return;
      this.onEvent?.({
        chat: {
          id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          username,
          role: 'viewer',
          text,
          timestamp: nowTimeString(),
        },
      });
      return;
    }

    if (eventType === 'gift') {
      const giftName = String(data.giftName || data.gift || 'Regalo');
      const repeatCount = Number(data.repeatCount || 1);
      const coins = Number(data.diamondCount || data.coins || 1) * repeatCount;
      this.onEvent?.({
        chat: {
          id: `gift_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          username,
          role: 'gifter',
          text: `envió ${repeatCount}× ${giftName}`,
          giftName,
          giftCoins: coins,
          timestamp: nowTimeString(),
        },
        alert: {
          kind: 'gift',
          username,
          detail: `${repeatCount}× ${giftName}`,
          coins,
        },
      });
      return;
    }

    if (eventType === 'follow') {
      this.onEvent?.({
        alert: {
          kind: 'follow',
          username,
          detail: 'Nuevo seguidor en el directo',
        },
      });
      return;
    }

    if (eventType === 'share') {
      this.onEvent?.({
        alert: {
          kind: 'share',
          username,
          detail: 'Compartió el directo',
        },
      });
      return;
    }

    if (eventType === 'like') {
      const count = Number(data.likeCount || data.count || 10);
      if (count >= 15) {
        this.onEvent?.({
          alert: {
            kind: 'like',
            username,
            detail: `+${count} Me gusta acumulados`,
          },
        });
      }
    }
  }
}

export const tiktokChatBridge = new TikTokChatBridge();

const SAMPLE_USERS = [
  'camila.studio',
  'mateo_live',
  'valeria.mx',
  'diego.edit',
  'sofia_ar',
  'lucas.dev',
  'nina_crea',
];

const SAMPLE_COMMENTS = [
  'Se ve súper fluido el directo, cero lag.',
  '¿Qué perfil de resolución estás usando en Chrome?',
  'Me encanta el diseño minimalista de la pantalla.',
  'Saludos desde Bogotá, gran calidad de imagen.',
  '¿Puedes compartir la ventana del proyecto un segundo?',
  'Qué bien se ven las alertas sin tapar toda la cámara.',
  'Buenísimo que funcione en una laptop ligera.',
];

export function createSampleDemoEvent(): IncomingLiveEvent {
  const username = SAMPLE_USERS[Math.floor(Math.random() * SAMPLE_USERS.length)];
  const roll = Math.random();

  if (roll < 0.72) {
    const text = SAMPLE_COMMENTS[Math.floor(Math.random() * SAMPLE_COMMENTS.length)];
    return {
      chat: {
        id: `demo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        username,
        role: 'viewer',
        text,
        timestamp: nowTimeString(),
      },
    };
  }

  if (roll < 0.88) {
    const gifts = [
      { name: 'Rosa', coins: 1 },
      { name: 'Café', coins: 10 },
      { name: 'Sombrero', coins: 99 },
      { name: 'Corazón Me', coins: 5 },
    ];
    const g = gifts[Math.floor(Math.random() * gifts.length)];
    return {
      chat: {
        id: `demo_g_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        username,
        role: 'gifter',
        text: `envió 1× ${g.name}`,
        giftName: g.name,
        giftCoins: g.coins,
        timestamp: nowTimeString(),
      },
      alert: {
        kind: 'gift',
        username,
        detail: `1× ${g.name}`,
        coins: g.coins,
      },
    };
  }

  return {
    alert: {
      kind: 'follow',
      username,
      detail: 'Nuevo seguidor en el directo',
    },
  };
}
