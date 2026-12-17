import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getAudioUrl, STATIC_AUDIO_EXT } from './voicePlayer';

describe('voicePlayer strict MP3 resolution', () => {
  it('locks static voice clips strictly to .mp3 with zero extension probing', () => {
    assert.equal(STATIC_AUDIO_EXT, '.mp3');
    assert.equal(getAudioUrl('demo_r1_l1'), '/audio/demo_r1_l1.mp3');
    assert.equal(getAudioUrl('praise_1'), '/audio/praise_1.mp3');
    assert.equal(getAudioUrl('boss_intro_6'), '/audio/boss_intro_6.mp3');
  });
});
