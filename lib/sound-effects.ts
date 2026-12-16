// Synthesized Web Audio API sound effects (zero external audio files)

class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private unlockListenerAttached = false;

  constructor() {
    this.attachUnlockListener();
  }

  private attachUnlockListener() {
    if (typeof window === 'undefined' || this.unlockListenerAttached) return;
    this.unlockListenerAttached = true;

    const handleFirstGesture = () => {
      this.unlock();
      window.removeEventListener('pointerdown', handleFirstGesture, true);
      window.removeEventListener('touchstart', handleFirstGesture, true);
      window.removeEventListener('keydown', handleFirstGesture, true);
    };

    window.addEventListener('pointerdown', handleFirstGesture, true);
    window.addEventListener('touchstart', handleFirstGesture, true);
    window.addEventListener('keydown', handleFirstGesture, true);
  }

  /** Unlock / resume Web AudioContext cleanly on first pointerdown / touchstart */
  unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    this.attachUnlockListener();
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.14,
    startOffset = 0,
    endFreq?: number
  ) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playSelect() {
    this.tone(480, 0.055, 'sine', 0.07, 0, 560);
  }

  playMove() {
    // Crisp, pleasant wooden soft-pop click
    this.tone(210, 0.065, 'triangle', 0.15, 0, 120);
    this.tone(420, 0.035, 'sine', 0.05, 0.005, 260);
  }

  playCapture() {
    this.tone(280, 0.075, 'triangle', 0.16, 0, 130);
    this.tone(520, 0.09, 'sine', 0.09, 0.025, 640);
  }

  playCheck() {
    this.tone(587.33, 0.11, 'triangle', 0.13, 0);
    this.tone(783.99, 0.16, 'triangle', 0.13, 0.1);
  }

  playBlunderAlert() {
    this.tone(410, 0.12, 'triangle', 0.13, 0, 320);
    this.tone(320, 0.15, 'triangle', 0.11, 0.11, 260);
  }

  playError() {
    // Calm, soft low wooden thud (never harsh or jarring)
    this.tone(175, 0.11, 'sine', 0.09, 0, 135);
  }

  playHmm() {
    // Gentle, curious two-note "hmm?" inflection for legal-but-suboptimal moves
    this.tone(330, 0.12, 'sine', 0.1, 0, 310);
    this.tone(300, 0.16, 'sine', 0.09, 0.11, 355);
  }

  playVictory() {
    // Warm, calm 3-note chime on lesson completion
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((n, idx) => {
      this.tone(n, idx === 2 ? 0.28 : 0.12, 'triangle', 0.13, idx * 0.09);
    });
  }

  playStar() {
    this.tone(783.99, 0.11, 'sine', 0.1, 0, 987.77);
  }
}

export const soundEngine = new SoundEngine();
