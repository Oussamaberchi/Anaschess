import { NextRequest, NextResponse } from 'next/server';

const VOICE_ID_REGEX = /^[A-Za-z0-9]{10,40}$/;

export async function POST(req: NextRequest) {
  // Accept temporary session key from request header or fallback to server env var
  const headerKey = req.headers.get('x-elevenlabs-key')?.trim() ?? '';
  const apiKey = headerKey || process.env.ELEVENLABS_API_KEY?.trim() || '';

  if (!apiKey) {
    return NextResponse.json(
      { error: 'يرجى إدخال مفتاح ElevenLabs API Key المؤقت أولاً.' },
      { status: 400 }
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
    voiceId?: unknown;
  };

  const text = typeof payload.text === 'string' ? payload.text.trim() : '';
  if (!text || text.length > 500) {
    return NextResponse.json(
      { error: 'النص العربي مطلوب ويجب ألا يتجاوز 500 حرف.' },
      { status: 400 }
    );
  }

  const voiceId = typeof payload.voiceId === 'string' ? payload.voiceId.trim() : '';
  if (!VOICE_ID_REGEX.test(voiceId)) {
    return NextResponse.json(
      { error: 'معرّف الصوت (Voice ID) غير صالح. يجب أن يتكون من أحرف وأرقام إنجليزية فقط.' },
      { status: 400 }
    );
  }

  // Strictly fixed upstream host — voiceId is already validated as alphanumeric only
  const endpoint = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`;

  try {
    const upstream = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text,
        model_id: 'eleven_multilingual_v2',
        voice_settings: {
          stability: 0.55,
          similarity_boost: 0.78,
        },
      }),
    });

    if (!upstream.ok) {
      let detail = '';
      try {
        const errJson = (await upstream.json()) as {
          detail?: { message?: string; status?: string } | string;
        };
        if (typeof errJson.detail === 'string') {
          detail = errJson.detail;
        } else if (errJson.detail?.message) {
          detail = errJson.detail.message;
        }
      } catch {
        // ignore parse failure
      }

      if (upstream.status === 401) {
        return NextResponse.json(
          { error: 'مفتاح ElevenLabs غير صحيح أو غير مفعّل. تحقق من المفتاح وجرّب مرة أخرى.' },
          { status: 401 }
        );
      }
      if (upstream.status === 404) {
        return NextResponse.json(
          { error: 'معرّف الصوت (Voice ID) غير موجود في حسابك على ElevenLabs.' },
          { status: 404 }
        );
      }
      if (upstream.status === 429 || upstream.status === 402) {
        return NextResponse.json(
          { error: detail || 'وصلت إلى حد الحصة أو الطلبات في ElevenLabs. انتظر قليلاً وحاول مجدداً.' },
          { status: 429 }
        );
      }

      return NextResponse.json(
        { error: detail || `خطأ من ElevenLabs (${upstream.status}).` },
        { status: upstream.status >= 400 && upstream.status < 600 ? upstream.status : 502 }
      );
    }

    const audioBuffer = Buffer.from(await upstream.arrayBuffer());
    return new NextResponse(audioBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Content-Length': String(audioBuffer.byteLength),
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return NextResponse.json(
      { error: 'تعذر الاتصال بخادم ElevenLabs حالياً. تحقق من الاتصال بالإنترنت.' },
      { status: 502 }
    );
  }
}
