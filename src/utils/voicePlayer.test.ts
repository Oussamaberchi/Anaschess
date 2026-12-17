import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getAudioUrl, playVoiceAndWait, STATIC_AUDIO_EXT, voicePlayer } from './voicePlayer';

class MockAudio {
  static instances: MockAudio[] = [];
  src: string;
  preload = 'none';
  currentTime = 0;
  paused = false;
  playMode: 'resolve' | 'rejectError' = 'resolve';
  private listeners = new Map<string, Set<() => void>>();

  constructor(src: string) {
    this.src = src;
    MockAudio.instances.push(this);
  }

  addEventListener(type: string, cb: () => void) {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(cb);
  }

  removeEventListener(type: string, cb: () => void) {
    this.listeners.get(type)?.delete(cb);
  }

  emit(type: string) {
    for (const cb of [...(this.listeners.get(type) ?? [])]) {
      this.listeners.get(type)?.delete(cb);
      cb();
    }
  }

  play() {
    this.paused = false;
    if (this.playMode === 'rejectError') {
      const err = new Error('Media load error');
      err.name = 'NotSupportedError';
      return Promise.reject(err);
    }
    return Promise.resolve();
  }

  pause() {
    this.paused = true;
  }
}

describe('voicePlayer strict MP3 resolution & playVoiceAndWait', () => {
  const originalWindow = globalThis.window;
  const originalAudio = globalThis.Audio;

  beforeEach(() => {
    MockAudio.instances = [];
    (globalThis as unknown as { window: Record<string, unknown> }).window = {
      addEventListener: () => {},
      removeEventListener: () => {},
    };
    (globalThis as unknown as { Audio: typeof MockAudio }).Audio = MockAudio;
    voicePlayer.setEnabled(true);
  });

  afterEach(() => {
    voicePlayer.stop();
    voicePlayer.setEnabled(true);
    (globalThis as unknown as { window: typeof originalWindow }).window = originalWindow;
    (globalThis as unknown as { Audio: typeof originalAudio }).Audio = originalAudio;
  });

  it('locks static voice clips strictly to .mp3 with zero extension probing', () => {
    assert.equal(STATIC_AUDIO_EXT, '.mp3');
    assert.equal(getAudioUrl('demo_r1_l1'), '/audio/demo_r1_l1.mp3');
    assert.equal(getAudioUrl('praise_1'), '/audio/praise_1.mp3');
    assert.equal(getAudioUrl('boss_intro_6'), '/audio/boss_intro_6.mp3');
  });

  it('resolves playVoiceAndWait strictly when audio fires ended', async () => {
    let resolved = false;
    const p = playVoiceAndWait('praise_1', 2000).then(() => {
      resolved = true;
    });

    await new Promise((r) => setTimeout(r, 20));
    assert.equal(resolved, false, 'must wait until audio fires ended');
    assert.equal(MockAudio.instances.length, 1);
    assert.equal(MockAudio.instances[0].src, '/audio/praise_1.mp3');

    MockAudio.instances[0].emit('ended');
    await p;
    assert.equal(resolved, true);
  });

  it('resolves immediately (0ms) when voice is toggled OFF', async () => {
    voicePlayer.setEnabled(false);
    const start = Date.now();
    await playVoiceAndWait('praise_2', 2000);
    const elapsed = Date.now() - start;
    assert.ok(elapsed < 40, `expected immediate resolve when muted, took ${elapsed}ms`);
    assert.equal(MockAudio.instances.length, 0);
  });

  it('resolves safely on audio error or maxTimeoutMs without freezing', async () => {
    // Fallback timeout check
    const start = Date.now();
    await playVoiceAndWait('praise_3', 50);
    assert.ok(Date.now() - start >= 40, 'should resolve via maxTimeoutMs fallback');

    // Error event check
    const pErr = playVoiceAndWait('praise_4', 2000);
    await new Promise((r) => setTimeout(r, 10));
    MockAudio.instances[MockAudio.instances.length - 1].emit('error');
    await pErr;
  });

  it('unblocks a pending playVoiceAndWait immediately if stop() is called', async () => {
    let resolved = false;
    const p = playVoiceAndWait('praise_5', 3000).then(() => {
      resolved = true;
    });
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(resolved, false);
    voicePlayer.stop();
    await p;
    assert.equal(resolved, true);
  });
});
