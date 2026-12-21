import React, { useRef, useState } from 'react';
import { Film, Image as ImageIcon, Plus, Trash2, Upload } from 'lucide-react';
import { LayerAnimation, MediaAsset } from '../types/studio';

interface MediaLibraryViewProps {
  assets: MediaAsset[];
  onUploadFiles: (files: FileList) => void;
  onAddAssetToScene: (asset: MediaAsset, animation: LayerAnimation) => void;
  onDeleteAsset: (assetId: string) => void;
}

export const MediaLibraryView: React.FC<MediaLibraryViewProps> = ({
  assets,
  onUploadFiles,
  onAddAssetToScene,
  onDeleteAsset,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedAnim, setSelectedAnim] = useState<LayerAnimation>('none');
  const [dragOver, setDragOver] = useState(false);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onUploadFiles(e.dataTransfer.files);
    }
  };

  return (
    <div className="mx-auto flex h-full w-full max-w-5xl flex-col overflow-y-auto p-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#222733] pb-5">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-white">
            Biblioteca de Imágenes y Videos
          </h1>
          <p className="mt-1 text-sm text-[#9AA3B5]">
            Carga archivos locales en memoria solo cuando los necesitas. Al eliminar un video se libera de inmediato su decodificador en Chrome.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-xs text-[#9AA3B5]">
            <span>Animación al insertar</span>
            <select
              value={selectedAnim}
              onChange={(e) => setSelectedAnim(e.target.value as LayerAnimation)}
              className="rounded-md border border-[#262B38] bg-[#151922] px-2.5 py-2 text-xs text-white outline-none focus:border-[#FE2C55]"
            >
              <option value="none">Ninguna (Sin carga extra)</option>
              <option value="float">Flotar suave</option>
              <option value="pulse">Respiración</option>
              <option value="slide-in">Entrada deslizada</option>
              <option value="zoom-slow">Zoom cinematográfico</option>
              <option value="bounce">Rebote rítmico</option>
            </select>
          </label>

          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex items-center gap-2 rounded-md bg-[#FE2C55] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#E1244A] whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Importar archivos</span>
          </button>
          <input
            ref={inputRef}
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
      </div>

      {/* Drag and drop zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        className={`mt-6 flex items-center justify-between rounded-lg border border-dashed px-5 py-4 transition-colors ${
          dragOver
            ? 'border-[#FE2C55] bg-[#FE2C55]/10'
            : 'border-[#2A3040] bg-[#121620]'
        }`}
      >
        <div>
          <p className="text-sm font-medium text-white">
            Arrastra imágenes PNG/JPG/WebP o videos MP4/WebM aquí
          </p>
          <p className="mt-0.5 text-xs text-[#8E98AE]">
            Todo se procesa localmente en tu navegador sin subir archivos a servidores externos.
          </p>
        </div>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="rounded-md border border-[#2D3342] bg-[#181C27] px-3.5 py-2 text-xs font-medium text-[#DCE1EC] hover:text-white whitespace-nowrap"
        >
          Examinar equipo
        </button>
      </div>

      {/* Media grid */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {assets.map((asset) => (
          <div
            key={asset.id}
            className="flex flex-col overflow-hidden rounded-lg border border-[#222733] bg-[#121620]"
          >
            <div className="relative aspect-video w-full overflow-hidden bg-[#0D1017]">
              {asset.kind === 'image' ? (
                <img
                  src={asset.src}
                  alt={asset.name}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <video
                  src={asset.src}
                  muted
                  playsInline
                  preload="metadata"
                  className="h-full w-full object-cover"
                />
              )}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/75 to-transparent" />
            </div>

            <div className="flex flex-1 flex-col justify-between p-4">
              <div>
                <h3 className="truncate text-sm font-semibold text-white">{asset.name}</h3>
                <div className="mt-1 flex items-center gap-2 text-xs text-[#8E98AE]">
                  <span className="inline-flex items-center gap-1">
                    {asset.kind === 'image' ? (
                      <ImageIcon className="h-3 w-3" />
                    ) : (
                      <Film className="h-3 w-3" />
                    )}
                    {asset.kind === 'image' ? 'Imagen' : 'Video'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{asset.sizeLabel || (asset.builtIn ? 'Estudio incluido' : 'Local')}</span>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onAddAssetToScene(asset, selectedAnim)}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-[#1D2332] px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-[#273044]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Añadir a escena</span>
                </button>
                {!asset.builtIn && (
                  <button
                    type="button"
                    onClick={() => onDeleteAsset(asset.id)}
                    title="Eliminar y liberar memoria"
                    className="flex h-8 w-8 items-center justify-center rounded-md border border-[#262B38] text-[#8E98AE] hover:border-[#FE2C55]/50 hover:text-[#FE2C55]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
