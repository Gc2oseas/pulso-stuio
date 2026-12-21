import {
  AlertSettings,
  MediaAsset,
  OutputConfig,
  StudioScene,
} from '../types/studio';

export const BUILTIN_ASSETS: MediaAsset[] = [
  {
    id: 'asset_studio_vertical',
    name: 'Fondo Estudio Acústico (9:16)',
    kind: 'image',
    src: '/src/assets/images/studio_backdrop_vertical_1797868628879.jpg',
    builtIn: true,
    sizeLabel: 'Vertical 9:16',
  },
  {
    id: 'asset_pause_card',
    name: 'Placa Pausa Grafito (9:16)',
    kind: 'image',
    src: '/src/assets/images/stream_pause_card_1797868631491.jpg',
    builtIn: true,
    sizeLabel: 'Vertical 9:16',
  },
  {
    id: 'asset_studio_desk',
    name: 'Escritorio Broadcast (16:9)',
    kind: 'image',
    src: '/src/assets/images/overlay_studio_desk_1797868630293.jpg',
    builtIn: true,
    sizeLabel: 'Horizontal 16:9',
  },
];

export const DEFAULT_SCENES: StudioScene[] = [
  {
    id: 'scene_main',
    name: 'Escena Principal',
    bgColor: '#0E1015',
    layers: [
      {
        id: 'layer_bg_main',
        name: 'Fondo Estudio Acústico',
        type: 'image',
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        opacity: 1,
        borderRadius: 0,
        rotation: 0,
        animation: 'none',
        animationSpeed: 1,
        visible: true,
        locked: false,
        fit: 'cover',
        src: '/src/assets/images/studio_backdrop_vertical_1797868628879.jpg',
        mediaAssetId: 'asset_studio_vertical',
      },
      {
        id: 'layer_title_main',
        name: 'Rótulo En Vivo',
        type: 'text',
        x: 8,
        y: 7,
        width: 84,
        height: 10,
        opacity: 0.96,
        borderRadius: 12,
        rotation: 0,
        animation: 'none',
        animationSpeed: 1,
        visible: true,
        locked: false,
        fit: 'contain',
        textContent: 'Sesión en directo · Preguntas y diseño',
        fontSize: 30,
        fontWeight: 600,
        textColor: '#F4F6FA',
        bgColor: '#0B0D11',
        bgOpacity: 0.72,
        textAlign: 'left',
      },
      {
        id: 'layer_alerts_main',
        name: 'Caja de Alertas',
        type: 'alert-overlay',
        x: 8,
        y: 20,
        width: 84,
        height: 14,
        opacity: 1,
        borderRadius: 14,
        rotation: 0,
        animation: 'none',
        animationSpeed: 1,
        visible: true,
        locked: false,
        fit: 'contain',
      },
      {
        id: 'layer_chat_main',
        name: 'Chat en Pantalla',
        type: 'chat-overlay',
        x: 6,
        y: 66,
        width: 88,
        height: 28,
        opacity: 0.94,
        borderRadius: 14,
        rotation: 0,
        animation: 'none',
        animationSpeed: 1,
        visible: true,
        locked: false,
        fit: 'contain',
      },
    ],
  },
  {
    id: 'scene_screen',
    name: 'Pantalla + Rótulo',
    bgColor: '#0D1017',
    layers: [
      {
        id: 'layer_bg_desk',
        name: 'Fondo Escritorio',
        type: 'image',
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        opacity: 0.45,
        borderRadius: 0,
        rotation: 0,
        animation: 'none',
        animationSpeed: 1,
        visible: true,
        locked: false,
        fit: 'cover',
        src: '/src/assets/images/overlay_studio_desk_1797868630293.jpg',
        mediaAssetId: 'asset_studio_desk',
      },
      {
        id: 'layer_banner_screen',
        name: 'Barra Inferior',
        type: 'text',
        x: 6,
        y: 86,
        width: 88,
        height: 8,
        opacity: 0.95,
        borderRadius: 10,
        rotation: 0,
        animation: 'none',
        animationSpeed: 1,
        visible: true,
        locked: false,
        fit: 'contain',
        textContent: 'Compartiendo pantalla · Comenta tus dudas en el chat',
        fontSize: 26,
        fontWeight: 500,
        textColor: '#F4F6FA',
        bgColor: '#13161D',
        bgOpacity: 0.84,
        textAlign: 'center',
      },
      {
        id: 'layer_alerts_screen',
        name: 'Caja de Alertas',
        type: 'alert-overlay',
        x: 8,
        y: 6,
        width: 84,
        height: 14,
        opacity: 1,
        borderRadius: 14,
        rotation: 0,
        animation: 'none',
        animationSpeed: 1,
        visible: true,
        locked: false,
        fit: 'contain',
      },
    ],
  },
  {
    id: 'scene_pause',
    name: 'Pausa / Ya volvemos',
    bgColor: '#0B0D11',
    layers: [
      {
        id: 'layer_pause_bg',
        name: 'Placa Pausa Grafito',
        type: 'image',
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        opacity: 1,
        borderRadius: 0,
        rotation: 0,
        animation: 'zoom-slow',
        animationSpeed: 0.6,
        visible: true,
        locked: false,
        fit: 'cover',
        src: '/src/assets/images/stream_pause_card_1797868631491.jpg',
        mediaAssetId: 'asset_pause_card',
      },
      {
        id: 'layer_pause_text',
        name: 'Mensaje de Pausa',
        type: 'text',
        x: 10,
        y: 42,
        width: 80,
        height: 14,
        opacity: 1,
        borderRadius: 14,
        rotation: 0,
        animation: 'float',
        animationSpeed: 0.8,
        visible: true,
        locked: false,
        fit: 'contain',
        textContent: 'Volvemos en unos minutos',
        fontSize: 38,
        fontWeight: 700,
        textColor: '#F4F6FA',
        bgColor: '#0B0D11',
        bgOpacity: 0.65,
        textAlign: 'center',
      },
    ],
  },
];

