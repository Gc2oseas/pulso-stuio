import React from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  FlipHorizontal,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { LayerAnimation, StudioLayer } from '../types/studio';

interface InspectorPanelProps {
  layer: StudioLayer | null;
  onUpdateLayer: (layerId: string, patch: Partial<StudioLayer>) => void;
}

const ANIMATION_OPTIONS: { value: LayerAnimation; label: string }[] = [
  { value: 'none', label: 'Sin animación (0% CPU)' },
  { value: 'float', label: 'Flotar suave' },
  { value: 'pulse', label: 'Respiración (Pulso)' },
  { value: 'slide-in', label: 'Entrada deslizada' },
  { value: 'zoom-slow', label: 'Zoom cinematográfico' },
  { value: 'bounce', label: 'Rebote rítmico' },
  { value: 'spin-slow', label: 'Rotación continua' },
];

export const InspectorPanel: React.FC<InspectorPanelProps> = React.memo(({ layer, onUpdateLayer }) => {
  if (!layer) {
    return (
      <div className="border-t border-[#222733] bg-[#11141B] px-4 py-3 text-xs text-[#7E889D]">
        Selecciona una capa en el lienzo o en la lista izquierda para ajustar posición, escala o animaciones.
      </div>
    );
  }

  const update = (patch: Partial<StudioLayer>) => onUpdateLayer(layer.id, patch);

  return (
    <div className="border-t border-[#222733] bg-[#11141B] px-4 py-3">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5">
        {/* Layer title + quick fit actions */}
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={layer.name}
            onChange={(e) => update({ name: e.target.value })}
            aria-label="Nombre de capa"
            className="w-38 rounded border border-[#262B38] bg-[#171B24] px-2.5 py-1.5 text-xs font-medium text-white outline-none focus:border-[#FE2C55]"
          />
          <button
            type="button"
            onClick={() => update({ x: 0, y: 0, width: 100, height: 100 })}
            title="Ajustar a pantalla completa"
            className="flex items-center gap-1 rounded border border-[#262B38] bg-[#171B24] px-2 py-1.5 text-[11px] font-medium text-[#CBD2E1] hover:border-[#3A4256] hover:text-white whitespace-nowrap"
          >
            <Maximize2 className="h-3 w-3" />
            <span>Llenar</span>
          </button>
          <button
            type="button"
            onClick={() =>
              update({
                x: Math.round((100 - layer.width) / 2),
                y: Math.round((100 - layer.height) / 2),
              })
            }
            title="Centrar capa"
            className="rounded border border-[#262B38] bg-[#171B24] px-2 py-1.5 text-[11px] font-medium text-[#CBD2E1] hover:border-[#3A4256] hover:text-white whitespace-nowrap"
          >
            Centrar
          </button>
        </div>

        {/* Geometry controls */}
        <div className="flex items-center gap-2 text-[11px] text-[#9AA3B5]">
          <label className="flex items-center gap-1">
            <span>X</span>
            <input
              type="number"
              value={Math.round(layer.x)}
              onChange={(e) => update({ x: Number(e.target.value) })}
              className="w-13 rounded border border-[#262B38] bg-[#171B24] px-1.5 py-1 font-mono text-xs text-white tabular-nums outline-none focus:border-[#FE2C55]"
            />
          </label>
          <label className="flex items-center gap-1">
            <span>Y</span>
            <input
              type="number"
              value={Math.round(layer.y)}
              onChange={(e) => update({ y: Number(e.target.value) })}
              className="w-13 rounded border border-[#262B38] bg-[#171B24] px-1.5 py-1 font-mono text-xs text-white tabular-nums outline-none focus:border-[#FE2C55]"
            />
          </label>
          <label className="flex items-center gap-1">
            <span>An</span>
            <input
              type="number"
              min={8}
              max={100}
              value={Math.round(layer.width)}
              onChange={(e) => update({ width: Number(e.target.value) })}
              className="w-13 rounded border border-[#262B38] bg-[#171B24] px-1.5 py-1 font-mono text-xs text-white tabular-nums outline-none focus:border-[#FE2C55]"
            />
          </label>
          <label className="flex items-center gap-1">
            <span>Al</span>
            <input
              type="number"
              min={6}
              max={100}
              value={Math.round(layer.height)}
              onChange={(e) => update({ height: Number(e.target.value) })}
              className="w-13 rounded border border-[#262B38] bg-[#171B24] px-1.5 py-1 font-mono text-xs text-white tabular-nums outline-none focus:border-[#FE2C55]"
            />
          </label>
        </div>

        {/* Opacity & Radius */}
        <div className="flex items-center gap-3 text-[11px] text-[#9AA3B5]">
          <label className="flex items-center gap-1.5">
            <span>Opacidad</span>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={layer.opacity}
              onChange={(e) => update({ opacity: Number(e.target.value) })}
              className="w-18 accent-[#FE2C55]"
            />
            <span className="w-8 font-mono tabular-nums text-[#DCE1EC]">
              {Math.round(layer.opacity * 100)}%
            </span>
          </label>

          <label className="flex items-center gap-1.5">
            <span>Borde</span>
            <input
              type="range"
              min={0}
              max={48}
              step={2}
              value={layer.borderRadius}
              onChange={(e) => update({ borderRadius: Number(e.target.value) })}
              className="w-16 accent-[#FE2C55]"
            />
          </label>
        </div>

        {/* Animation selector */}
        <div className="flex items-center gap-2 text-[11px] text-[#9AA3B5]">
          <span>Animación</span>
          <select
            value={layer.animation}
            onChange={(e) => update({ animation: e.target.value as LayerAnimation })}
            className="rounded border border-[#262B38] bg-[#171B24] px-2 py-1.5 text-xs text-white outline-none focus:border-[#FE2C55]"
          >
            {ANIMATION_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {layer.animation !== 'none' && (
            <label className="flex items-center gap-1">
              <span>Vel.</span>
              <input
                type="range"
                min={0.3}
                max={2.4}
                step={0.1}
                value={layer.animationSpeed}
                onChange={(e) => update({ animationSpeed: Number(e.target.value) })}
                className="w-14 accent-[#FE2C55]"
              />
            </label>
          )}
        </div>

        {/* Fit & Mirror for media layers */}
        {(layer.type === 'image' ||
          layer.type === 'video' ||
          layer.type === 'camera' ||
          layer.type === 'screen') && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => update({ fit: layer.fit === 'cover' ? 'contain' : 'cover' })}
              className="rounded border border-[#262B38] bg-[#171B24] px-2 py-1.5 text-[11px] font-medium text-[#CBD2E1] hover:text-white whitespace-nowrap"
            >
              {layer.fit === 'cover' ? 'Ajuste: Cubrir' : 'Ajuste: Contener'}
            </button>
            <button
              type="button"
              onClick={() => update({ mirror: !layer.mirror })}
              title="Voltear horizontalmente"
              className={`flex items-center gap-1 rounded border px-2 py-1.5 text-[11px] font-medium whitespace-nowrap ${
                layer.mirror
                  ? 'border-[#FE2C55] bg-[#FE2C55]/15 text-white'
                  : 'border-[#262B38] bg-[#171B24] text-[#CBD2E1] hover:text-white'
              }`}
            >
              <FlipHorizontal className="h-3 w-3" />
              <span>Espejo</span>
            </button>
          </div>
        )}

        {/* Video playback controls */}
        {layer.type === 'video' && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => update({ playing: layer.playing === false })}
              className="flex items-center gap-1 rounded border border-[#262B38] bg-[#171B24] px-2 py-1.5 text-[11px] font-medium text-[#DCE1EC] hover:text-white"
            >
              {layer.playing === false ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
              <span>{layer.playing === false ? 'Reproducir' : 'Pausar'}</span>
            </button>
            <button
              type="button"
              onClick={() => update({ muted: layer.muted === false })}
              className="flex items-center gap-1 rounded border border-[#262B38] bg-[#171B24] px-2 py-1.5 text-[11px] font-medium text-[#DCE1EC] hover:text-white"
            >
              {layer.muted === false ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
              <span>{layer.muted === false ? 'Audio' : 'Silencio'}</span>
            </button>
          </div>
        )}

        {/* Text layer editor */}
        {layer.type === 'text' && (
          <div className="flex flex-wrap items-center gap-2 border-t border-[#222733] pt-2 w-full">
            <input
              type="text"
              value={layer.textContent || ''}
              onChange={(e) => update({ textContent: e.target.value })}
              placeholder="Escribe el texto del rótulo..."
              className="min-w-60 flex-1 rounded border border-[#262B38] bg-[#171B24] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#FE2C55]"
            />
            <label className="flex items-center gap-1 text-[11px] text-[#9AA3B5]">
              <span>Tam.</span>
              <input
                type="number"
                min={14}
                max={80}
                value={layer.fontSize || 28}
                onChange={(e) => update({ fontSize: Number(e.target.value) })}
                className="w-13 rounded border border-[#262B38] bg-[#171B24] px-1.5 py-1 font-mono text-xs text-white tabular-nums"
              />
            </label>
            <label className="flex items-center gap-1 text-[11px] text-[#9AA3B5]">
              <span>Texto</span>
              <input
                type="color"
                value={layer.textColor || '#F4F6FA'}
                onChange={(e) => update({ textColor: e.target.value })}
                className="h-6 w-7 cursor-pointer rounded border border-[#262B38] bg-transparent"
              />
            </label>
            <label className="flex items-center gap-1 text-[11px] text-[#9AA3B5]">
              <span>Fondo</span>
              <input
                type="color"
                value={layer.bgColor || '#0B0D11'}
                onChange={(e) => update({ bgColor: e.target.value })}
                className="h-6 w-7 cursor-pointer rounded border border-[#262B38] bg-transparent"
              />
            </label>
            <div className="flex items-center rounded border border-[#262B38] bg-[#171B24] p-0.5">
              {(['left', 'center', 'right'] as const).map((align) => (
                <button
                  key={align}
                  type="button"
                  onClick={() => update({ textAlign: align })}
                  className={`rounded p-1 ${
                    (layer.textAlign || 'left') === align
                      ? 'bg-[#282F40] text-white'
                      : 'text-[#8E98AE] hover:text-white'
                  }`}
                >
                  {align === 'left' && <AlignLeft className="h-3.5 w-3.5" />}
                  {align === 'center' && <AlignCenter className="h-3.5 w-3.5" />}
                  {align === 'right' && <AlignRight className="h-3.5 w-3.5" />}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => update({ rotation: 0, animation: 'none' })}
              title="Restablecer transformación"
              className="rounded border border-[#262B38] bg-[#171B24] p-1.5 text-[#9AA3B5] hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
});
