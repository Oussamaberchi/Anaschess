'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Mic,
  Play,
  RefreshCw,
  Sparkles,
  Square,
  Volume2,
  Wand2,
} from 'lucide-react';
import { ALL_AUDIO_ENTRIES, AUDIO_MANIFEST, type AudioKey } from '@/src/data/audioManifest';
import { encodeMonoFloat32ToWav, ensureWavBytes } from '@/src/utils/wavHelper';

type AudioProvider = 'elevenlabs' | 'mic' | 'gemini';
type ClipExt = 'mp3' | 'wav' | 'webm';
type ClipSource = 'elevenlabs' | 'mic' | 'gemini';
type GeminiVoice = 'Aoede' | 'Puck' | 'Leda' | 'Zephyr' | 'Kore';
type GeminiTtsModel = 'gemini-3.8-flash-lite-tts' | 'gemini-2.5-flash-preview-tts';

const ELEVENLABS_VOICES = [
  { id: 'EXAVITQu4vr4xnSDxMaL', label: 'Sarah — دافئ وناعم للأطفال (موصى به)' },
  { id: 'pNInz6obpgDQGcFmaJgB', label: 'Adam — واضح وعميق' },
  { id: '21m00Tcm4TlvDq8ikWAM', label: 'Rachel — هادئ وطبيعي' },
  { id: 'JBFqnCBsd6RMkjVDRZzb', label: 'George — حكواتي دافئ' },
] as const;

const GEMINI_VOICES: Array<{ value: GeminiVoice; label: string }> = [
  { value: 'Aoede', label: 'Aoede — دافئ وهادئ (موصى به)' },
  { value: 'Puck', label: 'Puck — مرح وحيوي' },
  { value: 'Leda', label: 'Leda — لطيف وواضح' },
  { value: 'Zephyr', label: 'Zephyr — ناعم ومريح' },
  { value: 'Kore', label: 'Kore — مشرق ومعتدل' },
];

const PREVIEW_SAMPLE_KEYS: AudioKey[] = [
  'praise_1',
  'rook_reach',
  'knight_jump',
  'mate_in_1',
  'retry_suboptimal',
];

const ELEVENLABS_DELAY_MS = 500;
const GEMINI_DELAY_MS = 1500;

interface ClipRecord {
  status: 'idle' | 'loading' | 'ready' | 'error';
  ext?: ClipExt;
  source?: ClipSource;
  objectUrl?: string;
  error?: string;
}

interface StoredAudioFile {
  bytes: Uint8Array;
  ext: ClipExt;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function pickSupportedRecorderMime(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const mime of candidates) {
    if (typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return undefined;
}

/**
 * Converts a browser MediaRecorder Blob into a universal 24kHz mono 16-bit WAV
 * so recordings from iOS Safari / Android Chrome play reliably across all devices.
 * Falls back cleanly to raw .webm if the browser cannot decode the audio buffer.
 */
async function convertRecordedBlobToPlayable(
  blob: Blob
): Promise<{ bytes: Uint8Array; ext: ClipExt; mimeType: string }> {
  const arrayBuffer = await blob.arrayBuffer();
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      const ctx = new AudioCtx();
      try {
        // Clone buffer because decodeAudioData detaches it on some browsers
        const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
        const channelCount = decoded.numberOfChannels;
        const length = decoded.length;
        const mono = new Float32Array(length);
        if (channelCount === 1) {
          mono.set(decoded.getChannelData(0));
        } else {
          for (let ch = 0; ch < channelCount; ch++) {
            const chData = decoded.getChannelData(ch);
            for (let i = 0; i < length; i++) {
              mono[i] += chData[i] / channelCount;
            }
          }
        }
        const wavBytes = encodeMonoFloat32ToWav(mono, decoded.sampleRate, 24000);
        return { bytes: wavBytes, ext: 'wav', mimeType: 'audio/wav' };
      } finally {
        await ctx.close().catch(() => {});
      }
    }
  } catch {
    // Fallback to raw recorded bytes if AudioContext decoding fails
  }

  return {
    bytes: new Uint8Array(arrayBuffer),
    ext: 'webm',
    mimeType: blob.type || 'audio/webm',
  };
}

