import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  Circle,
  ExternalLink,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Monitor,
  MonitorOff,
  PanelBottomClose,
  PanelBottomOpen,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Square,
} from 'lucide-react';
import { AlertsConfigView } from './components/AlertsConfigView';
import { CanvasStage } from './components/CanvasStage';
import { ChatAlertsPanel } from './components/ChatAlertsPanel';
import { InspectorPanel } from './components/InspectorPanel';
import { LayerPanel } from './components/LayerPanel';
import { MediaLibraryView } from './components/MediaLibraryView';
import { OutputObsView } from './components/OutputObsView';
import {
  AlertKind,
  AlertSettings,
  CanvasAspect,
  ChatMessage,
  LayerAnimation,
  LayerType,
  LiveAlert,
  MediaAsset,
  OutputConfig,
  PERFORMANCE_PROFILES,
  PerformanceProfileId,
  StudioLayer,
  StudioScene,
  WorkspaceTab,
} from './types/studio';
import { audioEngine } from './utils/audioEngine';
import {
  BUILTIN_ASSETS,
  DEFAULT_OUTPUT_CONFIG,
  loadSavedAlertSettings,
  loadSavedScenes,
  saveAlertSettings,
  saveScenes,
} from './utils/defaultScenes';
import { obsBridge, ObsStateSnapshot } from './utils/obsWebSocket';
import { directRtmpClient, DirectRtmpStatus } from './utils/rtmpDirectClient';
import {
  ChatBridgeStatus,
  createSampleDemoEvent,
  IncomingLiveEvent,
  tiktokChatBridge,
} from './utils/tiktokChatBridge';

