import React from 'react';
import { Bell, Gift, Heart, Share2, UserPlus, Volume2 } from 'lucide-react';
import { AlertKind, AlertSettings, AlertStyle } from '../types/studio';

interface AlertsConfigViewProps {
  settings: AlertSettings;
  onUpdateSettings: (patch: Partial<AlertSettings>) => void;
  onTestAlert: (kind: AlertKind, username: string, detail: string, coins?: number) => void;
}

export const AlertsConfigView: React.FC<AlertsConfigViewProps> = ({
  settings,
  onUpdateSettings,
  onTestAlert,
}) => {
  return (
    <div className="mx-auto flex h-full w-full max-w-4xl flex-col overflow-y-auto p-6">
      <div className="border-b border-[#222733] pb-5">
        <h1 className="text-xl font-semibold tracking-tight text-white">
          Alertas en Tiempo Real
        </h1>
        <p className="mt-1 text-sm text-[#9AA3B5]">
          Las alertas se dibujan directamente sobre el lienzo de emisión con sonido sintetizado ligero (sin descargar archivos pesados).
        </p>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* General Alert Behavior */}
        <section className="space-y-5 rounded-lg border border-[#222733] bg-[#121620] p-5">
          <h2 className="text-sm font-semibold text-white">Comportamiento y Audio</h2>

          <label className="flex cursor-pointer items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-white">Activar alertas en pantalla</p>
              <p className="text-[11px] text-[#8E98AE]">
                Muestra regalos, seguidores y compartidos en la capa de alertas.
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.enabled}
              onChange={(e) => onUpdateSettings({ enabled: e.target.checked })}
              className="h-4 w-4 accent-[#FE2C55]"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between gap-4 border-t border-[#1E2330] pt-4">
            <div>
              <p className="text-xs font-medium text-white">Sonido sintetizado (Web Audio)</p>
              <p className="text-[11px] text-[#8E98AE]">
                Tonos limpios generados al vuelo sin consumo en reposo.
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.soundEnabled}
              onChange={(e) => onUpdateSettings({ soundEnabled: e.target.checked })}
              className="h-4 w-4 accent-[#FE2C55]"
            />
          </label>

          <div className="border-t border-[#1E2330] pt-4">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 text-[#CBD2E1]">
                <Volume2 className="h-3.5 w-3.5 text-[#8E98AE]" />
                Volumen de alerta
              </span>
              <span className="font-mono text-white tabular-nums">
                {Math.round(settings.volume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.volume}
              onChange={(e) => onUpdateSettings({ volume: Number(e.target.value) })}
              className="mt-2 w-full accent-[#FE2C55]"
            />
          </div>

          <div className="border-t border-[#1E2330] pt-4">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#CBD2E1]">Duración en pantalla</span>
              <span className="font-mono text-white tabular-nums">
                {(settings.durationMs / 1000).toFixed(1)} s
              </span>
            </div>
            <input
              type="range"
              min={2000}
              max={8000}
              step={200}
              value={settings.durationMs}
              onChange={(e) => onUpdateSettings({ durationMs: Number(e.target.value) })}
              className="mt-2 w-full accent-[#FE2C55]"
            />
          </div>

          <div className="border-t border-[#1E2330] pt-4">
            <span className="block text-xs font-medium text-[#CBD2E1]">Animación de entrada</span>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'slide', label: 'Deslizar' },
                  { id: 'pop', label: 'Escala' },
                  { id: 'minimal', label: 'Fundido' },
                ] as { id: AlertStyle; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSettings({ style: opt.id })}
                  className={`rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
                    settings.style === opt.id
                      ? 'border-[#FE2C55] bg-[#FE2C55]/15 text-white'
                      : 'border-[#262B38] bg-[#161A23] text-[#9AA3B5] hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Templates & Live Test triggers */}
        <section className="space-y-5 rounded-lg border border-[#222733] bg-[#121620] p-5">
          <h2 className="text-sm font-semibold text-white">Plantillas de Texto</h2>

          <div className="space-y-3">
            <label className="block text-xs text-[#9AA3B5]">
              Regalo (variables: {'{user}'}, {'{detail}'})
              <input
                type="text"
                value={settings.giftTemplate}
                onChange={(e) => onUpdateSettings({ giftTemplate: e.target.value })}
                className="mt-1.5 w-full rounded-md border border-[#262B38] bg-[#161A23] px-3 py-2 text-xs text-white outline-none focus:border-[#FE2C55]"
              />
            </label>

            <label className="block text-xs text-[#9AA3B5]">
              Nuevo seguidor (variable: {'{user}'})
              <input
                type="text"
                value={settings.followTemplate}
                onChange={(e) => onUpdateSettings({ followTemplate: e.target.value })}
                className="mt-1.5 w-full rounded-md border border-[#262B38] bg-[#161A23] px-3 py-2 text-xs text-white outline-none focus:border-[#FE2C55]"
              />
            </label>

            <label className="block text-xs text-[#9AA3B5]">
              Compartido (variable: {'{user}'})
              <input
                type="text"
                value={settings.shareTemplate}
                onChange={(e) => onUpdateSettings({ shareTemplate: e.target.value })}
                className="mt-1.5 w-full rounded-md border border-[#262B38] bg-[#161A23] px-3 py-2 text-xs text-white outline-none focus:border-[#FE2C55]"
              />
            </label>
          </div>

          <div className="border-t border-[#1E2330] pt-4">
            <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-white">
              <Bell className="h-3.5 w-3.5 text-[#FE2C55]" />
              Probar alertas inmediatamente
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onTestAlert('gift', 'diego.edit', '1× León', 29999)}
                className="flex items-center justify-center gap-2 rounded-md border border-[#262B38] bg-[#161A23] px-3 py-2.5 text-xs font-medium text-white hover:border-[#FE2C55]"
              >
                <Gift className="h-3.5 w-3.5 text-[#FE2C55]" />
                <span>Probar Regalo</span>
              </button>
              <button
                type="button"
                onClick={() => onTestAlert('follow', 'nina_crea', 'Nuevo seguidor')}
                className="flex items-center justify-center gap-2 rounded-md border border-[#262B38] bg-[#161A23] px-3 py-2.5 text-xs font-medium text-white hover:border-[#16A34A]"
              >
                <UserPlus className="h-3.5 w-3.5 text-[#16A34A]" />
                <span>Probar Seguidor</span>
              </button>
              <button
                type="button"
                onClick={() => onTestAlert('share', 'lucas.dev', 'Compartió el directo')}
                className="flex items-center justify-center gap-2 rounded-md border border-[#262B38] bg-[#161A23] px-3 py-2.5 text-xs font-medium text-white hover:border-sky-400"
              >
                <Share2 className="h-3.5 w-3.5 text-sky-400" />
                <span>Probar Compartido</span>
              </button>
              <button
                type="button"
                onClick={() => onTestAlert('like', 'sofia_ar', '+1,000 Me gusta')}
                className="flex items-center justify-center gap-2 rounded-md border border-[#262B38] bg-[#161A23] px-3 py-2.5 text-xs font-medium text-white hover:border-amber-400"
              >
                <Heart className="h-3.5 w-3.5 text-amber-400" />
                <span>Probar Meta</span>
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
