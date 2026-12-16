#!/usr/bin/env node
/**
 * One-time batch Arabic voice clip generator using Gemini TTS (@google/genai).
 *
 * Usage:
 *   GEMINI_API_KEY="your-key" node scripts/generateAudioGemini.mjs
 *
 * Optional env vars:
 *   GEMINI_TTS_MODEL="gemini-2.5-flash-preview-tts" (or "gemini-3.8-flash-tts" / "gemini-3.8-flash-lite-tts")
 *   GEMINI_TTS_VOICE="Aoede" (warm cheerful voice; alternatives: "Kore", "Zephyr", "Puck")
 *
 * Output:
 *   Writes lightweight 48kbps mono MP3 clips to `public/audio/{audioKey}.mp3`
 *   (wraps raw 24kHz audio/L16 PCM into a 44-byte RIFF WAV header first, then encodes via ffmpeg).
 *   Skips any file that already exists so personal/custom recordings are never overwritten.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const MANIFEST_PATH = path.join(ROOT_DIR, 'src', 'data', 'audioManifest.ts');
const OUTPUT_DIR = path.join(ROOT_DIR, 'public', 'audio');

const MODEL = process.env.GEMINI_TTS_MODEL || 'gemini-2.5-flash-preview-tts';
const VOICE_NAME = process.env.GEMINI_TTS_VOICE || 'Aoede';

/** Parse all vocalized entries directly from src/data/audioManifest.ts */
function loadManifestEntries() {
  const source = fs.readFileSync(MANIFEST_PATH, 'utf8');
  const entryRegex =
    /key:\s*'([a-z0-9_]+)'[\s\S]*?textArVocalized:\s*'([^']+)'[\s\S]*?toneHint:\s*'([^']+)'/g;
  const entries = [];
  let match;
  while ((match = entryRegex.exec(source)) !== null) {
    entries.push({
      key: match[1],
      textArVocalized: match[2],
      toneHint: match[3],
    });
  }
  if (entries.length === 0) {
    throw new Error(`Could not parse any audio manifest entries from ${MANIFEST_PATH}`);
  }
  return entries;
}

/** Check if ffmpeg is installed for 48kbps mono MP3 conversion */
function hasFfmpeg() {
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

/**
 * Wrap raw little-endian 16-bit PCM (audio/L16) into a valid 44-byte RIFF WAV container.
 * If bytes already begin with a RIFF header (e.g., gemini-3.8 unary WAV), returns unchanged.
 */
function ensureWavBuffer(rawBuffer, sampleRate = 24000, channels = 1, bitsPerSample = 16) {
  if (
    rawBuffer.length >= 12 &&
    rawBuffer.toString('ascii', 0, 4) === 'RIFF' &&
    rawBuffer.toString('ascii', 8, 12) === 'WAVE'
  ) {
    return rawBuffer;
  }

  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;
  const dataSize = rawBuffer.length;
  const header = Buffer.alloc(44);

  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(16, 16); // PCM fmt chunk size
  header.writeUInt16LE(1, 20); // AudioFormat = 1 (Linear PCM)
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, rawBuffer]);
}

function parseSampleRateFromMime(mimeType) {
  if (!mimeType) return 24000;
  const match = /rate=(\d+)/i.exec(mimeType);
  return match ? Number(match[1]) : 24000;
}

/** Synthesize one clip using either Gemini 3.8 Interactions TTS or Gemini 2.5 Preview TTS */
async function synthesizeClip(audioAi, entry) {
  const isGemini38 = MODEL.startsWith('gemini-3.8-');

  if (isGemini38) {
    const interaction = await audioAi.interactions.create({
      model: MODEL,
      input: [
        {
          type: 'text',
          text: entry.textArVocalized,
          annotations: [
            {
              type: 'speech_metadata',
              style: `Warm, cheerful Arabic children's chess teacher for a 5-year-old. ${entry.toneHint}`,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: 'ar-XA',
            voice: VOICE_NAME,
          },
        ],
      },
      store: false,
    });

    const outputAudio = interaction.output_audio;
    if (!outputAudio?.data) {
      throw new Error(`No audio data returned for "${entry.key}"`);
    }
    const rawBytes = Buffer.from(outputAudio.data, 'base64');
    return ensureWavBuffer(rawBytes, parseSampleRateFromMime(outputAudio.mime_type));
  }

  // Default path: gemini-2.5-flash-preview-tts (returns audio/L16;rate=24000 PCM)
  const prompt = `اقرأ الجملة العربية التالية بصوت معلمة أطفال دافئ ومبهج وواضح لطفل عمره 5 سنوات (${entry.toneHint}). لا تضف أي كلمات إضافية:\n${entry.textArVocalized}`;
  const response = await audioAi.models.generateContent({
    model: MODEL,
    contents: [{ parts: [{ text: prompt }] }],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: {
            voiceName: VOICE_NAME,
          },
        },
      },
    },
  });

  const parts = response?.candidates?.[0]?.content?.parts ?? [];
  const audioPart = parts.find((p) => p?.inlineData?.data);
  if (!audioPart?.inlineData?.data) {
    throw new Error(`No inline audio data returned for "${entry.key}"`);
  }

  const rawBytes = Buffer.from(audioPart.inlineData.data, 'base64');
  const sampleRate = parseSampleRateFromMime(audioPart.inlineData.mimeType);
  return ensureWavBuffer(rawBytes, sampleRate, 1, 16);
}

async function main() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error('Error: GEMINI_API_KEY environment variable is required.');
    console.error('Tip: For a zero-API-key fallback, run: python3 scripts/generateAudioEdge.py');
    process.exit(1);
  }

  const audioAi = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  const entries = loadManifestEntries();
  const ffmpegAvailable = hasFfmpeg();

  console.log(
    `Generating ${entries.length} Arabic voice clips with model="${MODEL}", voice="${VOICE_NAME}" (ffmpeg=${ffmpegAvailable ? 'yes -> 48kbps mono mp3' : 'no -> wav'})...`
  );

  let generated = 0;
  let skipped = 0;
  let failed = 0;

  for (const entry of entries) {
    const mp3Path = path.join(OUTPUT_DIR, `${entry.key}.mp3`);
    const wavPath = path.join(OUTPUT_DIR, `${entry.key}.wav`);

    if (fs.existsSync(mp3Path)) {
      console.log(`  [skip] ${entry.key}.mp3 already exists`);
      skipped++;
      continue;
    }

    try {
      const wavBuffer = await synthesizeClip(audioAi, entry);
      if (ffmpegAvailable) {
        fs.writeFileSync(wavPath, wavBuffer);
        execFileSync(
          'ffmpeg',
          ['-y', '-loglevel', 'error', '-i', wavPath, '-ac', '1', '-ar', '24000', '-b:a', '48k', mp3Path],
          { stdio: 'inherit' }
        );
        fs.unlinkSync(wavPath);
        console.log(`  [ok]   ${entry.key}.mp3`);
      } else {
        fs.writeFileSync(wavPath, wavBuffer);
        console.log(`  [ok]   ${entry.key}.wav (install ffmpeg to convert to .mp3)`);
      }
      generated++;
    } catch (err) {
      failed++;
      console.error(`  [fail] ${entry.key}:`, err instanceof Error ? err.message : err);
    }

    // Gentle pacing to avoid rate limits
    await new Promise((r) => setTimeout(r, 350));
  }

  console.log(`\nDone! generated=${generated}, skipped=${skipped}, failed=${failed}`);
  if (failed > 0) process.exit(1);
}

main();
