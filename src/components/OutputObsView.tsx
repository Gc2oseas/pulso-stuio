import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Laptop,
  Radio,
  RefreshCw,
  Square,
  Terminal,
  Video,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  ChromaMode,
  OutputConfig,
  PERFORMANCE_PROFILES,
  PerformanceProfileId,
  RtmpProviderId,
  SystemRuntimeStatus,
} from '../types/studio';
import { ObsStateSnapshot } from '../utils/obsWebSocket';
import { DirectRtmpStatus } from '../utils/rtmpDirectClient';

interface OutputObsViewProps {
  profileId: PerformanceProfileId;
  onChangeProfile: (id: PerformanceProfileId) => void;
  outputConfig: OutputConfig;
  onUpdateOutputConfig: (patch: Partial<OutputConfig>) => void;
  obsState: ObsStateSnapshot;
  obsUrl: string;
  obsPassword: string;
  onChangeObsUrl: (v: string) => void;
  onChangeObsPassword: (v: string) => void;
  onConnectObs: () => void;
  onDisconnectObs: () => void;
  onObsSelectScene: (name: string) => void;
  onObsToggleStream: () => void;
  onObsToggleRecord: () => void;
  onOpenCleanOutput: () => void;
  isRecording: boolean;
  onToggleRecord: () => void;
  isWhipLive: boolean;
  whipStatusMessage?: string;
  onToggleWhipStream: () => void;
  rtmpStatus: DirectRtmpStatus;
  rtmpStatusMessage?: string;
  onToggleDirectRtmp: () => void;
}

const PROVIDER_SERVERS: Record<RtmpProviderId, { label: string; server: string; keyHint: string }> = {
  restream: {
    label: 'Restream (TikTok)',
    server: 'rtmp://live.restream.io/live/',
    keyHint: 'Pega aquí tu Stream Key de Restream (re_...)',
  },
  tiktok: {
    label: 'TikTok RTMP',
    server: 'rtmp://push-rtmp-f5.tiktokv.com/stage/',
    keyHint: 'Pega aquí tu clave de emisión de TikTok Live',
  },
  custom: {
    label: 'RTMP Personalizado',
    server: '',
    keyHint: 'Clave de emisión de tu servidor RTMP',
  },
};

