import React, { useRef } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  Camera,
  Copy,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  Layers,
  Lock,
  MessageSquare,
  Monitor,
  Plus,
  Trash2,
  Type,
  Unlock,
} from 'lucide-react';
import { LayerType, StudioLayer, StudioScene } from '../types/studio';

interface LayerPanelProps {
  scenes: StudioScene[];
  activeSceneId: string;
  onSelectScene: (id: string) => void;
  onCreateScene: () => void;
  onDuplicateScene: () => void;
  onDeleteScene: (id: string) => void;
  layers: StudioLayer[];
  selectedLayerId: string | null;
  onSelectLayer: (id: string) => void;
  onAddLayer: (type: LayerType) => void;
  onUploadFiles: (files: FileList) => void;
  onUpdateLayer: (layerId: string, patch: Partial<StudioLayer>) => void;
  onMoveLayer: (layerId: string, direction: 'up' | 'down') => void;
  onDeleteLayer: (layerId: string) => void;
  screenActive: boolean;
  cameraActive: boolean;
}

const LAYER_ICONS: Record<LayerType, React.ReactNode> = {
  screen: <Monitor className="h-3.5 w-3.5 shrink-0" />,
  camera: <Camera className="h-3.5 w-3.5 shrink-0" />,
  image: <ImageIcon className="h-3.5 w-3.5 shrink-0" />,
  video: <Film className="h-3.5 w-3.5 shrink-0" />,
  text: <Type className="h-3.5 w-3.5 shrink-0" />,
  'chat-overlay': <MessageSquare className="h-3.5 w-3.5 shrink-0" />,
  'alert-overlay': <Bell className="h-3.5 w-3.5 shrink-0" />,
};

