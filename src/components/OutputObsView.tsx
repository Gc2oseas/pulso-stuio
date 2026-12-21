import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Radio,
  Square,
  Video,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  ChromaMode,
  OutputConfig,
  PERFORMANCE_PROFILES,
  PerformanceProfileId,
} from '../types/studio';
import { ObsStateSnapshot } from '../utils/obsWebSocket';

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
}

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
}) => {
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const copyValue = (key: string, value: string) => {
    if (!value) return;
    navigator.clipboard.writeText(value).catch(() => {});
    setCopiedField(key);
    setTimeout(() => setCopiedField(null), 1600);
  };

  return (
    <div className="mx-auto flex h-full w-full max-w-5xl flex-col overflow-y-auto p-6">
      <div className="border-b border-[#222733] pb-5">
        <h1 className="text-xl font-semibold tracking-tight text-white">
          OBS Studio, Rendimiento y Salida
        </h1>
        <p className="mt-1 text-sm text-[#9AA3B5]">
          Optimiza ancho de banda y recursos en Google Chrome, controla OBS Studio localmente por WebSocket o transmite con baja latencia por WebRTC (WHIP).
        </p>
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
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-white">{p.label}</span>
                </div>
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
              Reduce el uso de CPU y GPU a cero cuando la pestaña no está visible (se mantiene activo si estás grabando o emitiendo).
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

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* OBS Studio Bridge + Clean Capture Mode */}
        <section className="space-y-4 rounded-lg border border-[#222733] bg-[#121620] p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Puente con OBS Studio</h2>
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

          <p className="text-xs leading-relaxed text-[#9AA3B5]">
            Usa PulsoLive como diseñador ligero de escenas y captúralo en OBS Studio con Captura de Ventana, o controla el inicio de emisión de OBS desde aquí vía <span className="font-mono text-[#CBD2E1]">obs-websocket v5</span>.
          </p>

          {/* Clean OBS View + Chroma Key */}
          <div className="space-y-3 border-t border-[#1E2330] pt-4">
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
              <span>Abrir Vista Limpia para OBS (Sin botones)</span>
            </button>
          </div>

          {/* OBS WebSocket v5 remote control */}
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

        {/* Direct Low-Latency WHIP + TikTok RTMP + Local Chrome WebM Recording */}
        <section className="space-y-4 rounded-lg border border-[#222733] bg-[#121620] p-5">
          <h2 className="text-sm font-semibold text-white">
            Emisión Baja Latencia (WHIP) y Grabación Chrome
          </h2>

          {/* Local Chrome MediaRecorder */}
          <div className="space-y-2.5 border-b border-[#1E2330] pb-4">
            <p className="text-xs leading-relaxed text-[#9AA3B5]">
              Graba el lienzo compuesto en WebM directamente con el codificador hardware de Chrome respetando el bitrate del perfil elegido.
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

          {/* Direct WebRTC WHIP Publisher */}
          <div className="space-y-2.5 border-b border-[#1E2330] pb-4">
            <p className="text-xs font-medium text-white">Publicación WebRTC WHIP (Ultra baja latencia)</p>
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
              className={`flex w-full items-center justify-center gap-2 rounded-md px-4 py-2 text-xs font-semibold text-white transition-colors ${
                isWhipLive
                  ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                  : 'bg-[#FE2C55] hover:bg-[#E1244A]'
              }`}
            >
              <Radio className="h-3.5 w-3.5" />
              <span>{isWhipLive ? 'Detener transmisión WHIP' : 'Transmitir vía WebRTC WHIP'}</span>
            </button>
            {whipStatusMessage && (
              <p className="text-[11px] leading-relaxed text-[#CBD2E1]">{whipStatusMessage}</p>
            )}
          </div>

          {/* TikTok RTMP Reference for OBS */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-white">Datos RTMP de TikTok Live (para pegar en OBS)</p>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={outputConfig.rtmpServer}
                onChange={(e) => onUpdateOutputConfig({ rtmpServer: e.target.value })}
                placeholder="URL del servidor RTMP de TikTok"
                className="min-w-0 flex-1 rounded-md border border-[#262B38] bg-[#161A23] px-2.5 py-1.5 font-mono text-xs text-white outline-none focus:border-[#FE2C55]"
              />
              <button
                type="button"
                onClick={() => copyValue('rtmp', outputConfig.rtmpServer)}
                className="flex h-8 w-8 items-center justify-center rounded-md border border-[#262B38] bg-[#161A23] text-[#9AA3B5] hover:text-white"
                title="Copiar servidor RTMP"
              >
                {copiedField === 'rtmp' ? <Check className="h-3.5 w-3.5 text-[#16A34A]" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="password"
                value={outputConfig.streamKey}
                onChange={(e) => onUpdateOutputConfig({ streamKey: e.target.value })}
                placeholder="Clave de transmisión de TikTok Live"
                className="min-w-0 flex-1 rounded-md border border-[#262B38] bg-[#161A23] px-2.5 py-1.5 font-mono text-xs text-white outline-none focus:border-[#FE2C55]"
              />
              <button
                type="button"
                onClick={() => copyValue('key', outputConfig.streamKey)}
                className="flex h-8 w-8 items-center justify-center rounded-md border border-[#262B38] bg-[#161A23] text-[#9AA3B5] hover:text-white"
                title="Copiar clave de emisión"
              >
                {copiedField === 'key' ? <Check className="h-3.5 w-3.5 text-[#16A34A]" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
            <p className="pt-1 text-[11px] leading-relaxed text-[#8E98AE]">
              TikTok no ofrece API pública ni login externo para claves RTMP. Inicias sesión en <span className="text-[#CBD2E1]">tiktok.com/live</span> y copias la URL/clave si tu cuenta tiene acceso RTMP habilitado; si no, abre <span className="text-[#CBD2E1]">Vista Limpia</span> arriba y captúrala directo desde TikTok LIVE Studio u OBS.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
};
