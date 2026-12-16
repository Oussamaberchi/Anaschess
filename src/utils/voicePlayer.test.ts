import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_EXT_ORDER,
  getAudioExtensionCandidates,
} from './voicePlayer';

describe('voicePlayer extension resolution & session caching', () => {
  it('prioritizes recorded .wav first followed by .webm, .mp3, .m4a', () => {
    assert.deepEqual([...DEFAULT_EXT_ORDER], ['.wav', '.webm', '.mp3', '.m4a']);
    assert.deepEqual(getAudioExtensionCandidates(null), ['.wav', '.webm', '.mp3', '.m4a']);
  });

  it('places the detected working extension first without duplicating entries', () => {
    assert.deepEqual(getAudioExtensionCandidates('.mp3'), ['.mp3', '.wav', '.webm', '.m4a']);
    assert.deepEqual(getAudioExtensionCandidates('.webm'), ['.webm', '.wav', '.mp3', '.m4a']);
    assert.deepEqual(getAudioExtensionCandidates('.m4a'), ['.m4a', '.wav', '.webm', '.mp3']);
    assert.deepEqual(getAudioExtensionCandidates('.wav'), ['.wav', '.webm', '.mp3', '.m4a']);
  });
});
