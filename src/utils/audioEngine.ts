import { AlertKind } from '../types/studio';

/**
 * Lazy Web Audio synthesizer for alert chimes.
 * Instantiates AudioContext strictly on demand to avoid background audio overhead in Chrome.
 */
class LazyAudioEngine {
  private ctx: AudioContext | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public playAlertSound(kind: AlertKind, volume = 0.5): void {
    const ctx = this.ensureContext();
    if (!ctx || volume <= 0) return;

    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(Math.min(1, Math.max(0, volume)) * 0.28, now);
    masterGain.connect(ctx.destination);

    const patterns: Record<AlertKind, number[]> = {
      gift: [523.25, 659.25, 783.99, 1046.5], // C5 E5 G5 C6
      follow: [440, 554.37, 659.25], // A4 C#5 E5
      share: [587.33, 880], // D5 A5
      like: [659.25, 783.99], // E5 G5
    };

    const notes = patterns[kind] || patterns.follow;

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const noteGain = ctx.createGain();
      osc.type = kind === 'gift' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.085);

      noteGain.gain.setValueAtTime(0.001, now + idx * 0.085);
      noteGain.gain.exponentialRampToValueAtTime(1, now + idx * 0.085 + 0.02);
      noteGain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.085 + 0.28);

      osc.connect(noteGain);
      noteGain.connect(masterGain);

      osc.start(now + idx * 0.085);
      osc.stop(now + idx * 0.085 + 0.3);
    });
  }

  public dispose(): void {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const audioEngine = new LazyAudioEngine();
