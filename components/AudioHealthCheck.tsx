'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileJson,
  Loader2,
  Play,
  RefreshCw,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  ALL_AUDIO_ENTRIES,
  exportAudioManifestJsonPayload,
  type AudioCategory,
  type AudioKey,
} from '@/src/data/audioManifest';
import { getAudioUrl, voicePlayer } from '@/src/utils/voicePlayer';

type ClipStatus = 'ok' | 'missing';
type FilterMode = 'all' | 'ok' | 'missing';

const CATEGORY_LABEL_AR: Record<AudioCategory, string> = {
  instruction: 'تعليمات',
  feedback: 'تشجيع',
  demo: 'شرح درس',
  minigame: 'ميني قيم',
  victory: 'نصر رتبة',
  boss: 'زعيم',
  story: 'حكايات القطع',
};

function triggerJsonDownload(filename: string, payload: unknown): void {
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const AudioHealthCheck: React.FC = () => {
  const [statuses, setStatuses] = useState<Partial<Record<AudioKey, ClipStatus>>>({});
  const [isChecking, setIsChecking] = useState(false);
  const [checkedCount, setCheckedCount] = useState(0);
  const [hasScanned, setHasScanned] = useState(false);
  const [filter, setFilter] = useState<FilterMode>('all');
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const runIdRef = useRef(0);

  const totalCount = ALL_AUDIO_ENTRIES.length;

  const { okCount, missingCount, missingEntries } = useMemo(() => {
    let ok = 0;
    const missing: typeof ALL_AUDIO_ENTRIES = [];
    for (const entry of ALL_AUDIO_ENTRIES) {
      const s = statuses[entry.key];
      if (s === 'ok') ok += 1;
      else if (s === 'missing') missing.push(entry);
    }
    return { okCount: ok, missingCount: missing.length, missingEntries: missing };
  }, [statuses]);

  const filteredEntries = useMemo(() => {
    if (filter === 'all') return ALL_AUDIO_ENTRIES;
    return ALL_AUDIO_ENTRIES.filter((entry) => statuses[entry.key] === filter);
  }, [filter, statuses]);

  const handleExportAllJson = () => {
    const payload = exportAudioManifestJsonPayload(ALL_AUDIO_ENTRIES);
    triggerJsonDownload('anas-chess-audio-manifest.json', payload);
    setExportNotice(`تم تصدير ${payload.length} نصّاً مشكّلاً بصيغة JSON بنجاح!`);
  };

  const handleExportMissingJson = () => {
    if (missingEntries.length === 0) return;
    const payload = exportAudioManifestJsonPayload(missingEntries);
    triggerJsonDownload('anas-chess-missing-audio.json', payload);
    setExportNotice(`تم تصدير ${payload.length} نصّاً مفقوداً فقط لتوليدها سريعاً!`);
  };

  const handleRunHealthCheck = async () => {
    const currentRun = ++runIdRef.current;
    setIsChecking(true);
    setHasScanned(true);
    setCheckedCount(0);
    setStatuses({});

    const nextStatuses: Partial<Record<AudioKey, ClipStatus>> = {};
    const batchSize = 10;

    for (let i = 0; i < ALL_AUDIO_ENTRIES.length; i += batchSize) {
      if (runIdRef.current !== currentRun) return;
      const batch = ALL_AUDIO_ENTRIES.slice(i, i + batchSize);

      const results = await Promise.all(
        batch.map(async (entry) => {
          try {
            const res = await fetch(getAudioUrl(entry.key), {
              method: 'HEAD',
              cache: 'no-store',
            });
            return { key: entry.key, status: res.ok ? ('ok' as const) : ('missing' as const) };
          } catch {
            return { key: entry.key, status: 'missing' as const };
          }
        })
      );

      if (runIdRef.current !== currentRun) return;

      for (const r of results) {
        nextStatuses[r.key] = r.status;
      }

      setStatuses({ ...nextStatuses });
      setCheckedCount(Math.min(ALL_AUDIO_ENTRIES.length, i + batch.length));
    }

    if (runIdRef.current === currentRun) {
      setIsChecking(false);
    }
  };

  const progressPct = Math.round((checkedCount / totalCount) * 100);

  return (
    <section
      data-testid="audio-health-check"
      className="rounded-2xl bg-white border-2 border-emerald-200 p-4 sm:p-5 shadow-xs space-y-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-100 text-[#4E8A3B] flex items-center justify-center shrink-0">
            <Volume2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
              فحص ملفات الصوت وتصدير النصوص
            </h2>
            <p className="text-xs font-medium text-slate-600 mt-0.5 leading-relaxed">
              التحقق المباشر من توفر جميع المقاطع الصوتية ({totalCount} ملف{' '}
              <span dir="ltr" className="font-mono font-bold text-slate-800">
                .mp3
              </span>
              ) داخل{' '}
              <span dir="ltr" className="font-mono font-bold text-slate-800">
                public/audio/
              </span>{' '}
              وتصدير النصوص المشكّلة لإعادة التوليد بسهولة.
            </p>
          </div>
        </div>

        {hasScanned && (
          <div
            dir="ltr"
            data-testid="audio-health-summary"
            className={`px-2.5 py-1 rounded-xl border font-extrabold font-mono text-xs sm:text-sm tabular-nums shrink-0 ${
              missingCount === 0 && okCount === totalCount
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {okCount} / {totalCount}
          </div>
        )}
      </div>

      {/* Primary Actions: Health Check + Export Vocalized JSON */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          data-testid="audio-health-check-btn"
          disabled={isChecking}
          onClick={() => void handleRunHealthCheck()}
          className="w-full min-h-[46px] px-4 rounded-xl bg-[#4E8A3B] hover:bg-[#3f7230] disabled:opacity-60 text-white font-extrabold text-sm flex items-center justify-center gap-2 transition-colors"
        >
          {isChecking ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>
                جارٍ الفحص ({checkedCount} / {totalCount})...
              </span>
            </>
          ) : (
            <>
              <RefreshCw className="w-4 h-4" />
              <span>
                {hasScanned
                  ? `إعادة فحص الصوت (${totalCount})`
                  : `فحص ملفات الصوت (${totalCount})`}
              </span>
            </>
          )}
        </button>

        <button
          type="button"
          data-testid="export-audio-manifest-json-btn"
          onClick={handleExportAllJson}
          className="w-full min-h-[46px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-sm flex items-center justify-center gap-2 transition-colors"
        >
          <FileJson className="w-4 h-4 text-amber-300" />
          <span>تصدير النصوص المشكّلة (JSON)</span>
        </button>
      </div>

      {exportNotice && (
        <div
          role="status"
          data-testid="audio-export-notice"
          className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-bold text-emerald-900 flex items-center justify-between gap-2"
        >
          <span>{exportNotice}</span>
          <button
            type="button"
            onClick={() => setExportNotice(null)}
            className="text-emerald-700 hover:text-emerald-950 font-extrabold text-xs"
          >
            إغلاق
          </button>
        </div>
      )}

      {hasScanned && (
        <>
          <div className="space-y-2">
            <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden border border-slate-200">
              <div
                className={`h-full transition-all duration-300 ${
                  missingCount === 0 && !isChecking ? 'bg-[#4E8A3B]' : 'bg-amber-500'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
              <span className="text-emerald-800 flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>المتوفّر: {okCount}</span>
              </span>
              <span className="text-rose-700 flex items-center gap-1">
                <XCircle className="w-4 h-4 text-rose-500" />
                <span>المفقود: {missingCount}</span>
              </span>
            </div>
          </div>

          {!isChecking && missingCount > 0 && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <p className="text-xs font-bold text-rose-900 leading-relaxed">
                يوجد {missingCount} ملف{' '}
                <span dir="ltr" className="font-mono">
                  .mp3
                </span>{' '}
                غير مرفوع بعد (يعمل التطبيق بصمت وأمان مع المؤثرات حتى ترفعها).
              </p>
              <button
                type="button"
                data-testid="export-missing-audio-json-btn"
                onClick={handleExportMissingJson}
                className="min-h-[36px] px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shrink-0 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>تصدير المفقود فقط ({missingCount})</span>
              </button>
            </div>
          )}

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', label: `الكل (${totalCount})` },
                { id: 'missing', label: `المفقود (${missingCount})` },
                { id: 'ok', label: `المتوفّر (${okCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-extrabold transition-colors ${
                  filter === tab.id
                    ? tab.id === 'missing' && missingCount > 0
                      ? 'bg-rose-600 text-white'
                      : 'bg-[#4E8A3B] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div
            data-testid="audio-health-list"
            className="max-h-[340px] overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100 bg-white"
          >
            {filteredEntries.length === 0 ? (
              <div className="p-4 text-center text-xs font-bold text-slate-500">
                لا توجد ملفات في هذا التصنيف.
              </div>
            ) : (
              filteredEntries.map((entry) => {
                const status = statuses[entry.key];
                const isMissing = status === 'missing';
                return (
                  <div
                    key={entry.key}
                    className={`px-3 py-2.5 flex items-center justify-between gap-2 ${
                      isMissing ? 'bg-rose-50/70' : ''
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {status === 'ok' ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        ) : isMissing ? (
                          <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                        ) : (
                          <Loader2 className="w-3.5 h-3.5 text-slate-400 animate-spin shrink-0" />
                        )}
                        <span
                          dir="ltr"
                          className={`font-mono text-xs font-bold truncate ${
                            isMissing ? 'text-rose-900' : 'text-slate-800'
                          }`}
                        >
                          {entry.key}.mp3
                        </span>
                        <span
                          className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded ${
                            entry.category === 'story'
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {CATEGORY_LABEL_AR[entry.category]}
                        </span>
                        {isMissing && (
                          <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-rose-200/80 text-rose-900">
                            مفقود
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-medium text-slate-600 truncate mt-0.5">
                        {entry.textArVocalized}
                      </p>
                    </div>

                    {status === 'ok' && (
                      <button
                        type="button"
                        aria-label={`تشغيل ${entry.key}`}
                        onClick={() => voicePlayer.play(entry.key, true)}
                        className="min-h-[34px] min-w-[34px] rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-900 flex items-center justify-center shrink-0 transition-colors"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </>
      )}
    </section>
  );
};

