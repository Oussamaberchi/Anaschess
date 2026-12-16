import { GoogleGenAI } from '@google/genai';
import { NextRequest, NextResponse } from 'next/server';
import { ensureWavBytes, parseSampleRateFromMime } from '@/src/utils/wavHelper';

const ALLOWED_VOICES = new Set([
  'Aoede',
  'Puck',
  'Leda',
  'Zephyr',
  'Kore',
  'Fenrir',
  'Charon',
]);

type TtsModel = 'gemini-3.8-flash-lite-tts' | 'gemini-2.5-flash-preview-tts';

const ALLOWED_MODELS = new Set<TtsModel>([
  'gemini-3.8-flash-lite-tts',
  'gemini-2.5-flash-preview-tts',
]);

// Module-scope client configured for v1beta TTS endpoints
let cachedAudioAi: GoogleGenAI | null = null;
function getAudioAi(): GoogleGenAI {
  if (!cachedAudioAi) {
    cachedAudioAi = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });
  }
  return cachedAudioAi;
}

interface TtsSynthesisResult {
  wavBytes: Uint8Array;
  modelUsed: TtsModel;
}

async function synthesizeWithInteractions(
  ai: GoogleGenAI,
  text: string,
  voice: string,
  style?: string
): Promise<TtsSynthesisResult> {
  // Pass ONLY the clean vocalized Arabic text in `text`; optional tone goes solely in speech_metadata
  const inputItem: {
    type: 'text';
    text: string;
    annotations?: Array<{ type: 'speech_metadata'; style: string }>;
  } = {
    type: 'text',
    text,
  };
  if (style) {
    inputItem.annotations = [{ type: 'speech_metadata', style }];
  }

  const interaction = await (ai as unknown as {
    interactions: {
      create: (req: Record<string, unknown>) => Promise<{
        output_audio?: { data?: string; mime_type?: string };
        outputs?: Array<{ type?: string; data?: string; mime_type?: string }>;
      }>;
    };
  }).interactions.create({
    model: 'gemini-3.8-flash-lite-tts',
    input: [inputItem],
    response_format: { type: 'audio' },
    generation_config: {
      speech_config: [{ language: 'ar-XA', voice }],
    },
    store: false,
  });

  let base64Audio: string | undefined = interaction?.output_audio?.data;
  let mimeType: string | undefined = interaction?.output_audio?.mime_type;

  // Fallback inspection if returned inside outputs[]
  if (!base64Audio && Array.isArray(interaction?.outputs)) {
    for (const out of interaction.outputs) {
      if (out?.type === 'audio' && typeof out?.data === 'string') {
        base64Audio = out.data;
        mimeType = out.mime_type || mimeType;
        break;
      }
    }
  }

  if (!base64Audio) {
    throw new Error('لم يُرجع نموذج Gemini TTS بيانات صوتية.');
  }

  const rawBytes = new Uint8Array(Buffer.from(base64Audio, 'base64'));
  const sampleRate = parseSampleRateFromMime(mimeType, 24000);
  const wavBytes = ensureWavBytes(rawBytes, sampleRate, 1, 16);

  return { wavBytes, modelUsed: 'gemini-3.8-flash-lite-tts' };
}

async function synthesizeWithGenerateContent(
  ai: GoogleGenAI,
  text: string,
  voice: string
): Promise<TtsSynthesisResult> {
  // Pass ONLY the clean vocalized Arabic text — never embed style instructions in spoken contents
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash-preview-tts',
    contents: [{ role: 'user', parts: [{ text }] }],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: {
            voiceName: voice,
          },
        },
      },
    },
  });

  const parts = response.candidates?.[0]?.content?.parts ?? [];
  const audioPart = parts.find(
    (p) => p.inlineData?.data && p.inlineData?.mimeType?.startsWith('audio/')
  );

  if (!audioPart?.inlineData?.data) {
    throw new Error('لم يُرجع نموذج gemini-2.5-flash-preview-tts بيانات صوتية.');
  }

  const rawBytes = new Uint8Array(Buffer.from(audioPart.inlineData.data, 'base64'));
  const sampleRate = parseSampleRateFromMime(audioPart.inlineData.mimeType, 24000);
  const wavBytes = ensureWavBytes(rawBytes, sampleRate, 1, 16);

  return { wavBytes, modelUsed: 'gemini-2.5-flash-preview-tts' };
}

export async function POST(req: NextRequest) {
  if (!process.env.GEMINI_API_KEY) {
    return NextResponse.json(
      { error: 'مفتاح GEMINI_API_KEY غير مضبوط في بيئة الخادم.' },
      { status: 500 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'بيانات الطلب غير صالحة.' }, { status: 400 });
  }

  const payload = body as {
    text?: unknown;
    voice?: unknown;
    style?: unknown;
    model?: unknown;
  };

  const text = typeof payload.text === 'string' ? payload.text.trim() : '';
  if (!text || text.length > 500) {
    return NextResponse.json(
      { error: 'النص العربي مطلوب ويجب ألا يتجاوز 500 حرف.' },
      { status: 400 }
    );
  }

  const requestedVoice =
    typeof payload.voice === 'string' && ALLOWED_VOICES.has(payload.voice)
      ? payload.voice
      : 'Aoede';

  const requestedModel: TtsModel =
    typeof payload.model === 'string' && ALLOWED_MODELS.has(payload.model as TtsModel)
      ? (payload.model as TtsModel)
      : 'gemini-3.8-flash-lite-tts';

  const style =
    typeof payload.style === 'string' && payload.style.trim().length > 0
      ? payload.style.trim().slice(0, 160)
      : undefined;

  const ai = getAudioAi();

  try {
    let result: TtsSynthesisResult;

    if (requestedModel === 'gemini-3.8-flash-lite-tts') {
      try {
        result = await synthesizeWithInteractions(ai, text, requestedVoice, style);
      } catch (primaryErr: unknown) {
        // Fallback to gemini-2.5-flash-preview-tts only if the primary TTS model is unavailable/unsupported
        const msg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
        const isModelUnavailable =
          /404|not found|not_found|unsupported|interactions/i.test(msg);
        if (!isModelUnavailable) {
          throw primaryErr;
        }
        result = await synthesizeWithGenerateContent(ai, text, requestedVoice);
      }
    } else {
      result = await synthesizeWithGenerateContent(ai, text, requestedVoice);
    }

    const buffer = Buffer.from(result.wavBytes);
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': 'audio/wav',
        'Content-Length': String(buffer.byteLength),
        'Cache-Control': 'no-store',
        'X-TTS-Model': result.modelUsed,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'فشل توليد الصوت من Gemini TTS.';
    const status = /429|quota|rate/i.test(message) ? 429 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