export const LayerPanel: React.FC<LayerPanelProps> = React.memo(({
  scenes,
  activeSceneId,
  onSelectScene,
  onCreateScene,
  onDuplicateScene,
  onDeleteScene,
  layers,
  selectedLayerId,
  onSelectLayer,
  onAddLayer,
  onUploadFiles,
  onUpdateLayer,
  onMoveLayer,
  onDeleteLayer,
  screenActive,
  cameraActive,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <aside className="flex h-full w-68 shrink-0 flex-col border-r border-[#222733] bg-[#11141B]">
      {/* Scenes section */}
      <div className="border-b border-[#222733] p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xs font-semibold text-[#9AA3B5]">Escenas</h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onDuplicateScene}
              title="Duplicar escena actual"
              className="flex h-7 w-7 items-center justify-center rounded-md text-[#9AA3B5] transition-colors hover:bg-[#1C212E] hover:text-white"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onCreateScene}
              title="Nueva escena"
              className="flex h-7 w-7 items-center justify-center rounded-md text-[#9AA3B5] transition-colors hover:bg-[#1C212E] hover:text-white"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="space-y-1">
          {scenes.map((scene) => {
            const isActive = scene.id === activeSceneId;
            return (
              <div
                key={scene.id}
                className={`group flex items-center justify-between rounded-md px-2.5 py-2 text-xs transition-colors ${
                  isActive
                    ? 'bg-[#1D2230] font-semibold text-white'
                    : 'text-[#B1B9C9] hover:bg-[#171B25] hover:text-white'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectScene(scene.id)}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  <span className="truncate">{scene.name}</span>
                  <span className="ml-auto font-mono text-[11px] font-normal text-[#6F788C] tabular-nums">
                    {scene.layers.length}
                  </span>
                </button>
                {scenes.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteScene(scene.id)}
                    title="Eliminar escena"
                    className="ml-1.5 hidden h-5 w-5 items-center justify-center rounded text-[#7D879C] hover:text-[#FE2C55] group-hover:flex"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Add sources toolbar (strictly on-demand loading) */}
      <div className="border-b border-[#222733] p-4">
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="text-xs font-semibold text-[#9AA3B5]">Añadir fuente bajo demanda</h2>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onAddLayer('screen')}
            className={`flex items-center gap-2 rounded-md border px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              screenActive
                ? 'border-[#16A34A]/50 bg-[#16A34A]/10 text-[#86EFAC]'
                : 'border-[#262B38] bg-[#161A23] text-[#DCE1EC] hover:border-[#3A4256] hover:bg-[#1C212E]'
            }`}
          >
            <Monitor className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Pantalla</span>
          </button>

          <button
            type="button"
            onClick={() => onAddLayer('camera')}
            className={`flex items-center gap-2 rounded-md border px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              cameraActive
                ? 'border-[#16A34A]/50 bg-[#16A34A]/10 text-[#86EFAC]'
                : 'border-[#262B38] bg-[#161A23] text-[#DCE1EC] hover:border-[#3A4256] hover:bg-[#1C212E]'
            }`}
          >
            <Camera className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Cámara</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2 rounded-md border border-[#262B38] bg-[#161A23] px-2.5 py-2 text-xs font-medium text-[#DCE1EC] transition-colors hover:border-[#3A4256] hover:bg-[#1C212E] whitespace-nowrap"
          >
            <ImageIcon className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Imagen / Video</span>
          </button>

          <button
            type="button"
            onClick={() => onAddLayer('text')}
            className="flex items-center gap-2 rounded-md border border-[#262B38] bg-[#161A23] px-2.5 py-2 text-xs font-medium text-[#DCE1EC] transition-colors hover:border-[#3A4256] hover:bg-[#1C212E] whitespace-nowrap"
          >
            <Type className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Texto</span>
          </button>

          <button
            type="button"
            onClick={() => onAddLayer('chat-overlay')}
            className="flex items-center gap-2 rounded-md border border-[#262B38] bg-[#161A23] px-2.5 py-2 text-xs font-medium text-[#DCE1EC] transition-colors hover:border-[#3A4256] hover:bg-[#1C212E] whitespace-nowrap"
          >
            <MessageSquare className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Chat Overlay</span>
          </button>

          <button
            type="button"
            onClick={() => onAddLayer('alert-overlay')}
            className="flex items-center gap-2 rounded-md border border-[#262B38] bg-[#161A23] px-2.5 py-2 text-xs font-medium text-[#DCE1EC] transition-colors hover:border-[#3A4256] hover:bg-[#1C212E] whitespace-nowrap"
          >
            <Bell className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Alertas</span>
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".png,.jpg,.jpeg,.webp,.gif,.svg,.mp4,.webm,.mov,.mkv"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onUploadFiles(e.target.files);
              e.target.value = '';
            }
          }}
        />
      </div>

      {/* Ordered layer list (topmost rendered first in UI list) */}
      <div className="flex min-h-0 flex-1 flex-col p-4">
        <div className="mb-2.5 flex items-center justify-between text-xs text-[#9AA3B5]">
          <span className="font-semibold">Capas de la escena</span>
          <span className="font-mono text-[11px] tabular-nums">{layers.length}</span>
        </div>

        {layers.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-[#262B38] p-4 text-center">
            <Layers className="mb-2 h-5 w-5 text-[#646D82]" />
            <p className="text-xs font-medium text-[#CBD2E1]">Escena vacía</p>
            <p className="mt-1 text-[11px] text-[#7D879C]">
              Añade pantalla, cámara, imágenes o videos arriba.
            </p>
          </div>
        ) : (
          <div className="flex-1 space-y-1 overflow-y-auto pr-0.5">
            {[...layers].reverse().map((layer, revIdx) => {
              const isSelected = layer.id === selectedLayerId;
              const isTop = revIdx === 0;
              const isBottom = revIdx === layers.length - 1;
              return (
                <div
                  key={layer.id}
                  onClick={() => onSelectLayer(layer.id)}
                  className={`group flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-2 text-xs transition-colors ${
                    isSelected
                      ? 'border-[#FE2C55]/70 bg-[#1B1F2C] text-white'
                      : 'border-transparent bg-[#151922] text-[#C5CCDB] hover:bg-[#1A1F2B]'
                  } ${!layer.visible ? 'opacity-50' : ''}`}
                >
                  <span className="text-[#8E98AE]">{LAYER_ICONS[layer.type]}</span>
                  <span className="min-w-0 flex-1 truncate font-medium">{layer.name}</span>

                  <div
                    className="flex items-center gap-0.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      disabled={isTop}
                      onClick={() => onMoveLayer(layer.id, 'up')}
                      title="Subir capa"
                      className="flex h-6 w-6 items-center justify-center rounded text-[#8E98AE] hover:bg-[#252B3B] hover:text-white disabled:opacity-25"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={isBottom}
                      onClick={() => onMoveLayer(layer.id, 'down')}
                      title="Bajar capa"
                      className="flex h-6 w-6 items-center justify-center rounded text-[#8E98AE] hover:bg-[#252B3B] hover:text-white disabled:opacity-25"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateLayer(layer.id, { locked: !layer.locked })}
                      title={layer.locked ? 'Desbloquear capa' : 'Bloquear capa'}
                      className="flex h-6 w-6 items-center justify-center rounded text-[#8E98AE] hover:bg-[#252B3B] hover:text-white"
                    >
                      {layer.locked ? <Lock className="h-3 w-3 text-amber-400" /> : <Unlock className="h-3 w-3" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateLayer(layer.id, { visible: !layer.visible })}
                      title={layer.visible ? 'Ocultar capa' : 'Mostrar capa'}
                      className="flex h-6 w-6 items-center justify-center rounded text-[#8E98AE] hover:bg-[#252B3B] hover:text-white"
                    >
                      {layer.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteLayer(layer.id)}
                      title="Eliminar capa"
                      className="flex h-6 w-6 items-center justify-center rounded text-[#8E98AE] hover:bg-[#252B3B] hover:text-[#FE2C55]"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
});
