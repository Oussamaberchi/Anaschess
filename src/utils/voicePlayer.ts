import type { AudioKey } from '@/src/data/audioManifest';
import { soundEngine } from '@/lib/sound-effects';

export const STATIC_AUDIO_EXT = '.mp3' as const;

/**
 * Pure helper returning the direct static MP3 path for any audio key.
 * Locked strictly to `.mp3` for zero-404, instant playback.
 */
export function getAudioUrl(audioKey: AudioKey | string): string {
  return `/audio/${audioKey}${STATIC_AUDIO_EXT}`;
}

/**
 * Zero-latency, offline-ready Pre-generated Static MP3 Audio Manager.
 * - Loads `/audio/${audioKey}.mp3` directly (zero extension probing, zero 404 cascades).
 * - Unlocks both Web AudioContext and HTML5 Audio on the first `pointerdown` / `touchstart`.
 * - Provides both fire-and-forget `play()` and promise-based `playVoiceAndWait()` so transitions
 *   never cut off praise or coaching clips mid-word.
 * - Fails silently if a file is missing while keeping Web Audio SFX active.
 */
class StaticVoicePlayer {
  private enabled = true;
  private unlocked = false;
  private unlockListenerAttached = false;
  private cache = new Map<AudioKey, HTMLAudioElement>();
  private missingKeys = new Set<AudioKey>();
  private activeAudio: HTMLAudioElement | null = null;
  private activeWaitResolver: (() => void) | null = null;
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

  /** Immediately cancel any currently playing voice clip and unblock any waiter */
  stop() {
    this.pendingKey = null;

    if (this.activeWaitResolver) {
      const resolver = this.activeWaitResolver;
      this.activeWaitResolver = null;
      resolver();
    }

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

  /**
   * Play `/audio/${audioKey}.mp3` and resolve strictly when the clip finishes (`ended`),
   * or safely on `error` / `maxTimeoutMs` fallback so transitions never freeze.
   * Resolves immediately (`0ms`) when Voice is toggled OFF or audio is unavailable.
   */
  playVoiceAndWait(audioKey: string, maxTimeoutMs = 4000): Promise<void> {
    if (!audioKey || !this.enabled || !this.isBrowser()) {
      return Promise.resolve();
    }

    const key = audioKey as AudioKey;
    if (this.missingKeys.has(key)) {
      return Promise.resolve();
    }

    this.attachUnlockListener();
    this.stop();

    const audio = this.getOrCreateAudio(key);
    if (!audio) {
      return Promise.resolve();
    }

    try {
      audio.currentTime = 0;
    } catch {
      // Ignore seek errors before metadata loads
    }

    this.activeAudio = audio;

    return new Promise<void>((resolve) => {
      let settled = false;
      let timerId: ReturnType<typeof setTimeout> | null = null;

      const finish = () => {
        if (settled) return;
        settled = true;
        if (timerId !== null) {
          clearTimeout(timerId);
          timerId = null;
        }
        audio.removeEventListener('ended', onEnded);
        audio.removeEventListener('error', onError);
        if (this.activeWaitResolver === finish) {
          this.activeWaitResolver = null;
        }
        if (this.activeAudio === audio) {
          this.activeAudio = null;
        }
        resolve();
      };

      const onEnded = () => {
        finish();
      };

      const onError = () => {
        this.markMissing(key, audio);
        finish();
      };

      this.activeWaitResolver = finish;
      audio.addEventListener('ended', onEnded, { once: true });
      audio.addEventListener('error', onError, { once: true });
      timerId = setTimeout(finish, Math.max(0, maxTimeoutMs));

      try {
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.then === 'function') {
          playPromise.catch((err: unknown) => {
            const errName =
              typeof err === 'object' && err !== null && 'name' in err
                ? String((err as { name?: string }).name)
                : '';
            if (errName === 'AbortError') {
              finish();
              return;
            }
            if (errName !== 'NotAllowedError') {
              this.markMissing(key, audio);
            }
            finish();
          });
        }
      } catch {
        finish();
      }
    });
  }
}

export const voicePlayer = new StaticVoicePlayer();

export function playVoiceAndWait(audioKey: string, maxTimeoutMs = 4000): Promise<void> {
  return voicePlayer.playVoiceAndWait(audioKey, maxTimeoutMs);
}
