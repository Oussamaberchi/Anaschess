/**
 * Pure RIFF/WAV and PCM utilities for 24kHz mono 16-bit audio.
 * - Ensures Gemini TTS outputs (audio/wav or raw audio/L16 PCM) always have a valid 44-byte RIFF header.
 * - Converts browser MediaRecorder decoded Float32 PCM buffers into lightweight universal 24kHz mono WAV files.
 */

export function isWavBytes(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 44) return false;
  // "RIFF" at 0..3 and "WAVE" at 8..11
  return (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x41 &&
    bytes[10] === 0x56 &&
    bytes[11] === 0x45
  );
}

export function parseSampleRateFromMime(mimeType?: string, defaultRate = 24000): number {
  if (!mimeType) return defaultRate;
  const match = mimeType.match(/rate=(\d+)/i);
  if (!match) return defaultRate;
  const parsed = Number.parseInt(match[1], 10);
  if (!Number.isFinite(parsed) || parsed < 8000 || parsed > 192000) {
    return defaultRate;
  }
  return parsed;
}

export function buildWavBytes(
  pcmBytes: Uint8Array,
  sampleRate = 24000,
  channels = 1,
  bitsPerSample = 16
): Uint8Array {
  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;
  const dataSize = pcmBytes.byteLength;
  const wav = new Uint8Array(44 + dataSize);
  const view = new DataView(wav.buffer);

  // ChunkID: "RIFF"
  wav[0] = 0x52;
  wav[1] = 0x49;
  wav[2] = 0x46;
  wav[3] = 0x46;
  // ChunkSize: 36 + Subchunk2Size
  view.setUint32(4, 36 + dataSize, true);
  // Format: "WAVE"
  wav[8] = 0x57;
  wav[9] = 0x41;
  wav[10] = 0x56;
  wav[11] = 0x45;

  // Subchunk1ID: "fmt "
  wav[12] = 0x66;
  wav[13] = 0x6d;
  wav[14] = 0x74;
  wav[15] = 0x20;
  // Subchunk1Size: 16 for PCM
  view.setUint32(16, 16, true);
  // AudioFormat: 1 (PCM)
  view.setUint16(20, 1, true);
  // NumChannels
  view.setUint16(22, channels, true);
  // SampleRate
  view.setUint32(24, sampleRate, true);
  // ByteRate
  view.setUint32(28, byteRate, true);
  // BlockAlign
  view.setUint16(32, blockAlign, true);
  // BitsPerSample
  view.setUint16(34, bitsPerSample, true);

  // Subchunk2ID: "data"
  wav[36] = 0x64;
  wav[37] = 0x61;
  wav[38] = 0x74;
  wav[39] = 0x61;
  // Subchunk2Size
  view.setUint32(40, dataSize, true);

  wav.set(pcmBytes, 44);
  return wav;
}

export function ensureWavBytes(
  rawBytes: Uint8Array,
  sampleRate = 24000,
  channels = 1,
  bitsPerSample = 16
): Uint8Array {
  if (isWavBytes(rawBytes)) {
    return rawBytes;
  }
  return buildWavBytes(rawBytes, sampleRate, channels, bitsPerSample);
}

/**
 * Downsamples/resamples a mono Float32 PCM array using linear interpolation.
 */
export function resampleMonoFloat32(
  input: Float32Array,
  sourceRate: number,
  targetRate = 24000
): Float32Array {
  if (input.length === 0 || sourceRate <= 0 || targetRate <= 0) {
    return new Float32Array(0);
  }
  if (sourceRate === targetRate) {
    return input;
  }
  const ratio = sourceRate / targetRate;
  const outLength = Math.max(1, Math.round(input.length / ratio));
  const out = new Float32Array(outLength);

  for (let i = 0; i < outLength; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const s0 = input[Math.min(idx, input.length - 1)];
    const s1 = input[Math.min(idx + 1, input.length - 1)];
    out[i] = s0 + (s1 - s0) * frac;
  }
  return out;
}

/**
 * Converts normalized Float32 PCM [-1, 1] into little-endian Int16 bytes.
 */
export function float32ToInt16PcmBytes(samples: Float32Array): Uint8Array {
  const bytes = new Uint8Array(samples.length * 2);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    const int16 = clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7fff);
    view.setInt16(i * 2, int16, true);
  }
  return bytes;
}

/**
 * Encodes Float32 mono audio samples directly into a standard 24kHz mono 16-bit WAV Uint8Array.
 */
export function encodeMonoFloat32ToWav(
  monoSamples: Float32Array,
  sourceSampleRate: number,
  targetSampleRate = 24000
): Uint8Array {
  const resampled = resampleMonoFloat32(monoSamples, sourceSampleRate, targetSampleRate);
  const pcmBytes = float32ToInt16PcmBytes(resampled);
  return buildWavBytes(pcmBytes, targetSampleRate, 1, 16);
}
