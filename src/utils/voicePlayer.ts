import type { AudioKey } from '@/src/data/audioManifest';
import { soundEngine } from '@/lib/sound-effects';

export type StaticAudioExt = '.wav' | '.webm' | '.mp3' | '.m4a';

/**
 * Recorded clips exported from our Mic Recorder were encoded as 24kHz mono `.wav`
 * (with `.webm` fallback when AudioContext decoding was unavailable).
 * Prioritize `.wav` first, then cleanly fall back across `.webm`, `.mp3`, and `.m4a`.
 */
export const DEFAULT_EXT_ORDER: readonly StaticAudioExt[] = ['.wav', '.webm', '.mp3', '.m4a'];

/**
 * Pure helper returning the ordered list of extensions to try for a clip.
 * Once any clip succeeds during the session, `detectedExt` is placed first so
 * subsequent clips load directly without repeated 404 probes.
 */
export function getAudioExtensionCandidates(
  detectedExt: StaticAudioExt | null
): StaticAudioExt[] {
  if (!detectedExt) {
    return [...DEFAULT_EXT_ORDER];
  }
  return [detectedExt, ...DEFAULT_EXT_ORDER.filter((ext) => ext !== detectedExt)];
}

/**
 * Zero-latency, offline-ready Pre-generated Static Audio Manager.
 * - Prioritizes `.wav` (our recorded ZIP export format) with clean fallback across
 *   `['.wav', '.webm', '.mp3', '.m4a']`.
 * - Remembers the first working extension in memory for the session to avoid repeated 404s.
 * - Unlocks both Web AudioContext and HTML5 Audio on the first `pointerdown` / `touchstart`.
 * - Zero `window.speechSynthesis` fallback: if an audio file is missing, fails silently
 *   while keeping Web Audio SFX active.
 */
class StaticVoicePlayer {
  private enabled = true;
  private unlocked = false;
  private unlockListenerAttached = false;
  private detectedExt: StaticAudioExt | null = null;
  private cache = new Map<AudioKey, HTMLAudioElement>();
  private triedExts = new Map<AudioKey, Set<StaticAudioExt>>();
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

      // If a clip was queued before audio unlock and voice is enabled, play it now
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

  getDetectedExtension(): StaticAudioExt | null {
    return this.detectedExt;
  }

  private pickNextExtension(audioKey: AudioKey): StaticAudioExt | null {
    const tried = this.triedExts.get(audioKey);
    const candidates = getAudioExtensionCandidates(this.detectedExt);
    for (const ext of candidates) {
      if (!tried || !tried.has(ext)) {
        return ext;
      }
    }
    return null;
  }

  private handleLoadFailure(
    audioKey: AudioKey,
    failedExt: StaticAudioExt,
    failedAudio: HTMLAudioElement
  ) {
    const wasActive = this.activeAudio === failedAudio;
    if (this.cache.get(audioKey) === failedAudio) {
      this.cache.delete(audioKey);
    }
    if (wasActive) {
      this.activeAudio = null;
    }

    let tried = this.triedExts.get(audioKey);
    if (!tried) {
      tried = new Set<StaticAudioExt>();
      this.triedExts.set(audioKey, tried);
    }
    tried.add(failedExt);

    const nextExt = this.pickNextExtension(audioKey);
    if (nextExt && !this.missingKeys.has(audioKey)) {
      if (wasActive) {
        this.startPlayback(audioKey, true);
      }
      return;
    }

    // All candidate extensions failed -> remember silently so we never retry
    this.missingKeys.add(audioKey);
  }

  private getOrCreateAudio(
    audioKey: AudioKey
  ): { audio: HTMLAudioElement; ext: StaticAudioExt } | null {
    if (!this.isBrowser() || this.missingKeys.has(audioKey)) return null;

    const cached = this.cache.get(audioKey);
    if (cached) {
      const cachedExt = (cached.dataset?.audioExt as StaticAudioExt | undefined) ?? this.detectedExt ?? '.wav';
      return { audio: cached, ext: cachedExt };
    }

    const ext = this.pickNextExtension(audioKey);
    if (!ext) {
      this.missingKeys.add(audioKey);
      return null;
    }

    const audio = new Audio(`/audio/${audioKey}${ext}`);
    audio.preload = 'auto';
    audio.dataset.audioExt = ext;

    const rememberWorkingExt = () => {
      if (!this.detectedExt) {
        this.detectedExt = ext;
      }
    };

    audio.addEventListener('canplay', rememberWorkingExt, { once: true });
    audio.addEventListener('loadeddata', rememberWorkingExt, { once: true });
    audio.addEventListener(
      'error',
      () => {
        this.handleLoadFailure(audioKey, ext, audio);
      },
      { once: true }
    );

    this.cache.set(audioKey, audio);
    return { audio, ext };
  }

  private startPlayback(audioKey: AudioKey, force: boolean) {
    const entry = this.getOrCreateAudio(audioKey);
    if (!entry) return;
    const { audio, ext } = entry;

    try {
      audio.currentTime = 0;
    } catch {
      // Ignore seek errors before metadata loads
    }

    this.activeAudio = audio;

    try {
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            if (!this.detectedExt) {
              this.detectedExt = ext;
            }
          })
          .catch((err: unknown) => {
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
              this.handleLoadFailure(audioKey, ext, audio);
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
   * Play a pre-generated static Arabic voice clip (`/audio/${audioKey}<ext>`).
   * Pass `force = true` for explicit Replay Speaker button taps.
   */
  play(audioKey: AudioKey | undefined, force = false) {
    if (!audioKey || !this.isBrowser()) return;
    if (!this.enabled && !force) return;
    if (this.missingKeys.has(audioKey)) return;

    this.attachUnlockListener();
    this.stop();

    if (force) {
      // Explicit user tap unlocks audio & Web AudioContext immediately
      this.unlocked = true;
      soundEngine.unlock();
    }

    this.startPlayback(audioKey, force);
  }
}

export const voicePlayer = new StaticVoicePlayer();
