import type { AudioKey } from '@/src/data/audioManifest';

type AudioExt = 'mp3' | 'wav' | 'webm';

const EXT_FALLBACK_ORDER: AudioExt[] = ['mp3', 'wav', 'webm'];

/**
 * Zero-latency, offline-ready Pre-generated Static Audio Manager.
 * Checks `/audio/${audioKey}.mp3` first (lightweight for PWA), with automatic
 * fallback to `.wav` and `.webm` so whichever format is uploaded to `public/audio/`
 * plays seamlessly. Unlocks on first interaction, cancels active clips immediately
 * on move/replay, and fails completely silently if no asset exists yet.
 */
class StaticVoicePlayer {
  private enabled = true;
  private unlocked = false;
  private unlockListenerAttached = false;
  private cache = new Map<AudioKey, HTMLAudioElement>();
  private extIndexMap = new Map<AudioKey, number>();
  private missingKeys = new Set<AudioKey>();
  private activeAudio: HTMLAudioElement | null = null;
  private pendingKey: AudioKey | null = null;

  constructor() {
    this.attachUnlockListener();
  }

  private isBrowser(): boolean {
    return typeof window !== 'undefined' && typeof Audio !== 'undefined';
  }

  private attachUnlockListener() {
    if (!this.isBrowser() || this.unlockListenerAttached) return;
    this.unlockListenerAttached = true;

    const handleFirstInteraction = () => {
      this.unlocked = true;
      window.removeEventListener('pointerdown', handleFirstInteraction, true);
      window.removeEventListener('keydown', handleFirstInteraction, true);

      // If a clip was queued before audio unlock and voice is enabled, play it now
      if (this.pendingKey && this.enabled) {
        const queued = this.pendingKey;
        this.pendingKey = null;
        this.play(queued);
      }
    };

    window.addEventListener('pointerdown', handleFirstInteraction, true);
    window.addEventListener('keydown', handleFirstInteraction, true);
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) {
      this.pendingKey = null;
      this.stop();
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  private handleLoadFailure(audioKey: AudioKey, failedExtIdx: number, failedAudio: HTMLAudioElement) {
    const wasActive = this.activeAudio === failedAudio;
    if (this.cache.get(audioKey) === failedAudio) {
      this.cache.delete(audioKey);
    }
    if (wasActive) {
      this.activeAudio = null;
    }

    const nextIdx = failedExtIdx + 1;
    if (nextIdx < EXT_FALLBACK_ORDER.length && !this.missingKeys.has(audioKey)) {
      this.extIndexMap.set(audioKey, nextIdx);
      if (wasActive) {
        this.startPlayback(audioKey, true);
      }
      return;
    }

    // None of .mp3 / .wav / .webm exists -> remember silently so we never retry
    this.missingKeys.add(audioKey);
  }

  private getOrCreateAudio(
    audioKey: AudioKey
  ): { audio: HTMLAudioElement; extIdx: number } | null {
    if (!this.isBrowser() || this.missingKeys.has(audioKey)) return null;

    const extIdx = this.extIndexMap.get(audioKey) ?? 0;
    const ext = EXT_FALLBACK_ORDER[extIdx];
    let audio = this.cache.get(audioKey);
    if (!audio) {
      audio = new Audio(`/audio/${audioKey}.${ext}`);
      audio.preload = 'auto';
      const capturedAudio = audio;
      capturedAudio.addEventListener(
        'error',
        () => {
          this.handleLoadFailure(audioKey, extIdx, capturedAudio);
        },
        { once: true }
      );
      this.cache.set(audioKey, capturedAudio);
    }
    return { audio, extIdx };
  }

  private startPlayback(audioKey: AudioKey, force: boolean) {
    const entry = this.getOrCreateAudio(audioKey);
    if (!entry) return;
    const { audio, extIdx } = entry;

    try {
      audio.currentTime = 0;
    } catch {
      // Ignore seek errors before metadata loads
    }

    this.activeAudio = audio;

    try {
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch((err: unknown) => {
          const errName =
            typeof err === 'object' && err !== null && 'name' in err
              ? String((err as { name?: string }).name)
              : '';
          if (errName === 'NotAllowedError' && !this.unlocked && !force) {
            if (this.activeAudio === audio) {
              this.activeAudio = null;
            }
            this.pendingKey = audioKey;
          } else if (errName !== 'AbortError') {
            this.handleLoadFailure(audioKey, extIdx, audio);
          }
        });
      }
    } catch {
      if (this.activeAudio === audio) {
        this.activeAudio = null;
      }
    }
  }

  /** Warm browser cache for upcoming drill clips without playing them */
  preload(keys: AudioKey[]) {
    if (!this.isBrowser() || !this.enabled) return;
    for (const key of keys) {
      if (this.missingKeys.has(key) || this.cache.has(key)) continue;
      this.getOrCreateAudio(key);
    }
  }

  /** Immediately cancel any currently playing voice clip */
  stop() {
    this.pendingKey = null;
    if (!this.activeAudio) return;
    try {
      this.activeAudio.pause();
      this.activeAudio.currentTime = 0;
    } catch {
      // Ignore pause errors on unloaded media
    }
    this.activeAudio = null;
  }

  /**
   * Play a pre-generated static Arabic voice clip (`/audio/${audioKey}.mp3` with `.wav` & `.webm` fallback).
   * Pass `force = true` for explicit Replay Speaker button taps.
   */
  play(audioKey: AudioKey | undefined, force = false) {
    if (!audioKey || !this.isBrowser()) return;
    if (!this.enabled && !force) return;
    if (this.missingKeys.has(audioKey)) return;

    this.attachUnlockListener();
    this.stop();

    if (force) {
      // Explicit user tap unlocks audio immediately
      this.unlocked = true;
    }

    this.startPlayback(audioKey, force);
  }
}

export const voicePlayer = new StaticVoicePlayer();