function formatElapsed(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

function nowTimeString(): string {
  return new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('studio');
  const [aspect, setAspect] = useState<CanvasAspect>('9:16');
  const [profileId, setProfileId] = useState<PerformanceProfileId>('balanced');
  const [showLayersDock, setShowLayersDock] = useState(true);
  const [showInspectorBar, setShowInspectorBar] = useState(true);
  const [showChatDock, setShowChatDock] = useState(true);
  const [cleanOutputMode, setCleanOutputMode] = useState(false);

  const allPanelsHidden = !showLayersDock && !showInspectorBar && !showChatDock;
  const toggleFocusLayout = () => {
    const nextShow = allPanelsHidden;
    setShowLayersDock(nextShow);
    setShowInspectorBar(nextShow);
    setShowChatDock(nextShow);
  };

  // Scenes & layers (persisted cleanly in localStorage)
  const [scenes, setScenes] = useState<StudioScene[]>(() => loadSavedScenes());
  const [activeSceneId, setActiveSceneId] = useState<string>(() => loadSavedScenes()[0]?.id || 'scene_main');
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);

  // Media assets (built-in studio plates + lazy user uploads)
  const [assets, setAssets] = useState<MediaAsset[]>(BUILTIN_ASSETS);

  // Real-time canvas & render status
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [liveFps, setLiveFps] = useState(0);
  const [isCanvasIdle, setIsCanvasIdle] = useState(true);

  // Lazy hardware media streams (only created when user explicitly activates them)
  const screenStreamRef = useRef<MediaStream | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const [screenVideoEl, setScreenVideoEl] = useState<HTMLVideoElement | null>(null);
  const [cameraVideoEl, setCameraVideoEl] = useState<HTMLVideoElement | null>(null);
  const [micActive, setMicActive] = useState(false);

  // Chat & real-time alerts
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pinnedMessageId, setPinnedMessageId] = useState<string | null>(null);
  const [alertSettings, setAlertSettings] = useState<AlertSettings>(() => loadSavedAlertSettings());
  const [alertQueue, setAlertQueue] = useState<LiveAlert[]>([]);
  const [activeAlert, setActiveAlert] = useState<LiveAlert | null>(null);

  // TikTok WebSocket bridge + optional preview simulator
  const [chatBridgeUrl, setChatBridgeUrl] = useState('ws://localhost:21213');
  const [chatBridgeStatus, setChatBridgeStatus] = useState<ChatBridgeStatus>('idle');
  const [chatBridgeMessage, setChatBridgeMessage] = useState<string | undefined>(undefined);
  const [demoFeedEnabled, setDemoFeedEnabled] = useState(false);

  // OBS WebSocket & Output configuration
  const [outputConfig, setOutputConfig] = useState<OutputConfig>(DEFAULT_OUTPUT_CONFIG);
  const [obsUrl, setObsUrl] = useState('ws://127.0.0.1:4455');
  const [obsPassword, setObsPassword] = useState('');
  const [obsState, setObsState] = useState<ObsStateSnapshot>({
    status: 'disconnected',
    scenes: [],
    currentScene: '',
    streaming: false,
    recording: false,
  });

  // Live session, local Chrome WebM recorder, and WebRTC WHIP publisher
  const [isBroadcastActive, setIsBroadcastActive] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);

  const [isWhipLive, setIsWhipLive] = useState(false);
  const [whipStatusMessage, setWhipStatusMessage] = useState<string | undefined>(undefined);
  const whipPcRef = useRef<RTCPeerConnection | null>(null);

  // Direct local FFmpeg RTMP relay (Restream / TikTok without OBS)
  const [rtmpStatus, setRtmpStatus] = useState<DirectRtmpStatus>('idle');
  const [rtmpStatusMessage, setRtmpStatusMessage] = useState<string | undefined>(undefined);
  const [stageDragOver, setStageDragOver] = useState(false);

  // Inline notification banner (never uses window.alert)
  const [notice, setNotice] = useState<string | null>(null);
  const showNotice = useCallback((text: string) => {
    setNotice(text);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 4200);
    return () => clearTimeout(t);
  }, [notice]);

  const profile = PERFORMANCE_PROFILES[profileId];

  const activeScene = useMemo(
    () => scenes.find((s) => s.id === activeSceneId) || scenes[0],
    [scenes, activeSceneId]
  );

  const selectedLayer = useMemo(
    () => activeScene?.layers.find((l) => l.id === selectedLayerId) || null,
    [activeScene, selectedLayerId]
  );

  const pinnedMessage = useMemo(
    () => messages.find((m) => m.id === pinnedMessageId) || null,
    [messages, pinnedMessageId]
  );

  // Persist scenes & alert settings with debounce so sliders/edits never stall the main thread
  useEffect(() => {
    const id = setTimeout(() => saveScenes(scenes), 600);
    return () => clearTimeout(id);
  }, [scenes]);

  useEffect(() => {
    const id = setTimeout(() => saveAlertSettings(alertSettings), 600);
    return () => clearTimeout(id);
  }, [alertSettings]);

  const handleFpsUpdate = useCallback((fps: number, idle: boolean) => {
    setLiveFps((prev) => (prev === fps ? prev : fps));
    setIsCanvasIdle((prev) => (prev === idle ? prev : idle));
  }, []);

  const handleExitCleanMode = useCallback(() => {
    setCleanOutputMode(false);
  }, []);

  // Subscribe to OBS WebSocket state
  useEffect(() => {
    return obsBridge.subscribe(setObsState);
  }, []);

  // Broadcast elapsed timer (only ticks while actively broadcasting or recording)
  const isAnyOutputLive =
    isBroadcastActive ||
    isRecording ||
    isWhipLive ||
    obsState.streaming ||
    rtmpStatus === 'live';
  useEffect(() => {
    if (!isAnyOutputLive) {
      setElapsedSec(0);
      return;
    }
    const id = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [isAnyOutputLive]);

  // Alert queue processor
  useEffect(() => {
    if (activeAlert || alertQueue.length === 0) return;
    const [next, ...rest] = alertQueue;
    const stamped: LiveAlert = { ...next, createdAt: Date.now() };
    setActiveAlert(stamped);
    setAlertQueue(rest);

    if (alertSettings.enabled && alertSettings.soundEnabled) {
      audioEngine.playAlertSound(stamped.kind, alertSettings.volume);
    }

    const timer = setTimeout(() => {
      setActiveAlert(null);
    }, alertSettings.durationMs);

    return () => clearTimeout(timer);
  }, [activeAlert, alertQueue, alertSettings]);

  const triggerAlert = useCallback(
    (kind: AlertKind, username: string, detail: string, coins?: number) => {
      if (!alertSettings.enabled) return;

      const template =
        kind === 'gift'
          ? alertSettings.giftTemplate
          : kind === 'follow'
          ? alertSettings.followTemplate
          : kind === 'share'
          ? alertSettings.shareTemplate
          : '{user} alcanzó {detail}';

      const title = template
        .replace('{user}', `@${username}`)
        .replace('{detail}', detail);

      const subtitle =
        kind === 'gift' && coins
          ? `${detail} · ${coins.toLocaleString('es-ES')} monedas`
          : detail;

      setAlertQueue((prev) => [
        ...prev.slice(-6),
        {
          id: `al_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          kind,
          username,
          title,
          subtitle,
          coins,
          createdAt: Date.now(),
        },
      ]);
    },
    [alertSettings]
  );

  const handleIncomingLiveEvent = useCallback(
    (evt: IncomingLiveEvent) => {
      if (evt.chat) {
        setMessages((prev) => [...prev.slice(-119), evt.chat!]);
      }
      if (evt.alert) {
        triggerAlert(evt.alert.kind, evt.alert.username, evt.alert.detail, evt.alert.coins);
      }
    },
    [triggerAlert]
  );

  // Optional demo event generator (strictly off by default — zero background timers!)
  useEffect(() => {
    if (!demoFeedEnabled) return;
    const id = setInterval(() => {
      handleIncomingLiveEvent(createSampleDemoEvent());
    }, 3400);
    return () => clearInterval(id);
  }, [demoFeedEnabled, handleIncomingLiveEvent]);

  // Cleanup all hardware tracks & object URLs on unmount
  useEffect(() => {
    return () => {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      cameraStreamRef.current?.getTracks().forEach((t) => t.stop());
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
      tiktokChatBridge.disconnect();
      obsBridge.disconnect();
      directRtmpClient.stop(false);
      audioEngine.dispose();
    };
  }, []);

  // Scene & Layer mutation helpers
  const updateActiveScene = useCallback(
    (updater: (scene: StudioScene) => StudioScene) => {
      setScenes((prev) =>
        prev.map((s) => (s.id === activeScene.id ? updater(s) : s))
      );
    },
    [activeScene.id]
  );

  const handleUpdateLayer = useCallback(
    (layerId: string, patch: Partial<StudioLayer>) => {
      updateActiveScene((scene) => ({
        ...scene,
        layers: scene.layers.map((l) => (l.id === layerId ? { ...l, ...patch } : l)),
      }));
    },
    [updateActiveScene]
  );

  const handleMoveLayer = useCallback(
    (layerId: string, direction: 'up' | 'down') => {
      updateActiveScene((scene) => {
        const idx = scene.layers.findIndex((l) => l.id === layerId);
        if (idx === -1) return scene;
        const target = direction === 'up' ? idx + 1 : idx - 1;
        if (target < 0 || target >= scene.layers.length) return scene;
        const next = [...scene.layers];
        const [item] = next.splice(idx, 1);
        next.splice(target, 0, item);
        return { ...scene, layers: next };
      });
    },
    [updateActiveScene]
  );

  const handleDeleteLayer = useCallback(
    (layerId: string) => {
      updateActiveScene((scene) => ({
        ...scene,
        layers: scene.layers.filter((l) => l.id !== layerId),
      }));
      if (selectedLayerId === layerId) setSelectedLayerId(null);
    },
    [updateActiveScene, selectedLayerId]
  );

  // Keyboard Delete shortcut for selected unlocked layer
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedLayer && !selectedLayer.locked) {
        handleDeleteLayer(selectedLayer.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedLayer, handleDeleteLayer]);

  // Lazy hardware capture: Screen Share
  const stopScreenCapture = useCallback(() => {
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;
    if (screenVideoEl) {
      screenVideoEl.pause();
      screenVideoEl.srcObject = null;
    }
    setScreenVideoEl(null);
  }, [screenVideoEl]);

  const startScreenCapture = useCallback(async (): Promise<boolean> => {
    if (screenStreamRef.current) return true;
    if (!navigator.mediaDevices?.getDisplayMedia) {
      showNotice('Tu navegador no admite captura de pantalla en este contexto.');
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          frameRate: { ideal: profile.fps, max: profile.fps },
          width: { max: 1920 },
          height: { max: 1080 },
        },
        audio: outputConfig.systemAudioEnabled,
      });
      const vid = document.createElement('video');
      vid.srcObject = stream;
      vid.muted = true;
      vid.playsInline = true;
      await vid.play();

      const [videoTrack] = stream.getVideoTracks();
      if (videoTrack) {
        videoTrack.onended = () => {
          stopScreenCapture();
        };
      }

      screenStreamRef.current = stream;
      setScreenVideoEl(vid);
      return true;
    } catch {
      showNotice('Captura de pantalla cancelada o bloqueada por permisos.');
      return false;
    }
  }, [profile.fps, outputConfig.systemAudioEnabled, showNotice, stopScreenCapture]);

  // Lazy hardware capture: Webcam
  const stopCameraCapture = useCallback(() => {
    cameraStreamRef.current?.getTracks().forEach((t) => t.stop());
    cameraStreamRef.current = null;
    if (cameraVideoEl) {
      cameraVideoEl.pause();
      cameraVideoEl.srcObject = null;
    }
    setCameraVideoEl(null);
  }, [cameraVideoEl]);

  const startCameraCapture = useCallback(async (): Promise<boolean> => {
    if (cameraStreamRef.current) return true;
    if (!navigator.mediaDevices?.getUserMedia) {
      showNotice('Cámara web no disponible en este navegador.');
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: Math.min(1280, profile.widthHorizontal) },
          height: { ideal: Math.min(720, profile.heightHorizontal) },
          frameRate: { ideal: profile.fps, max: profile.fps },
        },
        audio: false,
      });
      const vid = document.createElement('video');
      vid.srcObject = stream;
      vid.muted = true;
      vid.playsInline = true;
      await vid.play();

      cameraStreamRef.current = stream;
      setCameraVideoEl(vid);
      return true;
    } catch {
      showNotice('No se pudo activar la cámara. Verifica los permisos en Chrome.');
      return false;
    }
  }, [profile.widthHorizontal, profile.heightHorizontal, profile.fps, showNotice]);

  // Lazy hardware capture: Microphone
  const toggleMicrophone = useCallback(async () => {
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
      setMicActive(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      micStreamRef.current = stream;
      setMicActive(true);
    } catch {
      showNotice('No se pudo activar el micrófono. Verifica los permisos en Chrome.');
    }
  }, [showNotice]);

  // Add layer on demand
  const handleAddLayer = useCallback(
    async (type: LayerType) => {
      if (type === 'screen') {
        const ok = await startScreenCapture();
        if (!ok) return;
      } else if (type === 'camera') {
        const ok = await startCameraCapture();
        if (!ok) return;
      }

      const id = `layer_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const defaults: Record<LayerType, Omit<StudioLayer, 'id'>> = {
        screen: {
          name: 'Compartir Pantalla',
          type: 'screen',
          x: 4,
          y: 18,
          width: 92,
          height: 52,
          opacity: 1,
          borderRadius: 12,
          rotation: 0,
          animation: 'none',
          animationSpeed: 1,
          visible: true,
          locked: false,
          fit: 'contain',
        },
        camera: {
          name: 'Cámara Web',
          type: 'camera',
          x: 62,
          y: 62,
          width: 32,
          height: 28,
          opacity: 1,
          borderRadius: 16,
          rotation: 0,
          animation: 'none',
          animationSpeed: 1,
          visible: true,
          locked: false,
          fit: 'cover',
          mirror: true,
        },
        image: {
          name: 'Imagen',
          type: 'image',
          x: 15,
          y: 25,
          width: 70,
          height: 40,
          opacity: 1,
          borderRadius: 12,
          rotation: 0,
          animation: 'none',
          animationSpeed: 1,
          visible: true,
          locked: false,
          fit: 'contain',
        },
        video: {
          name: 'Video',
          type: 'video',
          x: 10,
          y: 22,
          width: 80,
          height: 45,
          opacity: 1,
          borderRadius: 12,
          rotation: 0,
          animation: 'none',
          animationSpeed: 1,
          visible: true,
          locked: false,
          fit: 'cover',
          loop: true,
          muted: true,
          playing: true,
        },
        text: {
          name: 'Rótulo de Texto',
          type: 'text',
          x: 10,
          y: 12,
          width: 80,
          height: 10,
          opacity: 0.96,
          borderRadius: 10,
          rotation: 0,
          animation: 'none',
          animationSpeed: 1,
          visible: true,
          locked: false,
          fit: 'contain',
          textContent: 'Nuevo rótulo en directo',
          fontSize: 30,
          fontWeight: 600,
          textColor: '#F4F6FA',
          bgColor: '#0B0D11',
          bgOpacity: 0.78,
          textAlign: 'center',
        },
        'chat-overlay': {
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
        'alert-overlay': {
          name: 'Caja de Alertas',
          type: 'alert-overlay',
          x: 8,
          y: 18,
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
      };

      const newLayer: StudioLayer = { id, ...defaults[type] };
      updateActiveScene((scene) => ({
        ...scene,
        layers: [...scene.layers, newLayer],
      }));
      setSelectedLayerId(id);
    },
    [startScreenCapture, startCameraCapture, updateActiveScene]
  );

  // Upload local images/videos & insert directly into scene + library
  const handleUploadFiles = useCallback(
    (files: FileList) => {
      const newAssets: MediaAsset[] = [];
      const newLayers: StudioLayer[] = [];

      Array.from(files).forEach((file, idx) => {
        const isVideo = file.type.startsWith('video/');
        const isImage = file.type.startsWith('image/');
        if (!isVideo && !isImage) return;

        const objectUrl = URL.createObjectURL(file);
        const assetId = `local_${Date.now()}_${idx}`;
        const mb = (file.size / (1024 * 1024)).toFixed(1);

        newAssets.push({
          id: assetId,
          name: file.name,
          kind: isVideo ? 'video' : 'image',
          src: objectUrl,
          sizeLabel: `${mb} MB`,
        });

        newLayers.push({
          id: `layer_${Date.now()}_${idx}`,
          name: file.name.replace(/\.[^/.]+$/, ''),
          type: isVideo ? 'video' : 'image',
          x: 10,
          y: 20,
          width: 80,
          height: 45,
          opacity: 1,
          borderRadius: 12,
          rotation: 0,
          animation: 'none',
          animationSpeed: 1,
          visible: true,
          locked: false,
          fit: isVideo ? 'cover' : 'contain',
          src: objectUrl,
          mediaAssetId: assetId,
          loop: true,
          muted: true,
          playing: true,
        });
      });

      if (newAssets.length > 0) {
        setAssets((prev) => [...newAssets, ...prev]);
        if (activeTab === 'studio') {
          updateActiveScene((scene) => ({
            ...scene,
            layers: [...scene.layers, ...newLayers],
          }));
          setSelectedLayerId(newLayers[newLayers.length - 1].id);
        }
        showNotice(
          newAssets.length === 1
            ? `Archivo "${newAssets[0].name}" cargado localmente.`
            : `${newAssets.length} archivos cargados localmente.`
        );
      }
    },
    [activeTab, updateActiveScene, showNotice]
  );

  // Instant Ctrl+V clipboard image paste directly into the active studio scene
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const files = e.clipboardData?.files;
      if (files && files.length > 0) {
        handleUploadFiles(files);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [handleUploadFiles]);

  const handleAddAssetToScene = useCallback(
    (asset: MediaAsset, animation: LayerAnimation) => {
      const id = `layer_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const newLayer: StudioLayer = {
        id,
        name: asset.name,
        type: asset.kind,
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        opacity: 1,
        borderRadius: 0,
        rotation: 0,
        animation,
        animationSpeed: 1,
        visible: true,
        locked: false,
        fit: 'cover',
        src: asset.src,
        mediaAssetId: asset.id,
        loop: true,
        muted: true,
        playing: true,
      };
      updateActiveScene((scene) => ({
        ...scene,
        layers: [...scene.layers, newLayer],
      }));
      setSelectedLayerId(id);
      setActiveTab('studio');
    },
    [updateActiveScene]
  );

  const handleDeleteAsset = useCallback(
    (assetId: string) => {
      const target = assets.find((a) => a.id === assetId);
      if (target && target.src.startsWith('blob:')) {
        URL.revokeObjectURL(target.src);
      }
      setAssets((prev) => prev.filter((a) => a.id !== assetId));
      setScenes((prev) =>
        prev.map((sc) => ({
          ...sc,
          layers: sc.layers.filter((l) => l.mediaAssetId !== assetId),
        }))
      );
    },
    [assets]
  );

  // Scene CRUD
  const handleCreateScene = () => {
    const id = `scene_${Date.now()}`;
    const next: StudioScene = {
      id,
      name: `Escena ${scenes.length + 1}`,
      bgColor: '#0E1015',
      layers: [],
    };
    setScenes((prev) => [...prev, next]);
    setActiveSceneId(id);
    setSelectedLayerId(null);
  };

  const handleDuplicateScene = () => {
    const id = `scene_${Date.now()}`;
    const copy: StudioScene = {
      ...activeScene,
      id,
      name: `${activeScene.name} (copia)`,
      layers: activeScene.layers.map((l, idx) => ({ ...l, id: `${l.id}_c_${idx}` })),
    };
    setScenes((prev) => [...prev, copy]);
    setActiveSceneId(id);
    setSelectedLayerId(null);
  };

  const handleDeleteScene = (id: string) => {
    if (scenes.length <= 1) return;
    const remaining = scenes.filter((s) => s.id !== id);
    setScenes(remaining);
    if (activeSceneId === id) {
      setActiveSceneId(remaining[0].id);
      setSelectedLayerId(null);
    }
  };

  // Assemble combined output MediaStream (Canvas video + optional Mic/Screen audio)
  const buildOutputMediaStream = useCallback((): MediaStream | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const videoStream = canvas.captureStream(profile.fps);
    const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];

    if (micStreamRef.current) {
      tracks.push(...micStreamRef.current.getAudioTracks());
    }
    if (screenStreamRef.current && outputConfig.systemAudioEnabled) {
      tracks.push(...screenStreamRef.current.getAudioTracks());
    }

    return new MediaStream(tracks);
  }, [profile.fps, outputConfig.systemAudioEnabled]);

  // Local Chrome MediaRecorder (VP9 / VP8 hardware-accelerated WebM)
  const handleToggleRecord = useCallback(() => {
    if (isRecording && recorderRef.current) {
      recorderRef.current.stop();
      setIsRecording(false);
      return;
    }

    const stream = buildOutputMediaStream();
    if (!stream) {
      showNotice('Abre la pestaña Estudio para iniciar la grabación del lienzo.');
      return;
    }

    const mimeCandidates = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
    ];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';

    try {
      const recorder = new MediaRecorder(stream, {
        ...(mimeType ? { mimeType } : {}),
        videoBitsPerSecond: profile.videoBitsPerSecond,
      });
      recordedChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: mimeType || 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `pulsolive_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.webm`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        showNotice('Grabación WebM descargada en tu equipo.');
      };

      recorder.start(1000);
      recorderRef.current = recorder;
      setIsRecording(true);
      showNotice(`Grabando a ${profile.shortLabel} (${profile.bitrateLabel}).`);
    } catch {
      showNotice('No se pudo iniciar MediaRecorder en este navegador.');
    }
  }, [isRecording, buildOutputMediaStream, profile, showNotice]);

  // Direct Low-Latency WebRTC WHIP Publisher
  const stopWhipStream = useCallback(() => {
    if (whipPcRef.current) {
      whipPcRef.current.close();
      whipPcRef.current = null;
    }
    setIsWhipLive(false);
    setWhipStatusMessage('Transmisión WHIP detenida.');
  }, []);

  const handleToggleWhipStream = useCallback(async () => {
    if (isWhipLive) {
      stopWhipStream();
      return;
    }

    const url = outputConfig.whipUrl.trim();
    if (!url) {
      showNotice('Ingresa una URL de servidor WHIP o conecta OBS Studio.');
      return;
    }

    const stream = buildOutputMediaStream();
    if (!stream) {
      showNotice('Vuelve al Estudio para inicializar el lienzo antes de emitir.');
      return;
    }

    try {
      setWhipStatusMessage('Negociando conexión WebRTC de baja latencia…');
      const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
      });
      whipPcRef.current = pc;

      stream.getTracks().forEach((track) => {
        const sender = pc.addTrack(track, stream);
        if (track.kind === 'video') {
          const params = sender.getParameters();
          if (!params.encodings || params.encodings.length === 0) {
            params.encodings = [{}];
          }
          params.encodings[0].maxBitrate = profile.videoBitsPerSecond;
          params.encodings[0].maxFramerate = profile.fps;
          sender.setParameters(params).catch(() => {});
        }
      });

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      const headers: Record<string, string> = { 'Content-Type': 'application/sdp' };
      if (outputConfig.whipToken.trim()) {
        headers.Authorization = `Bearer ${outputConfig.whipToken.trim()}`;
      }

      const res = await fetch(url, {
        method: 'POST',
        headers,
        body: offer.sdp,
      });

      if (!res.ok) {
        throw new Error(`Servidor WHIP respondió ${res.status}`);
      }

      const answerSdp = await res.text();
      await pc.setRemoteDescription({ type: 'answer', sdp: answerSdp });
      setIsWhipLive(true);
      setWhipStatusMessage('Transmitiendo en directo por WebRTC WHIP.');
    } catch (err) {
      stopWhipStream();
      const msg = err instanceof Error ? err.message : 'Error de red WHIP';
      setWhipStatusMessage(`No se pudo iniciar WHIP: ${msg}`);
    }
  }, [isWhipLive, stopWhipStream, outputConfig, buildOutputMediaStream, profile, showNotice]);

  // Direct RTMP relay toggle (Restream / TikTok via local FFmpeg server, zero OBS)
  const handleToggleDirectRtmp = useCallback(() => {
    if (rtmpStatus === 'live' || rtmpStatus === 'connecting') {
      directRtmpClient.stop(true);
      setRtmpStatus('idle');
      return;
    }

    if (!outputConfig.rtmpServer.trim() || !outputConfig.streamKey.trim()) {
      setActiveTab('output');
      showNotice('Pega tu clave de Restream o TikTok en "OBS y Salida" para emitir directo.');
      return;
    }

    const stream = buildOutputMediaStream();
    if (!stream) {
      showNotice('Abre el Estudio para inicializar el lienzo antes de emitir.');
      return;
    }

    directRtmpClient.start({
      stream,
      rtmpServer: outputConfig.rtmpServer,
      streamKey: outputConfig.streamKey,
      fps: profile.fps,
      videoBitsPerSecond: profile.videoBitsPerSecond,
      onStatus: (nextStatus, msg) => {
        setRtmpStatus(nextStatus);
        setRtmpStatusMessage(msg);
        if (msg) showNotice(msg);
      },
    });
  }, [rtmpStatus, outputConfig.rtmpServer, outputConfig.streamKey, buildOutputMediaStream, profile, showNotice]);

  // Top-bar primary CTA: Prioritize Direct RTMP key (no OBS), then OBS, then WHIP, then local session
  const handlePrimaryBroadcastToggle = async () => {
    if (rtmpStatus === 'live' || rtmpStatus === 'connecting') {
      handleToggleDirectRtmp();
      return;
    }
    if (outputConfig.streamKey.trim()) {
      handleToggleDirectRtmp();
      return;
    }
    if (obsState.status === 'connected') {
      await obsBridge.toggleStream();
      return;
    }
    if (outputConfig.whipUrl.trim()) {
      await handleToggleWhipStream();
      return;
    }
    setIsBroadcastActive((prev) => {
      const next = !prev;
      showNotice(
        next
          ? 'Sesión activa. Pega tu clave de Restream/TikTok en "OBS y Salida" para emitir directo sin OBS.'
          : 'Sesión de emisión finalizada.'
      );
      return next;
    });
  };

  // Host chat message
  const handleSendHostMessage = (text: string) => {
    const msg: ChatMessage = {
      id: `host_${Date.now()}`,
      username: 'Anfitrión',
      role: 'host',
      text,
      timestamp: nowTimeString(),
    };
    setMessages((prev) => [...prev.slice(-119), msg]);
  };

  const handleTogglePin = (msg: ChatMessage) => {
    setPinnedMessageId((prev) => (prev === msg.id ? null : msg.id));
  };

  const canvasW = aspect === '9:16' ? profile.widthVertical : profile.widthHorizontal;
  const canvasH = aspect === '9:16' ? profile.heightVertical : profile.heightHorizontal;

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#0B0D11] text-[#F4F6FA]">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-8 border-b border-[#222733] bg-[#0F1219] px-6">
        {/* Zone 1: Single text element Brand wordmark */}
        <a
          href="#estudio"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('studio');
          }}
          className="text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          PulsoLive
        </a>

        {/* Zone 2: 4 clean single-line navigation links */}
        <nav className="flex items-center gap-7 text-sm font-medium">
          {(
            [
              { id: 'studio', label: 'Estudio' },
              { id: 'media', label: 'Medios' },
              { id: 'alerts', label: 'Alertas' },
              { id: 'output', label: 'OBS y Salida' },
            ] as { id: WorkspaceTab; label: string }[]
          ).map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative py-4 transition-colors whitespace-nowrap shrink-0 ${
                  active ? 'text-white' : 'text-[#9AA3B5] hover:text-white'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute inset-x-0 bottom-0 h-0.5 bg-[#FE2C55]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary CTA action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={handlePrimaryBroadcastToggle}
            className={`rounded-md px-4 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 ${
              isBroadcastActive || isWhipLive || obsState.streaming || rtmpStatus === 'live'
                ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                : 'bg-[#FE2C55] hover:bg-[#E1244A]'
            }`}
          >
            {isBroadcastActive || isWhipLive || obsState.streaming || rtmpStatus === 'live'
              ? `Detener emisión · ${formatElapsed(elapsedSec)}`
              : rtmpStatus === 'connecting'
              ? 'Conectando RTMP…'
              : 'Iniciar emisión'}
          </button>
        </div>
      </header>

      {/* Non-blocking studio feedback bar */}
      {notice && (
        <div className="flex shrink-0 items-center justify-between border-b border-[#2A3142] bg-[#161B26] px-6 py-2 text-xs text-[#E5E9F2]">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-[#9AA3B5] hover:text-white"
          >
            Cerrar
          </button>
        </div>
      )}

      {/* Main Workspace Area — Studio stays mounted (hidden when switching tabs) so active canvas/streams never drop */}
      <main className="relative flex min-h-0 flex-1 overflow-hidden">
        <div
          className={`flex h-full w-full min-h-0 ${
            activeTab === 'studio' || cleanOutputMode ? 'flex' : 'hidden'
          }`}
        >
          {/* Left Panel: Scenes & Layers */}
          {showLayersDock && (
            <LayerPanel
              scenes={scenes}
              activeSceneId={activeScene.id}
              onSelectScene={(id) => {
                setActiveSceneId(id);
                setSelectedLayerId(null);
              }}
              onCreateScene={handleCreateScene}
              onDuplicateScene={handleDuplicateScene}
              onDeleteScene={handleDeleteScene}
              layers={activeScene.layers}
              selectedLayerId={selectedLayerId}
              onSelectLayer={setSelectedLayerId}
              onAddLayer={handleAddLayer}
              onUploadFiles={handleUploadFiles}
              onUpdateLayer={handleUpdateLayer}
              onMoveLayer={handleMoveLayer}
              onDeleteLayer={handleDeleteLayer}
              screenActive={Boolean(screenVideoEl)}
              cameraActive={Boolean(cameraVideoEl)}
            />
          )}

          {/* Center: Studio Toolbar + Canvas Stage + Precision Layer Inspector */}
          <section className="flex min-w-0 flex-1 flex-col bg-[#0B0D11]">
            {/* Studio Workspace Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#222733] bg-[#0F1219] px-4 py-2.5">
              {/* Left controls: Left sidebar toggle + Aspect + Resource Profile */}
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowLayersDock((v) => !v)}
                  aria-pressed={showLayersDock}
                  aria-label={showLayersDock ? 'Ocultar panel de escenas y capas' : 'Mostrar panel de escenas y capas'}
                  title={showLayersDock ? 'Ocultar panel izquierdo (Escenas y Capas)' : 'Mostrar panel izquierdo (Escenas y Capas)'}
                  className={`flex h-8 w-8 items-center justify-center rounded-md border transition-colors ${
                    showLayersDock
                      ? 'border-[#262B38] bg-[#161A23] text-[#CBD2E1] hover:text-white'
                      : 'border-[#FE2C55]/60 bg-[#FE2C55]/15 text-white'
                  }`}
                >
                  {showLayersDock ? (
                    <PanelLeftClose className="h-4 w-4" />
                  ) : (
                    <PanelLeftOpen className="h-4 w-4" />
                  )}
                </button>

                <div className="flex items-center gap-0.5 rounded-md bg-[#171B24] p-0.5">
                  <button
                    type="button"
                    onClick={() => setAspect('9:16')}
                    className={`rounded px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${
                      aspect === '9:16'
                        ? 'bg-[#262D3E] text-white'
                        : 'text-[#8E98AE] hover:text-white'
                    }`}
                  >
                    9:16 TikTok
                  </button>
                  <button
                    type="button"
                    onClick={() => setAspect('16:9')}
                    className={`rounded px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${
                      aspect === '16:9'
                        ? 'bg-[#262D3E] text-white'
                        : 'text-[#8E98AE] hover:text-white'
                    }`}
                  >
                    16:9 Horizontal
                  </button>
                </div>

                <select
                  aria-label="Perfil de rendimiento"
                  value={profileId}
                  onChange={(e) => setProfileId(e.target.value as PerformanceProfileId)}
                  className="rounded-md border border-[#262B38] bg-[#161A23] px-2.5 py-1.5 text-xs text-[#DCE1EC] outline-none focus:border-[#FE2C55]"
                >
                  <option value="eco">Eco · 480p 24fps (1.2 Mbps)</option>
                  <option value="balanced">Balanceado · 720p 30fps (2.5 Mbps)</option>
                  <option value="crisp">Nítido · 1080p 30fps (4.0 Mbps)</option>
                </select>

                <span className="hidden font-mono text-[11px] text-[#8E98AE] tabular-nums xl:inline">
                  {canvasW}×{canvasH} · {isCanvasIdle ? 'Reposo' : `${liveFps || profile.fps} fps`}
                </span>
              </div>

              {/* Right controls: Hardware toggles + Recording + Clean OBS + Chat Dock toggle */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    screenVideoEl ? stopScreenCapture() : handleAddLayer('screen')
                  }
                  title={screenVideoEl ? 'Detener pantalla compartida' : 'Compartir pantalla'}
                  className={`flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium whitespace-nowrap ${
                    screenVideoEl
                      ? 'border-[#16A34A]/60 bg-[#16A34A]/15 text-[#86EFAC]'
                      : 'border-[#262B38] bg-[#161A23] text-[#CBD2E1] hover:text-white'
                  }`}
                >
                  {screenVideoEl ? <MonitorOff className="h-3.5 w-3.5" /> : <Monitor className="h-3.5 w-3.5" />}
                  <span className="hidden sm:inline">Pantalla</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    cameraVideoEl ? stopCameraCapture() : handleAddLayer('camera')
                  }
                  title={cameraVideoEl ? 'Apagar cámara' : 'Activar cámara'}
                  className={`flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium whitespace-nowrap ${
                    cameraVideoEl
                      ? 'border-[#16A34A]/60 bg-[#16A34A]/15 text-[#86EFAC]'
                      : 'border-[#262B38] bg-[#161A23] text-[#CBD2E1] hover:text-white'
                  }`}
                >
                  {cameraVideoEl ? <CameraOff className="h-3.5 w-3.5" /> : <Camera className="h-3.5 w-3.5" />}
                  <span className="hidden sm:inline">Cámara</span>
                </button>

                <button
                  type="button"
                  onClick={toggleMicrophone}
                  title={micActive ? 'Silenciar micrófono' : 'Activar micrófono'}
                  className={`flex h-8 w-8 items-center justify-center rounded-md border ${
                    micActive
                      ? 'border-[#16A34A]/60 bg-[#16A34A]/15 text-[#86EFAC]'
                      : 'border-[#262B38] bg-[#161A23] text-[#CBD2E1] hover:text-white'
                  }`}
                >
                  {micActive ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
                </button>

                <button
                  type="button"
                  onClick={handleToggleRecord}
                  title={isRecording ? 'Detener grabación WebM' : 'Grabar WebM local'}
                  className={`flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium whitespace-nowrap ${
                    isRecording
                      ? 'border-[#DC2626] bg-[#DC2626]/20 text-white'
                      : 'border-[#262B38] bg-[#161A23] text-[#CBD2E1] hover:text-white'
                  }`}
                >
                  {isRecording ? (
                    <Square className="h-3 w-3 fill-current text-[#FE2C55]" />
                  ) : (
                    <Circle className="h-3 w-3 fill-[#FE2C55] text-[#FE2C55]" />
                  )}
                  <span className="hidden md:inline">{isRecording ? 'Parar Rec' : 'Grabar'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCleanOutputMode(true)}
                  title="Vista limpia sin interfaz para capturar en OBS Studio"
                  className="flex h-8 items-center gap-1.5 rounded-md border border-[#262B38] bg-[#161A23] px-2.5 text-xs font-medium text-[#CBD2E1] hover:border-[#3A4358] hover:text-white whitespace-nowrap"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span className="hidden lg:inline">Vista OBS</span>
                </button>

                {/* Panel visibility group for clean workspace */}
                <div className="flex items-center gap-1 border-l border-[#222733] pl-1.5">
                  <button
                    type="button"
                    onClick={() => setShowInspectorBar((v) => !v)}
                    aria-pressed={showInspectorBar}
                    aria-label={showInspectorBar ? 'Ocultar barra inferior de propiedades' : 'Mostrar barra inferior de propiedades'}
                    title={showInspectorBar ? 'Ocultar propiedades inferiores' : 'Mostrar propiedades inferiores'}
                    className={`flex h-8 w-8 items-center justify-center rounded-md border transition-colors ${
                      showInspectorBar
                        ? 'border-[#262B38] bg-[#161A23] text-[#CBD2E1] hover:text-white'
                        : 'border-[#FE2C55]/60 bg-[#FE2C55]/15 text-white'
                    }`}
                  >
                    {showInspectorBar ? (
                      <PanelBottomClose className="h-4 w-4" />
                    ) : (
                      <PanelBottomOpen className="h-4 w-4" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={toggleFocusLayout}
                    aria-pressed={allPanelsHidden}
                    aria-label={allPanelsHidden ? 'Mostrar todos los paneles' : 'Ocultar todos los paneles'}
                    title={allPanelsHidden ? 'Restaurar todos los paneles' : 'Vista limpia (ocultar todas las barras)'}
                    className={`flex h-8 w-8 items-center justify-center rounded-md border transition-colors ${
                      allPanelsHidden
                        ? 'border-[#FE2C55]/60 bg-[#FE2C55]/15 text-white'
                        : 'border-[#262B38] bg-[#161A23] text-[#CBD2E1] hover:text-white'
                    }`}
                  >
                    {allPanelsHidden ? (
                      <Minimize2 className="h-3.5 w-3.5" />
                    ) : (
                      <Maximize2 className="h-3.5 w-3.5" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowChatDock((v) => !v)}
                    aria-pressed={showChatDock}
                    aria-label={showChatDock ? 'Ocultar panel de chat' : 'Mostrar panel de chat'}
                    title={showChatDock ? 'Ocultar panel derecho (Chat y Alertas)' : 'Mostrar panel derecho (Chat y Alertas)'}
                    className={`flex h-8 w-8 items-center justify-center rounded-md border transition-colors ${
                      showChatDock
                        ? 'border-[#262B38] bg-[#161A23] text-[#CBD2E1] hover:text-white'
                        : 'border-[#FE2C55]/60 bg-[#FE2C55]/15 text-white'
                    }`}
                  >
                    {showChatDock ? (
                      <PanelRightClose className="h-4 w-4" />
                    ) : (
                      <PanelRightOpen className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Hardware-Accelerated Interactive Canvas Stage (supports direct file Drag & Drop) */}
            <div
              onDragOver={(e) => {
                if (e.dataTransfer.types.includes('Files')) {
                  e.preventDefault();
                  setStageDragOver(true);
                }
              }}
              onDragLeave={() => setStageDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setStageDragOver(false);
                if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                  handleUploadFiles(e.dataTransfer.files);
                }
              }}
              className={`relative min-h-0 flex-1 overflow-hidden ${
                stageDragOver ? 'ring-2 ring-inset ring-[#FE2C55]' : ''
              }`}
            >
              <CanvasStage
                scene={activeScene}
                aspect={aspect}
                profile={profile}
                selectedLayerId={selectedLayerId}
                onSelectLayer={setSelectedLayerId}
                onUpdateLayer={handleUpdateLayer}
                screenVideoEl={screenVideoEl}
                cameraVideoEl={cameraVideoEl}
                chatMessages={messages}
                pinnedMessage={pinnedMessage}
                activeAlert={activeAlert}
                alertSettings={alertSettings}
                chromaMode={outputConfig.chromaMode}
                isLiveOrRecording={isAnyOutputLive}
                pauseWhenHidden={outputConfig.pauseWhenHidden}
                cleanOutputMode={cleanOutputMode}
                onExitCleanMode={handleExitCleanMode}
                canvasRef={canvasRef}
                onFpsUpdate={handleFpsUpdate}
              />
            </div>

            {/* Compact Precision Layer Inspector */}
            {showInspectorBar && (
              <InspectorPanel
                layer={selectedLayer}
                onUpdateLayer={handleUpdateLayer}
              />
            )}
          </section>

          {/* Right Panel: Integrated TikTok Live Chat & Real-Time Alerts */}
          {showChatDock && (
            <ChatAlertsPanel
              messages={messages}
              pinnedMessageId={pinnedMessageId}
              onSendHostMessage={handleSendHostMessage}
              onTogglePin={handleTogglePin}
              onClearChat={() => {
                setMessages([]);
                setPinnedMessageId(null);
              }}
              onTriggerAlert={triggerAlert}
              chatBridgeUrl={chatBridgeUrl}
              onChangeChatBridgeUrl={setChatBridgeUrl}
              chatBridgeStatus={chatBridgeStatus}
              chatBridgeMessage={chatBridgeMessage}
              onConnectChatBridge={() =>
                tiktokChatBridge.connect(
                  chatBridgeUrl,
                  handleIncomingLiveEvent,
                  (status, msg) => {
                    setChatBridgeStatus(status);
                    setChatBridgeMessage(msg);
                  }
                )
              }
              onDisconnectChatBridge={() => {
                tiktokChatBridge.disconnect();
                setChatBridgeStatus('idle');
                setChatBridgeMessage(undefined);
              }}
              demoFeedEnabled={demoFeedEnabled}
              onToggleDemoFeed={() => setDemoFeedEnabled((v) => !v)}
            />
          )}
        </div>

        {/* Media Library View */}
        {activeTab === 'media' && !cleanOutputMode && (
          <MediaLibraryView
            assets={assets}
            onUploadFiles={handleUploadFiles}
            onAddAssetToScene={handleAddAssetToScene}
            onDeleteAsset={handleDeleteAsset}
          />
        )}

        {/* Alerts Configuration View */}
        {activeTab === 'alerts' && !cleanOutputMode && (
          <AlertsConfigView
            settings={alertSettings}
            onUpdateSettings={(patch) =>
              setAlertSettings((prev) => ({ ...prev, ...patch }))
            }
            onTestAlert={(kind, user, detail, coins) => {
              triggerAlert(kind, user, detail, coins);
              setActiveTab('studio');
            }}
          />
        )}

        {/* OBS Studio & Output View */}
        {activeTab === 'output' && !cleanOutputMode && (
          <OutputObsView
            profileId={profileId}
            onChangeProfile={setProfileId}
            outputConfig={outputConfig}
            onUpdateOutputConfig={(patch) =>
              setOutputConfig((prev) => ({ ...prev, ...patch }))
            }
            obsState={obsState}
            obsUrl={obsUrl}
            obsPassword={obsPassword}
            onChangeObsUrl={setObsUrl}
            onChangeObsPassword={setObsPassword}
            onConnectObs={() => obsBridge.connect(obsUrl, obsPassword)}
            onDisconnectObs={() => obsBridge.disconnect()}
            onObsSelectScene={(name) => obsBridge.setScene(name)}
            onObsToggleStream={() => obsBridge.toggleStream()}
            onObsToggleRecord={() => obsBridge.toggleRecord()}
            onOpenCleanOutput={() => setCleanOutputMode(true)}
            isRecording={isRecording}
            onToggleRecord={handleToggleRecord}
            isWhipLive={isWhipLive}
            whipStatusMessage={whipStatusMessage}
            onToggleWhipStream={handleToggleWhipStream}
            rtmpStatus={rtmpStatus}
            rtmpStatusMessage={rtmpStatusMessage}
            onToggleDirectRtmp={handleToggleDirectRtmp}
          />
        )}
      </main>
    </div>
  );
}
