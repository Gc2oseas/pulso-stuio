import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertSettings,
  CanvasAspect,
  ChatMessage,
  ChromaMode,
  LayerAnimation,
  LiveAlert,
  PerformanceProfile,
  StudioLayer,
  StudioScene,
} from '../types/studio';

interface CanvasStageProps {
  scene: StudioScene;
  aspect: CanvasAspect;
  profile: PerformanceProfile;
  selectedLayerId: string | null;
  onSelectLayer: (id: string | null) => void;
  onUpdateLayer: (layerId: string, patch: Partial<StudioLayer>) => void;
  screenVideoEl: HTMLVideoElement | null;
  cameraVideoEl: HTMLVideoElement | null;
  chatMessages: ChatMessage[];
  pinnedMessage: ChatMessage | null;
  activeAlert: LiveAlert | null;
  alertSettings: AlertSettings;
  chromaMode: ChromaMode;
  isLiveOrRecording: boolean;
  pauseWhenHidden: boolean;
  cleanOutputMode: boolean;
  onExitCleanMode: () => void;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  onFpsUpdate?: (fps: number, isIdle: boolean) => void;
}

interface DragPreviewRect {
  layerId: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function computeAnimationTransform(
  animation: LayerAnimation,
  speed: number,
  elapsedSec: number
): { dx: number; dy: number; scale: number; rotDeg: number; alphaMul: number } {
  if (animation === 'none') {
    return { dx: 0, dy: 0, scale: 1, rotDeg: 0, alphaMul: 1 };
  }
  const t = elapsedSec * Math.max(0.2, speed);
  switch (animation) {
    case 'float':
      return { dx: 0, dy: Math.sin(t * 2.1) * 10, scale: 1, rotDeg: 0, alphaMul: 1 };
    case 'pulse':
      return { dx: 0, dy: 0, scale: 1 + Math.sin(t * 2.8) * 0.032, rotDeg: 0, alphaMul: 1 };
    case 'slide-in': {
      const cycle = (t * 0.35) % 1;
      const ease = Math.min(1, cycle * 4);
      const smooth = 1 - Math.pow(1 - ease, 3);
      return { dx: (1 - smooth) * -45, dy: 0, scale: 1, rotDeg: 0, alphaMul: smooth };
    }
    case 'zoom-slow':
      return { dx: 0, dy: 0, scale: 1.04 + Math.sin(t * 0.45) * 0.04, rotDeg: 0, alphaMul: 1 };
    case 'bounce':
      return {
        dx: 0,
        dy: -Math.abs(Math.sin(t * 3.1)) * 16,
        scale: 1,
        rotDeg: 0,
        alphaMul: 1,
      };
    case 'spin-slow':
      return { dx: 0, dy: 0, scale: 1, rotDeg: (t * 18) % 360, alphaMul: 1 };
    default:
      return { dx: 0, dy: 0, scale: 1, rotDeg: 0, alphaMul: 1 };
  }
}

function drawMediaFitted(
  ctx: CanvasRenderingContext2D,
  media: CanvasImageSource,
  srcW: number,
  srcH: number,
  x: number,
  y: number,
  w: number,
  h: number,
  fit: 'cover' | 'contain'
) {
  if (!srcW || !srcH) return;
  const mediaRatio = srcW / srcH;
  const boxRatio = w / h;

  let drawW = w;
  let drawH = h;
  let drawX = x;
  let drawY = y;

  if (fit === 'cover') {
    if (mediaRatio > boxRatio) {
      drawH = h;
      drawW = h * mediaRatio;
      drawX = x - (drawW - w) / 2;
    } else {
      drawW = w;
      drawH = w / mediaRatio;
      drawY = y - (drawH - h) / 2;
    }
  } else {
    if (mediaRatio > boxRatio) {
      drawW = w;
      drawH = w / mediaRatio;
      drawY = y + (h - drawH) / 2;
    } else {
      drawH = h;
      drawW = h * mediaRatio;
      drawX = x + (w - drawW) / 2;
    }
  }

  ctx.drawImage(media, drawX, drawY, drawW, drawH);
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export const CanvasStage: React.FC<CanvasStageProps> = React.memo(({
  scene,
  aspect,
  profile,
  selectedLayerId,
  onSelectLayer,
  onUpdateLayer,
  screenVideoEl,
  cameraVideoEl,
  chatMessages,
  pinnedMessage,
  activeAlert,
  alertSettings,
  chromaMode,
  isLiveOrRecording,
  pauseWhenHidden,
  cleanOutputMode,
  onExitCleanMode,
  canvasRef,
  onFpsUpdate,
}) => {
  const canvasWidth = aspect === '9:16' ? profile.widthVertical : profile.widthHorizontal;
  const canvasHeight = aspect === '9:16' ? profile.heightVertical : profile.heightHorizontal;

  // Stable refs so the RAF loop NEVER tears down on prop/callback identity changes
  const latestPropsRef = useRef({
    scene,
    screenVideoEl,
    cameraVideoEl,
    chatMessages,
    pinnedMessage,
    activeAlert,
    alertSettings,
    chromaMode,
    cleanOutputMode,
    selectedLayerId,
    onFpsUpdate,
  });
  latestPropsRef.current = {
    scene,
    screenVideoEl,
    cameraVideoEl,
    chatMessages,
    pinnedMessage,
    activeAlert,
    alertSettings,
    chromaMode,
    cleanOutputMode,
    selectedLayerId,
    onFpsUpdate,
  };

  // Lazy media element caches (decoded off-main-thread via ImageBitmap when supported)
  const imageCacheRef = useRef<Map<string, HTMLImageElement | ImageBitmap>>(new Map());
  const videoCacheRef = useRef<Map<string, HTMLVideoElement>>(new Map());
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const [mediaVersion, setMediaVersion] = useState(0);

  // Zero-re-render drag/resize state stored in refs + DOM direct styling
  const dragPreviewRef = useRef<DragPreviewRect | null>(null);
  const selectionBoxRef = useRef<HTMLDivElement | null>(null);
  const snapXRef = useRef<HTMLDivElement | null>(null);
  const snapYRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    mode: 'move' | 'resize';
    layerId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  // Reset cached 2D context only if chroma alpha mode changes
  useEffect(() => {
    ctxRef.current = null;
  }, [chromaMode]);

  // Sync image & video elements lazily strictly for active scene layers
  useEffect(() => {
    const activeImageSrcs = new Set<string>();
    const activeVideoSrcs = new Set<string>();

    scene.layers.forEach((layer) => {
      if (layer.type === 'image' && layer.src) {
        const src = layer.src;
        activeImageSrcs.add(src);
        if (!imageCacheRef.current.has(src)) {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.referrerPolicy = 'no-referrer';
          img.decoding = 'async';
          img.onload = () => {
            // Pre-decode to GPU-friendly ImageBitmap sized for fast Chrome drawing
            if (typeof createImageBitmap === 'function') {
              createImageBitmap(img)
                .then((bmp) => {
                  if (imageCacheRef.current.has(src)) {
                    imageCacheRef.current.set(src, bmp);
                    setMediaVersion((v) => v + 1);
                  } else {
                    bmp.close();
                  }
                })
                .catch(() => setMediaVersion((v) => v + 1));
            } else {
              setMediaVersion((v) => v + 1);
            }
          };
          img.src = src;
          imageCacheRef.current.set(src, img);
        }
      } else if (layer.type === 'video' && layer.src) {
        const src = layer.src;
        activeVideoSrcs.add(src);
        let vid = videoCacheRef.current.get(src);
        if (!vid) {
          vid = document.createElement('video');
          vid.crossOrigin = 'anonymous';
          vid.playsInline = true;
          vid.preload = 'metadata';
          vid.src = src;
          vid.onloadeddata = () => setMediaVersion((v) => v + 1);
          videoCacheRef.current.set(src, vid);
        }
        vid.loop = layer.loop !== false;
        vid.muted = layer.muted !== false;
        if (layer.visible && layer.playing !== false) {
          vid.play().catch(() => {});
        } else {
          vid.pause();
        }
      }
    });

    // Release unused video decoders and ImageBitmaps immediately
    videoCacheRef.current.forEach((vid, src) => {
      if (!activeVideoSrcs.has(src)) {
        vid.pause();
        vid.removeAttribute('src');
        vid.load();
        videoCacheRef.current.delete(src);
      }
    });

    imageCacheRef.current.forEach((entry, src) => {
      if (!activeImageSrcs.has(src)) {
        if ('close' in entry && typeof entry.close === 'function') {
          entry.close();
        }
        imageCacheRef.current.delete(src);
      }
    });
  }, [scene.layers]);

  useEffect(() => {
    const videos = videoCacheRef.current;
    const images = imageCacheRef.current;
    return () => {
      videos.forEach((vid) => {
        vid.pause();
        vid.removeAttribute('src');
        vid.load();
      });
      videos.clear();
      images.forEach((entry) => {
        if ('close' in entry && typeof entry.close === 'function') {
          entry.close();
        }
      });
      images.clear();
    };
  }, []);

  const renderFrame = useCallback(
    (nowMs: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const {
        scene: curScene,
        screenVideoEl: curScreen,
        cameraVideoEl: curCam,
        chatMessages: curChat,
        pinnedMessage: curPinned,
        activeAlert: curAlert,
        alertSettings: curAlertSettings,
        chromaMode: curChroma,
        cleanOutputMode: curClean,
        selectedLayerId: curSelectedId,
      } = latestPropsRef.current;

      if (!ctxRef.current) {
        ctxRef.current = canvas.getContext('2d', {
          alpha: curChroma === 'transparent',
          desynchronized: true,
        });
      }
      const ctx = ctxRef.current;
      if (!ctx) return;

      const W = canvas.width;
      const H = canvas.height;
      const elapsedSec = nowMs / 1000;
      const preview = dragPreviewRef.current;

      // 1. Background
      if (curChroma === 'transparent') {
        ctx.clearRect(0, 0, W, H);
      } else if (curChroma === 'green') {
        ctx.fillStyle = '#00FF00';
        ctx.fillRect(0, 0, W, H);
      } else {
        ctx.fillStyle = curScene.bgColor || '#0B0D11';
        ctx.fillRect(0, 0, W, H);
      }

      // 2. Layers bottom-to-top
      for (const layer of curScene.layers) {
        if (!layer.visible) continue;

        const isDragged = preview && preview.layerId === layer.id;
        const px = isDragged ? preview.x : layer.x;
        const py = isDragged ? preview.y : layer.y;
        const pw = isDragged ? preview.width : layer.width;
        const ph = isDragged ? preview.height : layer.height;

        const lx = (px / 100) * W;
        const ly = (py / 100) * H;
        const lw = (pw / 100) * W;
        const lh = (ph / 100) * H;

        const anim = computeAnimationTransform(layer.animation, layer.animationSpeed, elapsedSec);
        const needsTransform =
          anim.dx !== 0 ||
          anim.dy !== 0 ||
          anim.scale !== 1 ||
          anim.rotDeg !== 0 ||
          layer.rotation !== 0 ||
          Boolean(layer.mirror);

        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity * anim.alphaMul));

        if (needsTransform) {
          ctx.translate(lx + lw / 2 + anim.dx, ly + lh / 2 + anim.dy);
          const totalRotRad = ((layer.rotation + anim.rotDeg) * Math.PI) / 180;
          if (totalRotRad !== 0) ctx.rotate(totalRotRad);
          ctx.scale(anim.scale * (layer.mirror ? -1 : 1), anim.scale);
          ctx.translate(-lw / 2, -lh / 2);
        } else {
          ctx.translate(lx, ly);
        }

        const scaledRadius = layer.borderRadius > 0 ? (layer.borderRadius / 720) * Math.min(W, H) : 0;

        if (layer.type === 'image') {
          if (scaledRadius > 0) {
            drawRoundedRect(ctx, 0, 0, lw, lh, scaledRadius);
            ctx.clip();
          }
          const entry = layer.src ? imageCacheRef.current.get(layer.src) : undefined;
          if (entry) {
            const natW = 'naturalWidth' in entry ? entry.naturalWidth : entry.width;
            const natH = 'naturalHeight' in entry ? entry.naturalHeight : entry.height;
            if (natW > 0 && natH > 0) {
              drawMediaFitted(ctx, entry, natW, natH, 0, 0, lw, lh, layer.fit);
            } else {
              ctx.fillStyle = '#181C26';
              ctx.fillRect(0, 0, lw, lh);
            }
          } else {
            ctx.fillStyle = '#181C26';
            ctx.fillRect(0, 0, lw, lh);
          }
        } else if (layer.type === 'video') {
          if (scaledRadius > 0) {
            drawRoundedRect(ctx, 0, 0, lw, lh, scaledRadius);
            ctx.clip();
          }
          const vid = layer.src ? videoCacheRef.current.get(layer.src) : undefined;
          if (vid && vid.readyState >= 2) {
            drawMediaFitted(ctx, vid, vid.videoWidth, vid.videoHeight, 0, 0, lw, lh, layer.fit);
          } else {
            ctx.fillStyle = '#141821';
            ctx.fillRect(0, 0, lw, lh);
          }
        } else if (layer.type === 'screen' || layer.type === 'camera') {
          if (scaledRadius > 0) {
            drawRoundedRect(ctx, 0, 0, lw, lh, scaledRadius);
            ctx.clip();
          }
          const sourceEl = layer.type === 'screen' ? curScreen : curCam;
          if (sourceEl && sourceEl.readyState >= 2 && sourceEl.videoWidth > 0) {
            drawMediaFitted(
              ctx,
              sourceEl,
              sourceEl.videoWidth,
              sourceEl.videoHeight,
              0,
              0,
              lw,
              lh,
              layer.fit
            );
          } else {
            ctx.fillStyle = '#151923';
            ctx.fillRect(0, 0, lw, lh);
            ctx.strokeStyle = '#2B3242';
            ctx.lineWidth = 2;
            ctx.strokeRect(1, 1, lw - 2, lh - 2);
            ctx.fillStyle = '#9AA3B5';
            ctx.font = `600 ${Math.max(14, Math.round(W * 0.025))}px "Plus Jakarta Sans", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(
              layer.type === 'screen' ? 'Pantalla sin conectar' : 'Cámara sin conectar',
              lw / 2,
              lh / 2
            );
          }
        } else if (layer.type === 'text') {
          const bgOpacity = layer.bgOpacity ?? 0.72;
          if (bgOpacity > 0) {
            ctx.save();
            ctx.globalAlpha *= bgOpacity;
            ctx.fillStyle = layer.bgColor || '#0B0D11';
            drawRoundedRect(ctx, 0, 0, lw, lh, scaledRadius);
            ctx.fill();
            ctx.restore();
          }

          const fontScale = W / 720;
          const fontSize = Math.round((layer.fontSize || 28) * fontScale);
          ctx.font = `${layer.fontWeight || 600} ${fontSize}px "Plus Jakarta Sans", sans-serif`;
          ctx.fillStyle = layer.textColor || '#F4F6FA';
          ctx.textBaseline = 'middle';
          const padX = Math.round(18 * fontScale);
          const align = layer.textAlign || 'left';
          ctx.textAlign = align;

          const lines = wrapTextLines(ctx, layer.textContent || 'Rótulo en vivo', lw - padX * 2);
          const lineHeight = fontSize * 1.28;
          const totalH = lines.length * lineHeight;
          const startY = (lh - totalH) / 2 + lineHeight / 2;
          const anchorX = align === 'center' ? lw / 2 : align === 'right' ? lw - padX : padX;

          lines.forEach((line, idx) => {
            ctx.fillText(line, anchorX, startY + idx * lineHeight);
          });
        } else if (layer.type === 'chat-overlay') {
          const scale = W / 720;
          const pad = Math.round(14 * scale);
          const visibleMsgs = curChat.slice(-4);

          if (visibleMsgs.length > 0) {
            ctx.fillStyle = 'rgba(11, 13, 17, 0.72)';
            drawRoundedRect(ctx, 0, 0, lw, lh, scaledRadius);
            ctx.fill();

            const fontSize = Math.round(21 * scale);
            const rowGap = Math.round(10 * scale);
            let cursorY = lh - pad;

            for (let i = visibleMsgs.length - 1; i >= 0; i--) {
              const msg = visibleMsgs[i];
              ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
              const prefix = `${msg.username}: `;
              const wrapped = wrapTextLines(ctx, `${prefix}${msg.text}`, lw - pad * 2).slice(0, 2);
              const blockH = wrapped.length * (fontSize * 1.25);

              if (cursorY - blockH < pad) break;

              wrapped.reverse().forEach((line, wIdx) => {
                const yPos = cursorY - wIdx * (fontSize * 1.25);
                ctx.textAlign = 'left';
                ctx.textBaseline = 'bottom';
                if (wIdx === wrapped.length - 1 && line.startsWith(prefix)) {
                  ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
                  ctx.fillStyle =
                    msg.role === 'host'
                      ? '#FE2C55'
                      : msg.role === 'gifter'
                      ? '#F59E0B'
                      : '#CBD5E1';
                  ctx.fillText(prefix, pad, yPos);
                  const prefixW = ctx.measureText(prefix).width;
                  ctx.font = `500 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
                  ctx.fillStyle = '#F4F6FA';
                  ctx.fillText(line.slice(prefix.length), pad + prefixW, yPos);
                } else {
                  ctx.font = `500 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
                  ctx.fillStyle = '#F4F6FA';
                  ctx.fillText(line, pad, yPos);
                }
              });

              cursorY -= blockH + rowGap;
            }
          } else if (!curClean) {
            ctx.strokeStyle = 'rgba(154, 163, 181, 0.35)';
            ctx.setLineDash([6, 6]);
            ctx.lineWidth = 1.5;
            drawRoundedRect(ctx, 1, 1, lw - 2, lh - 2, scaledRadius);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = 'rgba(154, 163, 181, 0.75)';
            ctx.font = `500 ${Math.round(18 * scale)}px "Plus Jakarta Sans", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('Chat en pantalla (activo al recibir mensajes)', lw / 2, lh / 2);
          }
        } else if (layer.type === 'alert-overlay') {
          const scale = W / 720;
          if (curAlert && curAlertSettings.enabled && curAlertSettings.showOnCanvas) {
            const age = Date.now() - curAlert.createdAt;
            const dur = curAlertSettings.durationMs;
            const progress = Math.min(1, Math.max(0, age / dur));

            const inFactor = Math.min(1, age / 320);
            const outFactor = Math.min(1, Math.max(0, (dur - age) / 320));
            const easeIn = 1 - Math.pow(1 - inFactor, 3);
            const alpha = Math.min(easeIn, outFactor);

            ctx.save();
            ctx.globalAlpha *= alpha;

            if (curAlertSettings.style === 'slide') {
              ctx.translate(0, (1 - easeIn) * -28 * scale);
            } else if (curAlertSettings.style === 'pop') {
              const s = 0.86 + 0.14 * easeIn;
              ctx.translate(lw / 2, lh / 2);
              ctx.scale(s, s);
              ctx.translate(-lw / 2, -lh / 2);
            }

            ctx.fillStyle = 'rgba(14, 17, 24, 0.92)';
            drawRoundedRect(ctx, 0, 0, lw, lh, scaledRadius);
            ctx.fill();

            const accentColor =
              curAlert.kind === 'gift'
                ? '#FE2C55'
                : curAlert.kind === 'follow'
                ? '#16A34A'
                : '#38BDF8';

            ctx.strokeStyle = accentColor;
            ctx.lineWidth = Math.max(2, 2.5 * scale);
            drawRoundedRect(ctx, 1, 1, lw - 2, lh - 2, scaledRadius);
            ctx.stroke();

            const barH = Math.max(3, 4 * scale);
            ctx.fillStyle = accentColor;
            ctx.fillRect(scaledRadius, lh - barH, (lw - scaledRadius * 2) * (1 - progress), barH);

            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.font = `700 ${Math.round(25 * scale)}px "Plus Jakarta Sans", sans-serif`;
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText(curAlert.title, lw / 2, lh * 0.38, lw - 28 * scale);

            ctx.font = `500 ${Math.round(19 * scale)}px "Plus Jakarta Sans", sans-serif`;
            ctx.fillStyle = '#CBD5E1';
            ctx.fillText(curAlert.subtitle, lw / 2, lh * 0.68, lw - 28 * scale);

            ctx.restore();
          } else if (!curClean && curSelectedId === layer.id) {
            ctx.strokeStyle = 'rgba(254, 44, 85, 0.55)';
            ctx.setLineDash([6, 6]);
            ctx.lineWidth = 1.5;
            drawRoundedRect(ctx, 1, 1, lw - 2, lh - 2, scaledRadius);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = 'rgba(244, 246, 250, 0.78)';
            ctx.font = `500 ${Math.round(18 * scale)}px "Plus Jakarta Sans", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('Zona de alertas en tiempo real', lw / 2, lh / 2);
          }
        }

        ctx.restore();
      }

      // 3. Pinned viewer message
      if (curPinned) {
        const scale = W / 720;
        const padX = Math.round(22 * scale);
        const boxW = W - padX * 2;
        const boxH = Math.round(78 * scale);
        const boxY = Math.round(H * 0.54);

        ctx.save();
        ctx.fillStyle = 'rgba(14, 17, 24, 0.92)';
        drawRoundedRect(ctx, padX, boxY, boxW, boxH, 12 * scale);
        ctx.fill();
        ctx.strokeStyle = 'rgba(254, 44, 85, 0.7)';
        ctx.lineWidth = 1.5 * scale;
        drawRoundedRect(ctx, padX, boxY, boxW, boxH, 12 * scale);
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.font = `700 ${Math.round(17 * scale)}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = '#FE2C55';
        ctx.fillText(`Comentario fijado · @${curPinned.username}`, padX + 16 * scale, boxY + 14 * scale);

        ctx.font = `500 ${Math.round(21 * scale)}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = '#F4F6FA';
        ctx.fillText(curPinned.text, padX + 16 * scale, boxY + 40 * scale, boxW - 32 * scale);
        ctx.restore();
      }
    },
    [canvasRef]
  );

  // Determine whether a continuous loop is truly needed
  const hasLiveVideoSource = scene.layers.some(
    (l) =>
      l.visible &&
      ((l.type === 'screen' && screenVideoEl && screenVideoEl.readyState >= 2) ||
        (l.type === 'camera' && cameraVideoEl && cameraVideoEl.readyState >= 2) ||
        (l.type === 'video' && l.src && l.playing !== false))
  );
  const hasActiveAnimations = scene.layers.some((l) => l.visible && l.animation !== 'none');
  const needsContinuousLoop =
    isLiveOrRecording || hasLiveVideoSource || hasActiveAnimations || Boolean(activeAlert);

  // Single event-driven redraw whenever visual state changes in idle mode
  useEffect(() => {
    renderFrame(performance.now());
  }, [
    renderFrame,
    scene,
    canvasWidth,
    canvasHeight,
    chatMessages,
    pinnedMessage,
    activeAlert,
    alertSettings,
    chromaMode,
    cleanOutputMode,
    selectedLayerId,
    mediaVersion,
  ]);

  // Dedicated throttled RAF loop — NEVER depends on scene/callback identity so it never thrashes!
  useEffect(() => {
    if (!needsContinuousLoop) {
      latestPropsRef.current.onFpsUpdate?.(0, true);
      return;
    }

    let rafId = 0;
    let lastDrawTime = 0;
    let fpsFrames = 0;
    let fpsWindowStart = performance.now();
    const minFrameInterval = 1000 / profile.fps;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);

      if (pauseWhenHidden && document.hidden && !isLiveOrRecording) {
        return;
      }
      if (now - lastDrawTime < minFrameInterval * 0.92) {
        return;
      }

      lastDrawTime = now;
      renderFrame(now);

      fpsFrames++;
      if (now - fpsWindowStart >= 1000) {
        const measured = Math.round((fpsFrames * 1000) / (now - fpsWindowStart));
        latestPropsRef.current.onFpsUpdate?.(measured, false);
        fpsFrames = 0;
        fpsWindowStart = now;
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [needsContinuousLoop, profile.fps, pauseWhenHidden, isLiveOrRecording, renderFrame]);

  useEffect(() => {
    if (!cleanOutputMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onExitCleanMode();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cleanOutputMode, onExitCleanMode]);

  const overlayRef = useRef<HTMLDivElement | null>(null);
  const dragRafRef = useRef<number>(0);

  const scheduleDragDraw = () => {
    if (dragRafRef.current) return;
    dragRafRef.current = requestAnimationFrame(() => {
      dragRafRef.current = 0;
      renderFrame(performance.now());
    });
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (cleanOutputMode) return;
    const rect = overlayRef.current?.getBoundingClientRect();
    if (!rect) return;

    const px = ((e.clientX - rect.left) / rect.width) * 100;
    const py = ((e.clientY - rect.top) / rect.height) * 100;

    for (let i = scene.layers.length - 1; i >= 0; i--) {
      const layer = scene.layers[i];
      if (!layer.visible || layer.locked) continue;
      if (px >= layer.x && px <= layer.x + layer.width && py >= layer.y && py <= layer.y + layer.height) {
        onSelectLayer(layer.id);
        dragStateRef.current = {
          mode: 'move',
          layerId: layer.id,
          startClientX: e.clientX,
          startClientY: e.clientY,
          origX: layer.x,
          origY: layer.y,
          origW: layer.width,
          origH: layer.height,
        };
        dragPreviewRef.current = {
          layerId: layer.id,
          x: layer.x,
          y: layer.y,
          width: layer.width,
          height: layer.height,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
    }
    onSelectLayer(null);
  };

  const handleResizePointerDown = (e: React.PointerEvent<HTMLDivElement>, layer: StudioLayer) => {
    e.stopPropagation();
    if (layer.locked) return;
    dragStateRef.current = {
      mode: 'resize',
      layerId: layer.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: layer.x,
      origY: layer.y,
      origW: layer.width,
      origH: layer.height,
    };
    dragPreviewRef.current = {
      layerId: layer.id,
      x: layer.x,
      y: layer.y,
      width: layer.width,
      height: layer.height,
    };
    overlayRef.current?.setPointerCapture(e.pointerId);
  };

  // Zero-React-re-render dragging: updates DOM box & redraws canvas directly in RAF!
  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    const rect = overlayRef.current?.getBoundingClientRect();
    if (!drag || !rect) return;

    const dxPct = ((e.clientX - drag.startClientX) / rect.width) * 100;
    const dyPct = ((e.clientY - drag.startClientY) / rect.height) * 100;

    let nextX = drag.origX;
    let nextY = drag.origY;
    let nextW = drag.origW;
    let nextH = drag.origH;
    let snapX = false;
    let snapY = false;

    if (drag.mode === 'move') {
      nextX = Math.round((drag.origX + dxPct) * 10) / 10;
      nextY = Math.round((drag.origY + dyPct) * 10) / 10;
      if (Math.abs(nextX + drag.origW / 2 - 50) < 1.8) {
        nextX = Math.round((50 - drag.origW / 2) * 10) / 10;
        snapX = true;
      }
      if (Math.abs(nextY + drag.origH / 2 - 50) < 1.8) {
        nextY = Math.round((50 - drag.origH / 2) * 10) / 10;
        snapY = true;
      }
    } else {
      nextW = Math.max(8, Math.min(100, Math.round((drag.origW + dxPct) * 10) / 10));
      nextH = Math.max(6, Math.min(100, Math.round((drag.origH + dyPct) * 10) / 10));
    }

    dragPreviewRef.current = {
      layerId: drag.layerId,
      x: nextX,
      y: nextY,
      width: nextW,
      height: nextH,
    };

    if (selectionBoxRef.current) {
      selectionBoxRef.current.style.left = `${nextX}%`;
      selectionBoxRef.current.style.top = `${nextY}%`;
      selectionBoxRef.current.style.width = `${nextW}%`;
      selectionBoxRef.current.style.height = `${nextH}%`;
    }
    if (snapXRef.current) snapXRef.current.style.opacity = snapX ? '1' : '0';
    if (snapYRef.current) snapYRef.current.style.opacity = snapY ? '1' : '0';

    scheduleDragDraw();
  };

  // Commit final coordinates to React state ONCE on pointerUp!
  const handleStagePointerUp = () => {
    const preview = dragPreviewRef.current;
    dragStateRef.current = null;
    dragPreviewRef.current = null;
    if (snapXRef.current) snapXRef.current.style.opacity = '0';
    if (snapYRef.current) snapYRef.current.style.opacity = '0';

    if (preview) {
      onUpdateLayer(preview.layerId, {
        x: preview.x,
        y: preview.y,
        width: preview.width,
        height: preview.height,
      });
    }
  };

  const selectedLayer = scene.layers.find((l) => l.id === selectedLayerId && l.visible);

  return (
    <div
      className={
        cleanOutputMode
          ? 'fixed inset-0 z-50 flex items-center justify-center bg-black'
          : 'relative flex h-full w-full items-center justify-center overflow-hidden p-4'
      }
    >
      <div
        ref={overlayRef}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        style={{
          aspectRatio: aspect === '9:16' ? '9 / 16' : '16 / 9',
        }}
        className={`relative max-h-full max-w-full select-none overflow-hidden ${
          cleanOutputMode
            ? 'h-full w-auto'
            : 'h-full max-h-[calc(100vh-12rem)] rounded-lg border border-[#262B38]'
        } ${chromaMode === 'transparent' && !cleanOutputMode ? 'bg-[#12151E]' : ''}`}
      >
        <canvas
          ref={canvasRef}
          width={canvasWidth}
          height={canvasHeight}
          className="block h-full w-full will-change-transform"
        />

        {!cleanOutputMode && (
          <>
            <div
              ref={snapXRef}
              style={{ opacity: 0 }}
              className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-[#FE2C55]/85 transition-opacity duration-75"
            />
            <div
              ref={snapYRef}
              style={{ opacity: 0 }}
              className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-[#FE2C55]/85 transition-opacity duration-75"
            />
          </>
        )}

        {!cleanOutputMode && selectedLayer && (
          <div
            ref={selectionBoxRef}
            style={{
              left: `${selectedLayer.x}%`,
              top: `${selectedLayer.y}%`,
              width: `${selectedLayer.width}%`,
              height: `${selectedLayer.height}%`,
            }}
            className={`pointer-events-none absolute border ${
              selectedLayer.locked ? 'border-amber-400/80' : 'border-[#FE2C55]'
            }`}
          >
            <span className="absolute -top-6 left-0 bg-[#FE2C55] px-1.5 py-0.5 text-[11px] font-medium text-white whitespace-nowrap">
              {selectedLayer.name}
            </span>
            {!selectedLayer.locked && (
              <div
                onPointerDown={(e) => handleResizePointerDown(e, selectedLayer)}
                title="Arrastra para redimensionar"
                className="pointer-events-auto absolute -right-1.5 -bottom-1.5 h-3.5 w-3.5 cursor-nwse-resize rounded-xs border border-white bg-[#FE2C55]"
              />
            )}
          </div>
        )}
      </div>

      {cleanOutputMode && (
        <button
          type="button"
          onClick={onExitCleanMode}
          className="fixed top-4 right-4 rounded-md border border-white/15 bg-black/70 px-3.5 py-2 text-xs font-medium text-white/80 opacity-0 transition-opacity hover:bg-black hover:text-white focus:opacity-100 hover:opacity-100"
        >
          Salir de Vista Limpia (Esc)
        </button>
      )}
    </div>
  );
});
