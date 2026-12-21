export type PerformanceProfileId = 'eco' | 'balanced' | 'crisp';

export interface PerformanceProfile {
  id: PerformanceProfileId;
  label: string;
  shortLabel: string;
  description: string;
  widthVertical: number;
  heightVertical: number;
  widthHorizontal: number;
  heightHorizontal: number;
  fps: number;
  videoBitsPerSecond: number;
  bitrateLabel: string;
}

export const PERFORMANCE_PROFILES: Record<PerformanceProfileId, PerformanceProfile> = {
  eco: {
    id: 'eco',
    label: 'Eco · Bajo Consumo',
    shortLabel: 'Eco 480p',
    description: 'Ideal para PC con pocos recursos y conexiones modestas.',
    widthVertical: 480,
    heightVertical: 854,
    widthHorizontal: 854,
    heightHorizontal: 480,
    fps: 24,
    videoBitsPerSecond: 1_200_000,
    bitrateLabel: '1.2 Mbps',
  },
  balanced: {
    id: 'balanced',
    label: 'Balanceado · Chrome Fluido',
    shortLabel: '720p · 30 fps',
    description: 'Equilibrio óptimo entre nitidez, baja latencia y CPU.',
    widthVertical: 720,
    heightVertical: 1280,
    widthHorizontal: 1280,
    heightHorizontal: 720,
    fps: 30,
    videoBitsPerSecond: 2_500_000,
    bitrateLabel: '2.5 Mbps',
  },
  crisp: {
    id: 'crisp',
    label: 'Nítido · Full HD',
    shortLabel: '1080p · 30 fps',
    description: 'Máxima claridad para equipos con aceleración por hardware.',
    widthVertical: 1080,
    heightVertical: 1920,
    widthHorizontal: 1920,
    heightHorizontal: 1080,
    fps: 30,
    videoBitsPerSecond: 4_000_000,
    bitrateLabel: '4.0 Mbps',
  },
};

export type CanvasAspect = '9:16' | '16:9';

export type LayerType =
  | 'screen'
  | 'camera'
  | 'image'
  | 'video'
  | 'text'
  | 'chat-overlay'
  | 'alert-overlay';

export type LayerAnimation =
  | 'none'
  | 'float'
  | 'pulse'
  | 'slide-in'
  | 'zoom-slow'
  | 'bounce'
  | 'spin-slow';

export type FitMode = 'cover' | 'contain';

export interface StudioLayer {
  id: string;
  name: string;
  type: LayerType;
  /** Normalized percentages 0..100 relative to canvas width/height */
  x: number;
  y: number;
  width: number;
  height: number;
  opacity: number;
  borderRadius: number;
  rotation: number;
  animation: LayerAnimation;
  animationSpeed: number;
  visible: boolean;
  locked: boolean;
  fit: FitMode;
  mirror?: boolean;
  /** For image or video layers */
  src?: string;
  mediaAssetId?: string;
  /** For video layers */
  loop?: boolean;
  muted?: boolean;
  playing?: boolean;
  /** For text layers */
  textContent?: string;
  fontSize?: number;
  fontWeight?: 500 | 600 | 700;
  textColor?: string;
  bgColor?: string;
  bgOpacity?: number;
  textAlign?: 'left' | 'center' | 'right';
}

export interface StudioScene {
  id: string;
  name: string;
  bgColor: string;
  layers: StudioLayer[];
}

export interface MediaAsset {
  id: string;
  name: string;
  kind: 'image' | 'video';
  src: string;
  builtIn?: boolean;
  sizeLabel?: string;
}

export interface ChatMessage {
  id: string;
  username: string;
  role: 'viewer' | 'host' | 'gifter' | 'mod';
  text: string;
  timestamp: string;
  giftName?: string;
  giftCoins?: number;
  pinned?: boolean;
}

export type AlertKind = 'gift' | 'follow' | 'like' | 'share';

export interface LiveAlert {
  id: string;
  kind: AlertKind;
  username: string;
  title: string;
  subtitle: string;
  coins?: number;
  createdAt: number;
}

export type AlertStyle = 'slide' | 'pop' | 'minimal';

export interface AlertSettings {
  enabled: boolean;
  soundEnabled: boolean;
  volume: number;
  durationMs: number;
  style: AlertStyle;
  showOnCanvas: boolean;
  giftTemplate: string;
  followTemplate: string;
  shareTemplate: string;
}

export type ChromaMode = 'none' | 'green' | 'transparent';

export type RtmpProviderId = 'restream' | 'tiktok' | 'custom';

export interface OutputConfig {
  rtmpProvider: RtmpProviderId;
  rtmpServer: string;
  streamKey: string;
  whipUrl: string;
  whipToken: string;
  chromaMode: ChromaMode;
  micEnabled: boolean;
  systemAudioEnabled: boolean;
  pauseWhenHidden: boolean;
}

export interface SystemRuntimeStatus {
  platform: string;
  arch: string;
  nodeVersion: string;
  privateMode: boolean;
  port: number;
  ffmpegAvailable: boolean;
  ffmpegVersion: string | null;
  activeRelays: number;
}

export type WorkspaceTab = 'studio' | 'media' | 'alerts' | 'output';