export const OutputObsView: React.FC<OutputObsViewProps> = ({
  profileId,
  onChangeProfile,
  outputConfig,
  onUpdateOutputConfig,
  obsState,
  obsUrl,
  obsPassword,
  onChangeObsUrl,
  onChangeObsPassword,
  onConnectObs,
  onDisconnectObs,
  onObsSelectScene,
  onObsToggleStream,
  onObsToggleRecord,
  onOpenCleanOutput,
  isRecording,
  onToggleRecord,
  isWhipLive,
  whipStatusMessage,
  onToggleWhipStream,
  rtmpStatus,
  rtmpStatusMessage,
  onToggleDirectRtmp,
}) => {
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [installOs, setInstallOs] = useState<'windows' | 'macos' | 'linux'>('windows');
  const [runtimeStatus, setRuntimeStatus] = useState<SystemRuntimeStatus | null>(null);
  const [loadingRuntime, setLoadingRuntime] = useState(false);

  const fetchRuntimeStatus = async () => {
    setLoadingRuntime(true);
    try {
      const res = await fetch('/api/system/status');
      if (res.ok) {
        const data = (await res.json()) as SystemRuntimeStatus;
        setRuntimeStatus(data);
        if (data.platform === 'win32') setInstallOs('windows');
        else if (data.platform === 'darwin') setInstallOs('macos');
        else if (data.platform === 'linux') setInstallOs('linux');
      }
    } catch {
      // Static mode without local backend
    } finally {
      setLoadingRuntime(false);
    }
  };

  useEffect(() => {
    fetchRuntimeStatus();
  }, []);

  const copyValue = (key: string, value: string) => {
    if (!value) return;
    navigator.clipboard.writeText(value).catch(() => {});
    setCopiedField(key);
    setTimeout(() => setCopiedField(null), 1600);
  };

  const handleSelectProvider = (provider: RtmpProviderId) => {
    const preset = PROVIDER_SERVERS[provider];
    onUpdateOutputConfig({
      rtmpProvider: provider,
      ...(preset.server ? { rtmpServer: preset.server } : {}),
    });
  };

  const installCommand =
    installOs === 'windows'
      ? 'powershell -ExecutionPolicy Bypass -File .\\scripts\\instalar-windows.ps1'
      : 'chmod +x scripts/instalar-linux-mac.sh && ./scripts/instalar-linux-mac.sh';

  const isDirectLive = rtmpStatus === 'live' || rtmpStatus === 'connecting';

  return (
    <div className="mx-auto flex h-full w-full max-w-5xl flex-col overflow-y-auto p-6">
      <div className="border-b border-[#222733] pb-5">
        <h1 className="text-xl font-semibold tracking-tight text-white">
          Emisión Directa, Servidor Local y OBS
        </h1>
        <p className="mt-1 text-sm text-[#9AA3B5]">
          Emite a Restream o TikTok pegando solo tu clave sin abrir OBS, prepara tu servidor local privado en Windows/Linux/macOS o enlaza OBS Studio.
        </p>
      </div>

      {/* Primary Row: Direct RTMP (No OBS needed) + Local Private Server / Windows Native Port */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Direct RTMP Push via Local FFmpeg Relay */}
        <section className="space-y-4 rounded-lg border border-[#222733] bg-[#121620] p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Emisión Directa con Clave (Sin abrir OBS)
              </h2>
              <p className="mt-0.5 text-[11px] text-[#8E98AE]">
                Pega tu clave de Restream o TikTok y emite desde PulsoLive usando el puente local.
              </p>
            </div>
            <span
              className={`font-mono text-xs whitespace-nowrap ${
                rtmpStatus === 'live'
                  ? 'text-[#16A34A]'
                  : rtmpStatus === 'error'
                  ? 'text-amber-400'
                  : 'text-[#8E98AE]'
              }`}
            >
              {rtmpStatus === 'live'
                ? 'En vivo'
                : rtmpStatus === 'connecting'
                ? 'Conectando…'
                : 'Listo'}
            </span>
          </div>

          {/* Provider segmented selector */}
          <div className="grid grid-cols-3 gap-1 rounded-md bg-[#171B24] p-1">
            {(Object.keys(PROVIDER_SERVERS) as RtmpProviderId[]).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectProvider(id)}
                className={`rounded px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  outputConfig.rtmpProvider === id
                    ? 'bg-[#262D3E] text-white'
                    : 'text-[#8E98AE] hover:text-white'
                }`}
              >
                {PROVIDER_SERVERS[id].label}
              </button>
            ))}
          </div>

          <div className="space-y-2.5">
            <label className="block text-[11px] text-[#9AA3B5]">
              Servidor RTMP
              <div className="mt-1 flex items-center gap-1.5">
                <input
                  type="text"
                  value={outputConfig.rtmpServer}
                  onChange={(e) => onUpdateOutputConfig({ rtmpServer: e.target.value })}
                  placeholder="rtmp://live.restream.io/live/"
                  className="min-w-0 flex-1 rounded-md border border-[#262B38] bg-[#161A23] px-2.5 py-2 font-mono text-xs text-white outline-none focus:border-[#FE2C55]"
                />
                <button
                  type="button"
                  onClick={() => copyValue('rtmp', outputConfig.rtmpServer)}
                  title="Copiar servidor"
                  className="flex h-8 w-8 items-center justify-center rounded-md border border-[#262B38] bg-[#161A23] text-[#9AA3B5] hover:text-white"
                >
                  {copiedField === 'rtmp' ? (
                    <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </label>

            <label className="block text-[11px] text-[#9AA3B5]">
              Clave de emisión (Stream Key)
              <div className="mt-1 flex items-center gap-1.5">
                <input
                  type="password"
                  value={outputConfig.streamKey}
                  onChange={(e) => onUpdateOutputConfig({ streamKey: e.target.value })}
                  placeholder={PROVIDER_SERVERS[outputConfig.rtmpProvider].keyHint}
                  className="min-w-0 flex-1 rounded-md border border-[#262B38] bg-[#161A23] px-2.5 py-2 font-mono text-xs text-white outline-none focus:border-[#FE2C55]"
                />
                <button
                  type="button"
                  onClick={() => copyValue('key', outputConfig.streamKey)}
                  title="Copiar clave"
                  className="flex h-8 w-8 items-center justify-center rounded-md border border-[#262B38] bg-[#161A23] text-[#9AA3B5] hover:text-white"
                >
                  {copiedField === 'key' ? (
                    <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </label>
          </div>

          <button
            type="button"
            onClick={onToggleDirectRtmp}
            className={`flex w-full items-center justify-center gap-2 rounded-md px-4 py-2.5 text-xs font-semibold text-white transition-colors ${
              isDirectLive
                ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                : 'bg-[#FE2C55] hover:bg-[#E1244A]'
            }`}
          >
            <Radio className="h-3.5 w-3.5" />
            <span>
              {rtmpStatus === 'live'
                ? 'Detener emisión RTMP'
                : rtmpStatus === 'connecting'
                ? 'Iniciando puente RTMP…'
                : 'Emitir directo con clave (Sin OBS)'}
            </span>
          </button>

          {rtmpStatusMessage && (
            <p
              className={`text-[11px] leading-relaxed ${
                rtmpStatus === 'error' ? 'text-amber-400' : 'text-[#CBD2E1]'
              }`}
            >
              {rtmpStatusMessage}
            </p>
          )}

          <p className="text-[11px] leading-relaxed text-[#7E889D]">
            Flujo recomendado: vincula TikTok una sola vez en Restream, copia tu clave <span className="font-mono text-[#B8C0D2]">re_...</span> aquí arriba y transmite directo sin abrir otro software.
          </p>
        </section>

        {/* Private Local Server & Native Windows Port Installer */}
        <section className="space-y-4 rounded-lg border border-[#222733] bg-[#121620] p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Servidor Local Privado y Port Nativo
              </h2>
              <p className="mt-0.5 text-[11px] text-[#8E98AE]">
                Ejecuta PulsoLive en privado en tu PC (`127.0.0.1:3000`) como ventana nativa ligera.
              </p>
            </div>
            <button
              type="button"
              onClick={fetchRuntimeStatus}
              disabled={loadingRuntime}
              title="Actualizar estado del servidor local"
              className="flex h-7 w-7 items-center justify-center rounded-md border border-[#262B38] bg-[#161A23] text-[#9AA3B5] hover:text-white"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingRuntime ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {/* Detected Host Environment */}
          <div className="space-y-1.5 border-y border-[#1E2330] py-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#8E98AE]">Entorno del servidor</span>
              <span className="font-mono text-[#E2E7F0] tabular-nums">
                {runtimeStatus
                  ? `${runtimeStatus.platform} (${runtimeStatus.arch}) · Node ${runtimeStatus.nodeVersion}`
                  : 'Verificando…'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#8E98AE]">Motor RTMP local (FFmpeg)</span>
              <span
                className={`font-mono ${
                  runtimeStatus?.ffmpegAvailable ? 'text-[#16A34A]' : 'text-amber-400'
                }`}
              >
                {runtimeStatus
                  ? runtimeStatus.ffmpegAvailable
                    ? 'Instalado y listo'
                    : 'No instalado en este host'
                  : '—'}
              </span>
            </div>
          </div>

          {/* OS-Specific Local Installer Selector */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-medium text-[#CBD2E1]">
                <Laptop className="h-3.5 w-3.5 text-[#8E98AE]" />
                Instalador según sistema operativo
              </span>
              <div className="flex items-center gap-1 rounded-md bg-[#171B24] p-0.5">
                {(
                  [
                    { id: 'windows', label: 'Windows' },
                    { id: 'macos', label: 'macOS' },
                    { id: 'linux', label: 'Linux' },
                  ] as const
                ).map((osTab) => (
                  <button
                    key={osTab.id}
                    type="button"
                    onClick={() => setInstallOs(osTab.id)}
                    className={`rounded px-2.5 py-1 text-[11px] font-medium ${
                      installOs === osTab.id
                        ? 'bg-[#262D3E] text-white'
                        : 'text-[#8E98AE] hover:text-white'
                    }`}
                  >
                    {osTab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-md border border-[#262B38] bg-[#0D1017] px-3 py-2">
              <Terminal className="h-3.5 w-3.5 shrink-0 text-[#8E98AE]" />
              <code className="min-w-0 flex-1 truncate font-mono text-[11px] text-[#E6EAF2]">
                {installCommand}
              </code>
              <button
                type="button"
                onClick={() => copyValue('installCmd', installCommand)}
                title="Copiar comando instalador"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-[#9AA3B5] hover:bg-[#1B202C] hover:text-white"
              >
                {copiedField === 'installCmd' ? (
                  <Check className="h-3.5 w-3.5 text-[#16A34A]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            <p className="text-[11px] leading-relaxed text-[#8E98AE]">
              {installOs === 'windows'
                ? 'Instala Node.js LTS y FFmpeg con winget, compila el ejecutable nativo "Pulso live.exe" (sin ventana negra) y crea el acceso directo en el Escritorio. Al cerrar la app, el servidor privado se detiene automáticamente.'
                : installOs === 'macos'
                ? 'Usa Homebrew para instalar Node.js y FFmpeg, compila Pulso live y genera el lanzador ejecutable "Pulso live.sh" con servidor privado en 127.0.0.1:3000.'
                : 'Detecta apt, dnf, pacman o zypper para instalar Node.js y FFmpeg, compila el proyecto y deja "Pulso live.sh" con permiso de ejecución (+x) y acceso directo en el Escritorio.'}
            </p>
          </div>
        </section>
      </div>

      {/* Resource & Bandwidth Profiles */}
      <section className="mt-6">
        <h2 className="mb-3 text-sm font-semibold text-white">
          Perfil de Rendimiento y Ancho de Banda
        </h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {(Object.keys(PERFORMANCE_PROFILES) as PerformanceProfileId[]).map((id) => {
            const p = PERFORMANCE_PROFILES[id];
            const active = profileId === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onChangeProfile(id)}
                className={`flex flex-col rounded-lg border p-4 text-left transition-colors ${
                  active
                    ? 'border-[#FE2C55] bg-[#181C27]'
                    : 'border-[#222733] bg-[#121620] hover:border-[#343C50]'
                }`}
              >
                <span className="text-sm font-semibold text-white">{p.label}</span>
                <p className="mt-1.5 font-mono text-xs text-[#CBD2E1] tabular-nums">
                  {p.widthVertical}×{p.heightVertical} · {p.fps} fps · {p.bitrateLabel}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-[#8E98AE]">{p.description}</p>
              </button>
            );
          })}
        </div>

        <label className="mt-3 flex cursor-pointer items-center justify-between rounded-lg border border-[#222733] bg-[#121620] px-4 py-3">
          <div>
            <p className="text-xs font-medium text-white">
              Pausar renderizado al cambiar de pestaña en Chrome
            </p>
            <p className="text-[11px] text-[#8E98AE]">
              Reduce el uso de CPU y GPU a cero cuando la pestaña no está visible (permanece activo mientras emites o grabas).
            </p>
          </div>
          <input
            type="checkbox"
            checked={outputConfig.pauseWhenHidden}
            onChange={(e) => onUpdateOutputConfig({ pauseWhenHidden: e.target.checked })}
            className="h-4 w-4 accent-[#FE2C55]"
          />
        </label>
      </section>

      {/* Secondary Row: Optional OBS Bridge + Local Recording & WHIP */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* OBS Studio Bridge + Clean Capture Mode */}
        <section className="space-y-4 rounded-lg border border-[#222733] bg-[#121620] p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Puente opcional con OBS Studio</h2>
            <span
              className={`font-mono text-xs ${
                obsState.status === 'connected'
                  ? 'text-[#16A34A]'
                  : obsState.status === 'error'
                  ? 'text-amber-400'
                  : 'text-[#8E98AE]'
              }`}
            >
              {obsState.status === 'connected'
                ? 'Conectado'
                : obsState.status === 'connecting'
                ? 'Conectando…'
                : 'Desconectado'}
            </span>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#CBD2E1]">Fondo para Captura OBS</span>
              <div className="flex items-center gap-1 rounded-md bg-[#171B24] p-0.5">
                {(
                  [
                    { id: 'none', label: 'Normal' },
                    { id: 'green', label: 'Chroma Verde' },
                    { id: 'transparent', label: 'Transparente' },
                  ] as { id: ChromaMode; label: string }[]
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => onUpdateOutputConfig({ chromaMode: mode.id })}
                    className={`rounded px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${
                      outputConfig.chromaMode === mode.id
                        ? 'bg-[#262D3E] text-white'
                        : 'text-[#8E98AE] hover:text-white'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenCleanOutput}
              className="flex w-full items-center justify-center gap-2 rounded-md border border-[#2D3446] bg-[#181D29] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:border-[#424C64] hover:bg-[#1E2534]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Abrir Vista Limpia para OBS / LIVE Studio</span>
            </button>
          </div>

          <div className="space-y-3 border-t border-[#1E2330] pt-4">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="text-[11px] text-[#9AA3B5]">
                Servidor OBS WebSocket
                <input
                  type="text"
                  value={obsUrl}
                  onChange={(e) => onChangeObsUrl(e.target.value)}
                  placeholder="ws://127.0.0.1:4455"
                  className="mt-1 w-full rounded-md border border-[#262B38] bg-[#161A23] px-2.5 py-2 font-mono text-xs text-white outline-none focus:border-[#FE2C55]"
                />
              </label>
              <label className="text-[11px] text-[#9AA3B5]">
                Contraseña (opcional)
                <input
                  type="password"
                  value={obsPassword}
                  onChange={(e) => onChangeObsPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1 w-full rounded-md border border-[#262B38] bg-[#161A23] px-2.5 py-2 font-mono text-xs text-white outline-none focus:border-[#FE2C55]"
                />
              </label>
            </div>

            {obsState.status === 'connected' ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onObsToggleStream}
                    className={`flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-semibold text-white ${
                      obsState.streaming
                        ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                        : 'bg-[#16A34A] hover:bg-[#15803D]'
                    }`}
                  >
                    <Radio className="h-3.5 w-3.5" />
                    <span>{obsState.streaming ? 'Detener Live en OBS' : 'Emitir en OBS'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onObsToggleRecord}
                    className="flex items-center justify-center gap-1.5 rounded-md border border-[#2D3446] bg-[#181D29] px-3 py-2 text-xs font-medium text-white hover:bg-[#23293A]"
                  >
                    <Video className="h-3.5 w-3.5" />
                    <span>{obsState.recording ? 'Parar Rec' : 'Grabar OBS'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onDisconnectObs}
                    title="Desconectar OBS"
                    className="flex h-8 w-8 items-center justify-center rounded-md border border-[#2D3446] text-[#9AA3B5] hover:text-white"
                  >
                    <WifiOff className="h-3.5 w-3.5" />
                  </button>
                </div>

                {obsState.scenes.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-[11px] text-[#9AA3B5]">Escenas en OBS Studio</p>
                    <div className="flex flex-wrap gap-1.5">
                      {obsState.scenes.map((sceneName) => (
                        <button
                          key={sceneName}
                          type="button"
                          onClick={() => onObsSelectScene(sceneName)}
                          className={`rounded border px-2.5 py-1 text-xs font-medium ${
                            obsState.currentScene === sceneName
                              ? 'border-[#FE2C55] bg-[#FE2C55]/15 text-white'
                              : 'border-[#262B38] bg-[#161A23] text-[#CBD2E1] hover:text-white'
                          }`}
                        >
                          {sceneName}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={onConnectObs}
                disabled={obsState.status === 'connecting'}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-[#232A3B] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#2D364D] disabled:opacity-50"
              >
                <Wifi className="h-3.5 w-3.5" />
                <span>
                  {obsState.status === 'connecting' ? 'Conectando a OBS…' : 'Conectar con OBS Studio'}
                </span>
              </button>
            )}

            {obsState.errorMessage && (
              <p className="text-[11px] leading-relaxed text-amber-400">{obsState.errorMessage}</p>
            )}
          </div>
        </section>

        {/* Local Chrome Recording + Direct WHIP */}
        <section className="space-y-4 rounded-lg border border-[#222733] bg-[#121620] p-5">
          <h2 className="text-sm font-semibold text-white">
            Grabación Local Chrome y WebRTC (WHIP)
          </h2>

          <div className="space-y-2.5 border-b border-[#1E2330] pb-4">
            <p className="text-xs leading-relaxed text-[#9AA3B5]">
              Graba el lienzo compuesto en WebM directamente con el codificador de Chrome usando el bitrate del perfil elegido.
            </p>
            <button
              type="button"
              onClick={onToggleRecord}
              className={`flex w-full items-center justify-center gap-2 rounded-md px-4 py-2.5 text-xs font-semibold text-white transition-colors ${
                isRecording
                  ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                  : 'border border-[#2D3446] bg-[#181D29] hover:bg-[#222838]'
              }`}
            >
              {isRecording ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current" />
                  <span>Detener y descargar grabación WebM</span>
                </>
              ) : (
                <>
                  <Download className="h-3.5 w-3.5" />
                  <span>Grabar escena en WebM (Local)</span>
                </>
              )}
            </button>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-medium text-white">
              Publicación WebRTC WHIP (Alternativa sin FFmpeg)
            </p>
            <input
              type="url"
              value={outputConfig.whipUrl}
              onChange={(e) => onUpdateOutputConfig({ whipUrl: e.target.value })}
              placeholder="https://tu-servidor-whip/rtc/v1/whip"
              className="w-full rounded-md border border-[#262B38] bg-[#161A23] px-3 py-2 font-mono text-xs text-white outline-none focus:border-[#FE2C55]"
            />
            <input
              type="password"
              value={outputConfig.whipToken}
              onChange={(e) => onUpdateOutputConfig({ whipToken: e.target.value })}
              placeholder="Token Bearer (opcional)"
              className="w-full rounded-md border border-[#262B38] bg-[#161A23] px-3 py-2 font-mono text-xs text-white outline-none focus:border-[#FE2C55]"
            />
            <button
              type="button"
              onClick={onToggleWhipStream}
              className={`flex w-full items-center justify-center gap-2 rounded-md border px-4 py-2 text-xs font-semibold text-white transition-colors ${
                isWhipLive
                  ? 'border-[#DC2626] bg-[#DC2626] hover:bg-[#B91C1C]'
                  : 'border-[#2D3446] bg-[#181D29] hover:bg-[#222838]'
              }`}
            >
              <Radio className="h-3.5 w-3.5" />
              <span>{isWhipLive ? 'Detener transmisión WHIP' : 'Transmitir vía WebRTC WHIP'}</span>
            </button>
            {whipStatusMessage && (
              <p className="text-[11px] leading-relaxed text-[#CBD2E1]">{whipStatusMessage}</p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