export const AudioPackGenerator: React.FC = () => {
  // Provider switcher — Option A (ElevenLabs) is default
  const [provider, setProvider] = useState<AudioProvider>('elevenlabs');

  // Option A: ElevenLabs state (API key kept strictly in React state, never stored or committed)
  const [elevenLabsKey, setElevenLabsKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [elevenVoicePreset, setElevenVoicePreset] = useState<string>(ELEVENLABS_VOICES[0].id);
  const [customVoiceId, setCustomVoiceId] = useState('');

  // Option C: Gemini TTS state
  const [geminiVoice, setGeminiVoice] = useState<GeminiVoice>('Aoede');
  const [geminiModel, setGeminiModel] = useState<GeminiTtsModel>('gemini-3.8-flash-lite-tts');

  // Shared generation controls
  const [previewKey, setPreviewKey] = useState<AudioKey>('praise_1');
  const [skipAlreadyGenerated, setSkipAlreadyGenerated] = useState(true);
  const [clips, setClips] = useState<Partial<Record<AudioKey, ClipRecord>>>({});
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isBatchRunning, setIsBatchRunning] = useState(false);
  const [batchIndex, setBatchIndex] = useState(0);
  const [activeKey, setActiveKey] = useState<AudioKey | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);
  const [playingKey, setPlayingKey] = useState<AudioKey | null>(null);

  // Option B: Direct Mic Recorder state
  const [recordingKey, setRecordingKey] = useState<AudioKey | null>(null);
  const [recordingSeconds, setRecordingSeconds] = useState(0);

  const cancelBatchRef = useRef(false);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlsRef = useRef<Map<AudioKey, string>>(new Map());
  const generatedFilesRef = useRef<Map<AudioKey, StoredAudioFile>>(new Map());

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);

  const resolvedElevenVoiceId = customVoiceId.trim() || elevenVoicePreset;

  const stopMicStream = useCallback(() => {
    if (recordTimerRef.current !== null) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
    setRecordingKey(null);
    setRecordingSeconds(0);
  }, []);

  // Cleanup blob URLs, audio, and mic stream on unmount
  useEffect(() => {
    const urlsMap = objectUrlsRef.current;
    return () => {
      if (activeAudioRef.current) {
        activeAudioRef.current.pause();
        activeAudioRef.current = null;
      }
      stopMicStream();
      urlsMap.forEach((url) => URL.revokeObjectURL(url));
      urlsMap.clear();
    };
  }, [stopMicStream]);

  const stopPreviewAudio = useCallback(() => {
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current.currentTime = 0;
      activeAudioRef.current = null;
    }
    setPlayingKey(null);
  }, []);

  const playClipUrl = useCallback(
    (key: AudioKey, url: string) => {
      stopPreviewAudio();
      const audio = new Audio(url);
      activeAudioRef.current = audio;
      setPlayingKey(key);
      audio.addEventListener(
        'ended',
        () => {
          if (activeAudioRef.current === audio) {
            activeAudioRef.current = null;
            setPlayingKey(null);
          }
        },
        { once: true }
      );
      audio.play().catch(() => {
        if (activeAudioRef.current === audio) {
          activeAudioRef.current = null;
          setPlayingKey(null);
        }
      });
    },
    [stopPreviewAudio]
  );

  const storeGeneratedClip = useCallback(
    (key: AudioKey, bytes: Uint8Array, ext: ClipExt, mimeType: string, source: ClipSource): string => {
      const blob = new Blob([new Uint8Array(bytes)], { type: mimeType });
      const newUrl = URL.createObjectURL(blob);

      const oldUrl = objectUrlsRef.current.get(key);
      if (oldUrl) {
        URL.revokeObjectURL(oldUrl);
      }
      objectUrlsRef.current.set(key, newUrl);
      generatedFilesRef.current.set(key, { bytes, ext });

      setClips((prev) => ({
        ...prev,
        [key]: { status: 'ready', ext, source, objectUrl: newUrl },
      }));

      return newUrl;
    },
    []
  );

  const generateWithElevenLabs = useCallback(
    async (key: AudioKey): Promise<string> => {
      const entry = AUDIO_MANIFEST[key];
      const trimmedKey = elevenLabsKey.trim();
      if (!trimmedKey) {
        throw new Error('يرجى لصق مفتاح ElevenLabs API Key المؤقت في الحقل أعلاه أولاً.');
      }

      setClips((prev) => ({
        ...prev,
        [key]: { ...prev[key], status: 'loading', error: undefined },
      }));

      const attemptRequest = () =>
        fetch('/api/tts/elevenlabs', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-elevenlabs-key': trimmedKey,
          },
          body: JSON.stringify({
            text: entry.textArVocalized,
            voiceId: resolvedElevenVoiceId,
          }),
        });

      let res = await attemptRequest();
      if (res.status === 429 && !cancelBatchRef.current) {
        await sleep(2500);
        res = await attemptRequest();
      }

      if (!res.ok) {
        let errorMsg = `خطأ من ElevenLabs (${res.status})`;
        try {
          const data = (await res.json()) as { error?: string };
          if (data?.error) errorMsg = data.error;
        } catch {
          // keep default message
        }
        setClips((prev) => ({
          ...prev,
          [key]: { ...prev[key], status: 'error', error: errorMsg },
        }));
        throw new Error(errorMsg);
      }

      const mp3Bytes = new Uint8Array(await res.arrayBuffer());
      return storeGeneratedClip(key, mp3Bytes, 'mp3', 'audio/mpeg', 'elevenlabs');
    },
    [elevenLabsKey, resolvedElevenVoiceId, storeGeneratedClip]
  );

  const generateWithGemini = useCallback(
    async (key: AudioKey): Promise<string> => {
      const entry = AUDIO_MANIFEST[key];

      setClips((prev) => ({
        ...prev,
        [key]: { ...prev[key], status: 'loading', error: undefined },
      }));

      const attemptRequest = () =>
        fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: entry.textArVocalized,
            voice: geminiVoice,
            style: entry.toneHint,
            model: geminiModel,
          }),
        });

      let res = await attemptRequest();
      if (res.status === 429 && !cancelBatchRef.current) {
        await sleep(3500);
        res = await attemptRequest();
      }

      if (!res.ok) {
        let errorMsg = `خطأ في Gemini TTS (${res.status})`;
        try {
          const data = (await res.json()) as { error?: string };
          if (data?.error) errorMsg = data.error;
        } catch {
          // keep default message
        }
        setClips((prev) => ({
          ...prev,
          [key]: { ...prev[key], status: 'error', error: errorMsg },
        }));
        throw new Error(errorMsg);
      }

      const rawBuffer = await res.arrayBuffer();
      const wavBytes = ensureWavBytes(new Uint8Array(rawBuffer), 24000, 1, 16);
      return storeGeneratedClip(key, wavBytes, 'wav', 'audio/wav', 'gemini');
    },
    [geminiModel, geminiVoice, storeGeneratedClip]
  );

  const generateSingleClip = useCallback(
    async (key: AudioKey, activeProvider: AudioProvider): Promise<string> => {
      if (activeProvider === 'elevenlabs') {
        return generateWithElevenLabs(key);
      }
      return generateWithGemini(key);
    },
    [generateWithElevenLabs, generateWithGemini]
  );

  const downloadZipPack = useCallback(async () => {
    const entries = Array.from(generatedFilesRef.current.entries());
    if (entries.length === 0) return;

    const zip = new JSZip();
    for (const [key, file] of entries) {
      zip.file(`${key}.${file.ext}`, file.bytes);
    }

    const zipBlob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(zipBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'audio-pack.zip';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }, []);

  const handlePreviewOne = async () => {
    if (isPreviewing || isBatchRunning || provider === 'mic') return;
    setBannerError(null);
    setBannerSuccess(null);
    setIsPreviewing(true);
    setActiveKey(previewKey);

    try {
      const objectUrl = await generateSingleClip(previewKey, provider);
      playClipUrl(previewKey, objectUrl);
    } catch (err: unknown) {
      setBannerError(err instanceof Error ? err.message : 'تعذر تجربة الصوت حالياً.');
    } finally {
      setIsPreviewing(false);
      setActiveKey(null);
    }
  };

  const handleRegenerateClip = async (key: AudioKey) => {
    if (isBatchRunning || recordingKey) return;
    const targetProvider: AudioProvider = provider === 'mic' ? 'elevenlabs' : provider;
    setBannerError(null);
    setActiveKey(key);
    try {
      const objectUrl = await generateSingleClip(key, targetProvider);
      playClipUrl(key, objectUrl);
    } catch (err: unknown) {
      setBannerError(err instanceof Error ? err.message : `تعذر توليد ${key}`);
    } finally {
      setActiveKey(null);
    }
  };

  const handleGenerateAllAndZip = async () => {
    if (isBatchRunning || isPreviewing || provider === 'mic') return;
    if (provider === 'elevenlabs' && !elevenLabsKey.trim()) {
      setBannerError('يرجى لصق مفتاح ElevenLabs API Key المؤقت أولاً قبل التوليد الجماعي.');
      return;
    }

    cancelBatchRef.current = false;
    setIsBatchRunning(true);
    setBatchIndex(0);
    setBannerError(null);
    setBannerSuccess(null);

    const delayMs = provider === 'elevenlabs' ? ELEVENLABS_DELAY_MS : GEMINI_DELAY_MS;
    let newlyGenerated = 0;
    let skipped = 0;
    let failCount = 0;

    for (let i = 0; i < ALL_AUDIO_ENTRIES.length; i++) {
      if (cancelBatchRef.current) break;

      const entry = ALL_AUDIO_ENTRIES[i];
      setBatchIndex(i + 1);

      if (skipAlreadyGenerated && generatedFilesRef.current.has(entry.key)) {
        skipped += 1;
        continue;
      }

      setActiveKey(entry.key);
      try {
        await generateSingleClip(entry.key, provider);
        newlyGenerated += 1;
      } catch (err: unknown) {
        failCount += 1;
        setBannerError(
          err instanceof Error
            ? `تعذر توليد ${entry.key}: ${err.message}`
            : `تعذر توليد ${entry.key}`
        );
      }

      if (i < ALL_AUDIO_ENTRIES.length - 1 && !cancelBatchRef.current) {
        await sleep(delayMs);
      }
    }

    setIsBatchRunning(false);
    setActiveKey(null);

    const totalReady = generatedFilesRef.current.size;
    if (!cancelBatchRef.current && totalReady > 0) {
      await downloadZipPack();
      const skipNote = skipped > 0 ? ` (تخطّى ${skipped} جاهزة مسبقاً)` : '';
      setBannerSuccess(
        failCount === 0
          ? `تم تجهيز وتحميل ${totalReady} / ${ALL_AUDIO_ENTRIES.length} مقطعاً في audio-pack.zip بنجاح!${skipNote}`
          : `تم تحميل audio-pack.zip بـ ${totalReady} مقطعاً جاهزاً (ولّد ${newlyGenerated}، فشل ${failCount}).`
      );
    } else if (cancelBatchRef.current) {
      setBannerSuccess(
        `تم إيقاف التوليد عند ${totalReady} / ${ALL_AUDIO_ENTRIES.length}. يمكنك تحميل المقاطع الجاهزة الآن.`
      );
    }
  };

  const handleStopBatch = () => {
    cancelBatchRef.current = true;
  };

  // ==================== DIRECT MIC RECORDER (OPTION B) ====================
  const handleToggleMicRecord = async (key: AudioKey) => {
    if (isBatchRunning) return;
    setBannerError(null);
    setBannerSuccess(null);

    // If currently recording this key -> stop and save!
    if (recordingKey === key && mediaRecorderRef.current) {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        stopMicStream();
      }
      return;
    }

    // If another key is recording, stop it first
    if (recordingKey && mediaRecorderRef.current) {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        stopMicStream();
      }
      await sleep(150);
    }

    stopPreviewAudio();

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function' ||
      typeof MediaRecorder === 'undefined'
    ) {
      setBannerError('المتصفح الحالي لا يدعم التسجيل المباشر من الميكروفون.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = pickSupportedRecorderMime();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      mediaStreamRef.current = stream;
      mediaRecorderRef.current = recorder;
      recordedChunksRef.current = [];

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          recordedChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const chunks = recordedChunksRef.current.slice();
        recordedChunksRef.current = [];
        stopMicStream();

        if (chunks.length === 0) {
          setBannerError('لم يتم التقاط صوت. حاول التحدث بوضوح قرب الميكروفون.');
          return;
        }

        const rawBlob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        setClips((prev) => ({
          ...prev,
          [key]: { ...prev[key], status: 'loading', error: undefined },
        }));

        try {
          const { bytes, ext, mimeType: playableMime } =
            await convertRecordedBlobToPlayable(rawBlob);
          const url = storeGeneratedClip(key, bytes, ext, playableMime, 'mic');
          playClipUrl(key, url);
        } catch {
          setClips((prev) => ({
            ...prev,
            [key]: { ...prev[key], status: 'error', error: 'تعذر حفظ التسجيل.' },
          }));
          setBannerError('تعذر معالجة التسجيل الصوتي، جرّب تسجيل المقطع مجدداً.');
        }
      };

      recorder.onerror = () => {
        stopMicStream();
        setBannerError('حدث خطأ أثناء التسجيل من الميكروفون.');
      };

      setRecordingKey(key);
      setRecordingSeconds(0);
      recorder.start();

      recordTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((sec) => sec + 1);
      }, 1000);
    } catch {
      stopMicStream();
      setBannerError(
        'تم رفض إذن الميكروفون أو لا يوجد ميكروفون متاح. اسمح بالوصول للميكروفون من إعدادات المتصفح وجرّب مجدداً.'
      );
    }
  };

  const readyCount = ALL_AUDIO_ENTRIES.reduce(
    (acc, entry) => (clips[entry.key]?.status === 'ready' ? acc + 1 : acc),
    0
  );
  const progressCount = isBatchRunning ? batchIndex : readyCount;
  const progressPercent = Math.round((progressCount / ALL_AUDIO_ENTRIES.length) * 100);

  return (
    <section
      data-testid="audio-pack-generator"
      className="rounded-2xl bg-white border-2 border-indigo-200 p-4 sm:p-5 space-y-4"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
            <Volume2 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-extrabold text-slate-900">
                توليد حزمة الصوت العربية
              </h2>
              <span className="text-[11px] font-extrabold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-lg">
                أداة مؤقتة للأب
              </span>
            </div>
            <p className="text-xs sm:text-sm font-medium text-slate-600 mt-0.5 leading-relaxed">
              ولّد أو سجّل جميع المقاطع العربية ({ALL_AUDIO_ENTRIES.length} مقطعاً) وحمّلها في ملف{' '}
              <code dir="ltr" className="font-mono text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded">
                audio-pack.zip
              </code>{' '}
              واحد جاهز للرفع إلى{' '}
              <code dir="ltr" className="font-mono text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded">
                public/audio/
              </code>
              .
            </p>
          </div>
        </div>

        <div className="text-xs font-extrabold text-indigo-700 bg-indigo-50 border border-indigo-200 px-3 py-1.5 rounded-xl tabular-nums self-start shrink-0">
          {readyCount} / {ALL_AUDIO_ENTRIES.length} جاهز
        </div>
      </div>

      {/* Provider Switcher Tabs */}
      <div
        role="tablist"
        aria-label="مصدر توليد الصوت"
        className="grid grid-cols-1 sm:grid-cols-3 gap-2 bg-slate-100 p-1.5 rounded-2xl border border-slate-200"
      >
        <button
          type="button"
          role="tab"
          aria-selected={provider === 'elevenlabs'}
          data-testid="provider-tab-elevenlabs"
          disabled={isBatchRunning}
          onClick={() => {
            setProvider('elevenlabs');
            setBannerError(null);
          }}
          className={`min-h-[46px] px-3 py-2 rounded-xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all ${
            provider === 'elevenlabs'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'bg-transparent text-slate-700 hover:bg-white/70'
          }`}
        >
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>ElevenLabs (الموصى به)</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={provider === 'mic'}
          data-testid="provider-tab-mic"
          disabled={isBatchRunning}
          onClick={() => {
            setProvider('mic');
            setBannerError(null);
          }}
          className={`min-h-[46px] px-3 py-2 rounded-xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all ${
            provider === 'mic'
              ? 'bg-rose-600 text-white shadow-sm'
              : 'bg-transparent text-slate-700 hover:bg-white/70'
          }`}
        >
          <Mic className="w-4 h-4 shrink-0" />
          <span>تسجيل بصوت الأب (مباشر)</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={provider === 'gemini'}
          data-testid="provider-tab-gemini"
          disabled={isBatchRunning}
          onClick={() => {
            setProvider('gemini');
            setBannerError(null);
          }}
          className={`min-h-[46px] px-3 py-2 rounded-xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all ${
            provider === 'gemini'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'bg-transparent text-slate-700 hover:bg-white/70'
          }`}
        >
          <Wand2 className="w-4 h-4 shrink-0" />
          <span>Gemini TTS</span>
        </button>
      </div>

      {/* ==================== OPTION A: ELEVENLABS CONTROLS ==================== */}
      {provider === 'elevenlabs' && (
        <div className="space-y-3 bg-indigo-50/50 rounded-2xl border border-indigo-200 p-3.5 sm:p-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Temporary ElevenLabs API Key Input (Component State Only) */}
            <div className="space-y-1 md:col-span-2">
              <label
                htmlFor="elevenlabs-key-input"
                className="flex items-center justify-between text-xs font-extrabold text-slate-800"
              >
                <span className="flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-indigo-600" />
                  <span>مفتاح ElevenLabs API Key (مؤقت في الذاكرة فقط)</span>
                </span>
                <span className="text-[11px] font-bold text-slate-500">
                  لا يُحفظ في المتصفح ولا يُخزّن في الكود
                </span>
              </label>
              <div className="relative flex items-center">
                <input
                  id="elevenlabs-key-input"
                  data-testid="elevenlabs-key-input"
                  type={showKey ? 'text' : 'password'}
                  dir="ltr"
                  autoComplete="off"
                  spellCheck={false}
                  disabled={isBatchRunning}
                  value={elevenLabsKey}
                  onChange={(e) => setElevenLabsKey(e.target.value)}
                  placeholder="sk_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                  className="w-full min-h-[44px] pl-11 pr-3 rounded-xl bg-white border border-slate-300 text-sm font-mono font-bold text-slate-900 focus:border-indigo-600 focus:outline-none disabled:opacity-60"
                />
                <button
                  type="button"
                  aria-label={showKey ? 'إخفاء المفتاح' : 'إظهار المفتاح'}
                  onClick={() => setShowKey((s) => !s)}
                  className="absolute left-2 p-2 text-slate-500 hover:text-slate-800"
                >
                  {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Preset Voice Selector */}
            <div className="space-y-1">
              <label
                htmlFor="elevenlabs-voice-select"
                className="block text-xs font-extrabold text-slate-800"
              >
                اختر الصوت (eleven_multilingual_v2 — MP3)
              </label>
              <select
                id="elevenlabs-voice-select"
                data-testid="elevenlabs-voice-select"
                value={elevenVoicePreset}
                disabled={isBatchRunning}
                onChange={(e) => setElevenVoicePreset(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-white border border-slate-300 text-sm font-bold text-slate-900 focus:border-indigo-600 focus:outline-none disabled:opacity-60"
              >
                {ELEVENLABS_VOICES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Custom Voice ID Override */}
            <div className="space-y-1">
              <label
                htmlFor="elevenlabs-custom-voice-input"
                className="block text-xs font-extrabold text-slate-800"
              >
                أو معرّف صوت مخصص (Custom Voice ID — اختياري)
              </label>
              <input
                id="elevenlabs-custom-voice-input"
                data-testid="elevenlabs-custom-voice-input"
                type="text"
                dir="ltr"
                disabled={isBatchRunning}
                value={customVoiceId}
                onChange={(e) => setCustomVoiceId(e.target.value)}
                placeholder="مثال: EXAVITQu4vr4xnSDxMaL"
                className="w-full min-h-[44px] px-3 rounded-xl bg-white border border-slate-300 text-sm font-mono font-bold text-slate-900 focus:border-indigo-600 focus:outline-none disabled:opacity-60"
              />
            </div>

            {/* Preview Sample Picker */}
            <div className="space-y-1 md:col-span-2">
              <label htmlFor="tts-preview-select" className="block text-xs font-extrabold text-slate-800">
                مقطع التجربة السريعة
              </label>
              <select
                id="tts-preview-select"
                value={previewKey}
                disabled={isBatchRunning}
                onChange={(e) => setPreviewKey(e.target.value as AudioKey)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-white border border-slate-300 text-sm font-bold text-slate-900 focus:border-indigo-600 focus:outline-none disabled:opacity-60"
              >
                {PREVIEW_SAMPLE_KEYS.map((key) => (
                  <option key={key} value={key}>
                    {key} — {AUDIO_MANIFEST[key].textArVocalized}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-extrabold text-slate-700 cursor-pointer select-none pt-1">
            <input
              type="checkbox"
              data-testid="skip-existing-checkbox"
              checked={skipAlreadyGenerated}
              disabled={isBatchRunning}
              onChange={(e) => setSkipAlreadyGenerated(e.target.checked)}
              className="w-4 h-4 rounded accent-indigo-600"
            />
            <span>تخطي المقاطع الجاهزة أو المسجّلة مسبقاً (Skip Already Generated)</span>
          </label>
        </div>
      )}

      {/* ==================== OPTION B: DIRECT MIC RECORDER INFO ==================== */}
      {provider === 'mic' && (
        <div
          data-testid="mic-mode-banner"
          className="rounded-2xl bg-rose-50/70 border border-rose-200 p-4 space-y-2"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 text-rose-900 font-extrabold text-sm">
              <Mic className="w-4 h-4 text-rose-600" />
              <span>سجّل بصوتك الحقيقي مباشرة من ميكروفون الجوال (بدون أي API)</span>
            </div>
            {recordingKey && (
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-white bg-rose-600 px-3 py-1 rounded-full animate-pulse tabular-nums">
                <span>جاري التسجيل: {recordingKey}</span>
                <span>{formatTimer(recordingSeconds)}</span>
              </span>
            )}
          </div>
          <p className="text-xs font-medium text-rose-900/85 leading-relaxed">
            اضغط زر الميكروفون <strong>سجّل</strong> بجانب أي عبارة في القائمة بالأسفل، اقرأها بصوت دافئ لطفلك ثم اضغط <strong>إيقاف</strong>. يُحوَّل التسجيل تلقائياً إلى ملف WAV نقي ويُضاف مباشرة إلى حزمة{' '}
            <code dir="ltr" className="font-mono bg-white px-1 rounded">audio-pack.zip</code>{' '}
            (ويمكنك دمجه مع مقاطع ElevenLabs أو Gemini).
          </p>
        </div>
      )}

      {/* ==================== OPTION C: GEMINI TTS CONTROLS ==================== */}
      {provider === 'gemini' && (
        <div className="space-y-3 bg-emerald-50/50 rounded-2xl border border-emerald-200 p-3.5 sm:p-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label htmlFor="tts-voice-select" className="block text-xs font-extrabold text-slate-800">
                اختر الصوت العربي (Gemini Voice)
              </label>
              <select
                id="tts-voice-select"
                data-testid="tts-voice-select"
                value={geminiVoice}
                disabled={isBatchRunning}
                onChange={(e) => setGeminiVoice(e.target.value as GeminiVoice)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-white border border-slate-300 text-sm font-bold text-slate-900 focus:border-emerald-600 focus:outline-none disabled:opacity-60"
              >
                {GEMINI_VOICES.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="tts-model-select" className="block text-xs font-extrabold text-slate-800">
                نموذج التوليد الصوتي
              </label>
              <select
                id="tts-model-select"
                data-testid="tts-model-select"
                value={geminiModel}
                disabled={isBatchRunning}
                onChange={(e) => setGeminiModel(e.target.value as GeminiTtsModel)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-white border border-slate-300 text-sm font-bold text-slate-900 focus:border-emerald-600 focus:outline-none disabled:opacity-60"
              >
                <option value="gemini-3.8-flash-lite-tts">gemini-3.8-flash-lite-tts (الأحدث)</option>
                <option value="gemini-2.5-flash-preview-tts">gemini-2.5-flash-preview-tts</option>
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="tts-preview-select-gemini" className="block text-xs font-extrabold text-slate-800">
                مقطع التجربة السريعة
              </label>
              <select
                id="tts-preview-select-gemini"
                value={previewKey}
                disabled={isBatchRunning}
                onChange={(e) => setPreviewKey(e.target.value as AudioKey)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-white border border-slate-300 text-sm font-bold text-slate-900 focus:border-emerald-600 focus:outline-none disabled:opacity-60"
              >
                {PREVIEW_SAMPLE_KEYS.map((key) => (
                  <option key={key} value={key}>
                    {key} — {AUDIO_MANIFEST[key].textArVocalized}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-extrabold text-slate-700 cursor-pointer select-none pt-1">
            <input
              type="checkbox"
              data-testid="skip-existing-checkbox"
              checked={skipAlreadyGenerated}
              disabled={isBatchRunning}
              onChange={(e) => setSkipAlreadyGenerated(e.target.checked)}
              className="w-4 h-4 rounded accent-emerald-600"
            />
            <span>تخطي المقاطع الجاهزة بالفعل (Skip Already Generated — مفيد عند الحد اليومي المجاني)</span>
          </label>
        </div>
      )}

      {/* Action Buttons Row */}
      <div className="flex flex-wrap items-center gap-2.5">
        {provider !== 'mic' && (
          <>
            <button
              type="button"
              data-testid="tts-preview-btn"
              disabled={isPreviewing || isBatchRunning || Boolean(recordingKey)}
              onClick={handlePreviewOne}
              className="min-h-[46px] px-4 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white font-extrabold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              {isPreviewing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Play className="w-4 h-4" />
              )}
              <span>تجربة صوت واحد</span>
            </button>

            {!isBatchRunning ? (
              <button
                type="button"
                data-testid="tts-generate-all-btn"
                disabled={isPreviewing || Boolean(recordingKey)}
                onClick={handleGenerateAllAndZip}
                className="min-h-[46px] px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-extrabold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Wand2 className="w-4 h-4" />
                <span>توليد الكل وتحميل ZIP</span>
              </button>
            ) : (
              <button
                type="button"
                data-testid="tts-stop-btn"
                onClick={handleStopBatch}
                className="min-h-[46px] px-5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Square className="w-4 h-4" />
                <span>إيقاف التوليد</span>
              </button>
            )}
          </>
        )}

        {readyCount > 0 && !isBatchRunning && (
          <button
            type="button"
            data-testid="tts-download-zip-btn"
            onClick={downloadZipPack}
            className="min-h-[46px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>تحميل audio-pack.zip ({readyCount})</span>
          </button>
        )}
      </div>

      {/* Live Progress Bar */}
      {(isBatchRunning || readyCount > 0) && (
        <div
          data-testid="tts-progress-bar"
          className="space-y-1.5 bg-indigo-50/60 border border-indigo-100 rounded-xl p-3"
        >
          <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-indigo-950 tabular-nums">
            <span className="truncate">
              {isBatchRunning && activeKey
                ? `جاري توليد: ${activeKey} (${provider === 'elevenlabs' ? 'ElevenLabs MP3' : 'Gemini WAV'})...`
                : 'تقدّم حزمة الصوت'}
            </span>
            <span className="shrink-0">
              {progressCount} / {ALL_AUDIO_ENTRIES.length} ({progressPercent}%)
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-indigo-100 overflow-hidden">
            <div
              className="h-full bg-indigo-600 transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      )}

      {/* Status Banners */}
      {bannerError && (
        <div className="flex items-start gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-bold text-rose-800">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
          <span>{bannerError}</span>
        </div>
      )}
      {bannerSuccess && (
        <div className="flex items-start gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-bold text-emerald-900">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
          <span>{bannerSuccess}</span>
        </div>
      )}

      {/* Manifest Clips List with Per-Clip Mic Recorder, Play & Regenerate */}
      <div className="border border-slate-200 rounded-xl overflow-hidden">
        <div className="bg-slate-100 px-3.5 py-2 flex items-center justify-between text-xs font-extrabold text-slate-700 border-b border-slate-200">
          <span>قائمة المقاطع المشكّلة ({ALL_AUDIO_ENTRIES.length} ملفاً)</span>
          <span>تسجيل / معاينة / توليد</span>
        </div>
        <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
          {ALL_AUDIO_ENTRIES.map((entry) => {
            const clip = clips[entry.key];
            const isLoading = clip?.status === 'loading' || activeKey === entry.key;
            const isReady = clip?.status === 'ready' && Boolean(clip.objectUrl);
            const isErr = clip?.status === 'error';
            const isPlaying = playingKey === entry.key;
            const isRecordingThis = recordingKey === entry.key;
            const displayExt =
              clip?.ext ?? (provider === 'elevenlabs' ? 'mp3' : 'wav');

            return (
              <div
                key={entry.key}
                className={`px-3 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-colors ${
                  isRecordingThis ? 'bg-rose-50/90' : 'hover:bg-slate-50/80'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <code
                      dir="ltr"
                      className="text-[11px] font-mono font-bold text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded"
                    >
                      {entry.key}.{displayExt}
                    </code>
                    <span
                      className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded ${
                        entry.category === 'instruction'
                          ? 'bg-sky-50 text-sky-700'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {entry.category === 'instruction' ? 'تعليمات' : 'تشجيع'}
                    </span>
                    {isReady && clip?.source && (
                      <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                        ✓{' '}
                        {clip.source === 'mic'
                          ? 'صوت الأب'
                          : clip.source === 'elevenlabs'
                          ? 'ElevenLabs'
                          : 'Gemini'}
                      </span>
                    )}
                    {isErr && (
                      <span className="text-[10px] font-extrabold text-rose-600">فشل</span>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm font-bold text-slate-900 mt-1 leading-relaxed">
                    {entry.textArVocalized}
                  </p>
                </div>

                {/* Tactile Row Controls: Mic Record/Stop + Play + Regenerate */}
                <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                  {/* Direct Mic Record / Stop Button (Available on EVERY item) */}
                  <button
                    type="button"
                    data-testid={`mic-record-${entry.key}`}
                    aria-label={isRecordingThis ? `إيقاف تسجيل ${entry.key}` : `تسجيل ${entry.key} بالميكروفون`}
                    disabled={isBatchRunning || isLoading || (Boolean(recordingKey) && !isRecordingThis)}
                    onClick={() => handleToggleMicRecord(entry.key)}
                    className={`min-h-[38px] px-2.5 rounded-xl font-extrabold text-xs flex items-center justify-center gap-1 transition-colors disabled:opacity-45 ${
                      isRecordingThis
                        ? 'bg-rose-600 text-white animate-pulse'
                        : provider === 'mic'
                        ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                        : 'bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-700 border border-slate-200'
                    }`}
                  >
                    {isRecordingThis ? (
                      <>
                        <Square className="w-3.5 h-3.5" />
                        <span className="tabular-nums">{formatTimer(recordingSeconds)}</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-3.5 h-3.5" />
                        <span>سجّل</span>
                      </>
                    )}
                  </button>

                  {/* Inline Playback */}
                  {isReady && clip?.objectUrl && (
                    <button
                      type="button"
                      aria-label={`تشغيل ${entry.key}`}
                      onClick={() =>
                        isPlaying ? stopPreviewAudio() : playClipUrl(entry.key, clip.objectUrl!)
                      }
                      className={`min-h-[38px] min-w-[38px] px-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-1 transition-colors ${
                        isPlaying
                          ? 'bg-emerald-600 text-white'
                          : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200'
                      }`}
                    >
                      {isPlaying ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    </button>
                  )}

                  {/* Single-Clip AI Regenerate */}
                  {provider !== 'mic' && (
                    <button
                      type="button"
                      aria-label={`توليد ${entry.key}`}
                      disabled={isBatchRunning || isLoading || Boolean(recordingKey)}
                      onClick={() => handleRegenerateClip(entry.key)}
                      className="min-h-[38px] min-w-[38px] px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-45 text-slate-700 font-bold text-xs flex items-center justify-center transition-colors"
                    >
                      {isLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />
                      ) : (
                        <RefreshCw className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
