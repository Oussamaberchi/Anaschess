import type { AudioKey } from '@/src/data/audioManifest';
import { soundEngine } from '@/lib/sound-effects';

export const STATIC_AUDIO_EXT = '.mp3' as const;

/**
 * Pure helper returning the direct static MP3 path for any audio key.
 * Locked strictly to `.mp3` for zero-404, instant playback.
 */
export function getAudioUrl(audioKey: AudioKey): string {
  return `/audio/${audioKey}${STATIC_AUDIO_EXT}`;
}

/**
 * Zero-latency, offline-ready Pre-generated Static MP3 Audio Manager.
 * - Loads `/audio/${audioKey}.mp3` directly (zero extension probing, zero 404 cascades).
 * - Unlocks both Web AudioContext and HTML5 Audio on the first `pointerdown` / `touchstart`.
 * - Fails silently if a file is missing while keeping Web Audio SFX active.
 */
class StaticVoicePlayer {
  private enabled = true;
  private unlocked = false;
  private unlockListenerAttached = false;
  private cache = new Map<AudioKey, HTMLAudioElement>();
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
      soundEngine.unlock();
      window.removeEventListener('pointerdown', handleFirstInteraction, true);
      window.removeEventListener('touchstart', handleFirstInteraction, true);
      window.removeEventListener('keydown', handleFirstInteraction, true);

      if (this.pendingKey && this.enabled) {
        const queued = this.pendingKey;
        this.pendingKey = null;
        this.play(queued);
      }
    };

    window.addEventListener('pointerdown', handleFirstInteraction, true);
    window.addEventListener('touchstart', handleFirstInteraction, true);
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

  private markMissing(audioKey: AudioKey, failedAudio: HTMLAudioElement) {
    if (this.cache.get(audioKey) === failedAudio) {
      this.cache.delete(audioKey);
    }
    if (this.activeAudio === failedAudio) {
      this.activeAudio = null;
    }
    this.missingKeys.add(audioKey);
  }

  private getOrCreateAudio(audioKey: AudioKey): HTMLAudioElement | null {
    if (!this.isBrowser() || this.missingKeys.has(audioKey)) return null;

    const cached = this.cache.get(audioKey);
    if (cached) return cached;

    const audio = new Audio(getAudioUrl(audioKey));
    audio.preload = 'auto';

    audio.addEventListener(
      'error',
      () => {
        this.markMissing(audioKey, audio);
      },
      { once: true }
    );

    this.cache.set(audioKey, audio);
    return audio;
  }

  private startPlayback(audioKey: AudioKey, force: boolean) {
    const audio = this.getOrCreateAudio(audioKey);
    if (!audio) return;

    try {
      audio.currentTime = 0;
    } catch {
      // Ignore seek errors before metadata loads
    }

    this.activeAudio = audio;

    try {
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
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
            this.markMissing(audioKey, audio);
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
   * Play a pre-generated static Arabic MP3 voice clip (`/audio/${audioKey}.mp3`).
   * Pass `force = true` for explicit Replay Speaker button taps.
   */
  play(audioKey: AudioKey | undefined, force = false) {
    if (!audioKey || !this.isBrowser()) return;
    if (!this.enabled && !force) return;
    if (this.missingKeys.has(audioKey)) return;

    this.attachUnlockListener();
    this.stop();

    if (force) {
      this.unlocked = true;
      soundEngine.unlock();
    }

    this.startPlayback(audioKey, force);
  }
}

export const voicePlayer = new StaticVoicePlayer();
