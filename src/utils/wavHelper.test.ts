import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWavBytes,
  encodeMonoFloat32ToWav,
  ensureWavBytes,
  float32ToInt16PcmBytes,
  isWavBytes,
  parseSampleRateFromMime,
  resampleMonoFloat32,
} from './wavHelper';

describe('wavHelper (RIFF/WAV header builder & mic PCM resampler)', () => {
  it('wraps raw L16 PCM bytes in a valid 44-byte 24kHz mono WAV header', () => {
    const pcm = new Uint8Array([0x01, 0x02, 0x03, 0x04, 0x05, 0x06]);
    const wav = buildWavBytes(pcm, 24000, 1, 16);

    assert.equal(wav.byteLength, 44 + pcm.byteLength);
    assert.equal(isWavBytes(wav), true);

    const view = new DataView(wav.buffer);
    assert.equal(view.getUint32(4, true), 36 + pcm.byteLength); // ChunkSize
    assert.equal(view.getUint16(20, true), 1); // PCM format
    assert.equal(view.getUint16(22, true), 1); // Mono
    assert.equal(view.getUint32(24, true), 24000); // SampleRate
    assert.equal(view.getUint32(28, true), 48000); // ByteRate = 24000 * 1 * 2
    assert.equal(view.getUint16(32, true), 2); // BlockAlign
    assert.equal(view.getUint16(34, true), 16); // BitsPerSample
    assert.equal(view.getUint32(40, true), pcm.byteLength); // Data size
    assert.deepEqual(Array.from(wav.slice(44)), Array.from(pcm));
  });

  it('ensureWavBytes returns existing WAV bytes untouched', () => {
    const pcm = new Uint8Array([10, 20, 30, 40]);
    const wav = buildWavBytes(pcm, 24000, 1, 16);
    const wrappedAgain = ensureWavBytes(wav, 24000, 1, 16);

    assert.strictEqual(wrappedAgain, wav);
    assert.equal(wrappedAgain.byteLength, 48);
  });

  it('ensureWavBytes wraps raw PCM bytes when RIFF header is missing', () => {
    const rawPcm = new Uint8Array(100);
    assert.equal(isWavBytes(rawPcm), false);

    const wav = ensureWavBytes(rawPcm, 24000, 1, 16);
    assert.equal(isWavBytes(wav), true);
    assert.equal(wav.byteLength, 144);
  });

  it('parseSampleRateFromMime extracts valid rates and falls back to 24000', () => {
    assert.equal(parseSampleRateFromMime('audio/L16;codec=pcm;rate=24000'), 24000);
    assert.equal(parseSampleRateFromMime('audio/L16;rate=16000'), 16000);
    assert.equal(parseSampleRateFromMime('audio/wav'), 24000);
    assert.equal(parseSampleRateFromMime(undefined), 24000);
  });

  it('resamples 48kHz Float32 microphone samples to 24kHz mono 16-bit WAV cleanly', () => {
    const samples48k = new Float32Array(480); // 10ms at 48kHz
    for (let i = 0; i < samples48k.length; i++) {
      samples48k[i] = Math.sin((2 * Math.PI * 440 * i) / 48000);
    }

    const resampled = resampleMonoFloat32(samples48k, 48000, 24000);
    assert.equal(resampled.length, 240);

    const pcm = float32ToInt16PcmBytes(new Float32Array([-1, 0, 1]));
    const pcmView = new DataView(pcm.buffer);
    assert.equal(pcmView.getInt16(0, true), -32768);
    assert.equal(pcmView.getInt16(2, true), 0);
    assert.equal(pcmView.getInt16(4, true), 32767);

    const wav = encodeMonoFloat32ToWav(samples48k, 48000, 24000);
    assert.equal(isWavBytes(wav), true);
    assert.equal(wav.byteLength, 44 + 240 * 2);
  });
});
