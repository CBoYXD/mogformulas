import type { Appearance } from '../features/profile/engine/appearance';
import type { WorldMode } from '../types/curriculum';

class SoundEngine {
  private ctx: AudioContext | null = null;
  public enabled = true;
  public pack: Appearance['sound'] = 'classic';

  private ensureCtx(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
  ): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const pack = this.pack;
    osc.type =
      pack === 'glass'
        ? 'sine'
        : pack === 'synth'
          ? 'triangle'
          : pack === 'retro'
            ? 'square'
            : type;
    const transpose = pack === 'glass' ? 1.5 : pack === 'synth' ? 0.75 : pack === 'retro' ? 0.5 : 1;
    osc.frequency.setValueAtTime(freq * transpose, now);
    if (pack === 'retro') volume *= 0.5;
    if (pack === 'glass') duration *= 1.45;
    if (pack === 'synth') osc.frequency.exponentialRampToValueAtTime(freq * 0.5, now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playCorrect(_world: WorldMode, streak: number): void {
    const boost = Math.min(streak * 25, 220);
    this.tone(587 + boost, 0.1, 'sine', 0.06, 0);
    this.tone(880 + boost, 0.16, 'sine', 0.05, 0.07);
  }

  public playWrong(_world: WorldMode): void {
    this.tone(210, 0.14, 'triangle', 0.06, 0);
    this.tone(160, 0.18, 'sine', 0.06, 0.1);
  }

  public playWireSnip(): void {
    this.tone(1100, 0.04, 'square', 0.04, 0);
    this.tone(720, 0.09, 'sine', 0.06, 0.04);
  }

  public playCoinPickup(combo = 1): void {
    const f = 760 + Math.min(combo * 55, 350);
    this.tone(f, 0.06, 'sine', 0.06, 0);
    this.tone(f * 1.33, 0.1, 'triangle', 0.06, 0.045);
  }

  public playTowerLand(perfect: boolean): void {
    if (perfect) {
      this.tone(523, 0.07, 'sine', 0.06, 0);
      this.tone(659, 0.07, 'sine', 0.06, 0.06);
      this.tone(784, 0.14, 'triangle', 0.07, 0.12);
    } else {
      this.tone(320, 0.08, 'triangle', 0.06, 0);
      this.tone(420, 0.09, 'sine', 0.05, 0.05);
    }
  }

  public playClick(): void {
    this.tone(640, 0.035, 'triangle', 0.035, 0);
  }

  public playBossStart(): void {
    this.tone(220, 0.12, 'sawtooth', 0.05, 0);
    this.tone(277, 0.12, 'sawtooth', 0.05, 0.11);
    this.tone(330, 0.2, 'triangle', 0.06, 0.22);
  }

  public playTick(): void {
    this.tone(920, 0.025, 'sine', 0.03, 0);
  }

  public playVictory(): void {
    this.tone(523, 0.1, 'triangle', 0.07, 0);
    this.tone(659, 0.1, 'triangle', 0.07, 0.09);
    this.tone(784, 0.12, 'triangle', 0.07, 0.18);
    this.tone(1047, 0.24, 'sine', 0.08, 0.27);
  }

  public playDefeat(): void {
    this.tone(330, 0.14, 'triangle', 0.06, 0);
    this.tone(262, 0.22, 'sine', 0.06, 0.12);
  }

  public haptic(pattern: number | number[]): void {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore blocked vibration calls.
      }
    }
  }
}

export const soundEngine = new SoundEngine();