export const DEFAULT_ALERT_SETTINGS: AlertSettings = {
  enabled: true,
  soundEnabled: true,
  volume: 0.55,
  durationMs: 4200,
  style: 'slide',
  showOnCanvas: true,
  giftTemplate: '{user} envió {detail}',
  followTemplate: '{user} empezó a seguirte',
  shareTemplate: '{user} compartió el directo',
};

export const DEFAULT_OUTPUT_CONFIG: OutputConfig = {
  rtmpProvider: 'restream',
  rtmpServer: 'rtmp://live.restream.io/live/',
  streamKey: '',
  whipUrl: '',
  whipToken: '',
  chromaMode: 'none',
  micEnabled: false,
  systemAudioEnabled: true,
  pauseWhenHidden: true,
};

const STORAGE_SCENES_KEY = 'pulsolive_scenes_v1';
const STORAGE_ALERTS_KEY = 'pulsolive_alerts_v1';

export function loadSavedScenes(): StudioScene[] {
  try {
    const raw = localStorage.getItem(STORAGE_SCENES_KEY);
    if (!raw) return DEFAULT_SCENES;
    const parsed = JSON.parse(raw) as StudioScene[];
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_SCENES;
    return parsed;
  } catch {
    return DEFAULT_SCENES;
  }
}

export function saveScenes(scenes: StudioScene[]): void {
  try {
    // Strip transient blob: URLs so stale object URLs aren't restored across refreshes
    const serializable = scenes.map((scene) => ({
      ...scene,
      layers: scene.layers.filter((l) => !l.src?.startsWith('blob:')),
    }));
    localStorage.setItem(STORAGE_SCENES_KEY, JSON.stringify(serializable));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSavedAlertSettings(): AlertSettings {
  try {
    const raw = localStorage.getItem(STORAGE_ALERTS_KEY);
    if (!raw) return DEFAULT_ALERT_SETTINGS;
    return { ...DEFAULT_ALERT_SETTINGS, ...(JSON.parse(raw) as Partial<AlertSettings>) };
  } catch {
    return DEFAULT_ALERT_SETTINGS;
  }
}

export function saveAlertSettings(settings: AlertSettings): void {
  try {
    localStorage.setItem(STORAGE_ALERTS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore
  }
}
