'use client';

import React, { useMemo, useState } from 'react';
import type { PieceSymbol } from 'chess.js';
import {
  BookOpen,
  Check,
  Clock,
  Copy,
  Download,
  FileCode2,
  FileText,
  Lock,
  ShieldCheck,
  Target,
  Trash2,
  Unlock,
} from 'lucide-react';
import type { PlayerProgress, PlayerSettings, TelemetryData } from '@/lib/chess-types';
import { PIECE_NAMES_AR } from '@/lib/chess-helpers';
import {
  computeParentSummary,
  generateJsTelemetryExport,
  generateMarkdownReport,
} from '@/lib/telemetry';
import { AudioPackGenerator } from '@/components/AudioPackGenerator';

interface ParentDashboardProps {
  progress: PlayerProgress;
  settings: PlayerSettings;
  telemetry: TelemetryData;
  onUpdateSettings: (partial: Partial<PlayerSettings>) => void;
  onResetAllData: () => void;
}

const MATH_CHALLENGES = [
  { a: 8, b: 7, answer: 15 },
  { a: 9, b: 6, answer: 15 },
  { a: 12, b: 5, answer: 17 },
  { a: 7, b: 6, answer: 13 },
];

export const ParentDashboard: React.FC<ParentDashboardProps> = ({
  progress,
  settings,
  telemetry,
  onUpdateSettings,
  onResetAllData,
}) => {
  const [unlocked, setUnlocked] = useState(false);
  const [challengeIdx, setChallengeIdx] = useState(0);
  const [gateInput, setGateInput] = useState('');
  const [gateError, setGateError] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const challenge = MATH_CHALLENGES[challengeIdx % MATH_CHALLENGES.length];
  const summary = useMemo(() => computeParentSummary(telemetry, progress), [telemetry, progress]);

  const handleGateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(gateInput.trim());
    if (numeric === challenge.answer) {
      setUnlocked(true);
      setGateError(false);
    } else {
      setGateError(true);
      setGateInput('');
    }
  };

  const triggerDownload = (filename: string, content: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleExportMarkdown = () => {
    const today = new Date().toISOString().slice(0, 10);
    const md = generateMarkdownReport(telemetry, progress, today);
    triggerDownload(`chess-progress-${today}.md`, md, 'text/markdown;charset=utf-8');
  };

  const handleExportJs = () => {
    const today = new Date().toISOString().slice(0, 10);
    const js = generateJsTelemetryExport(telemetry, progress, today);
    triggerDownload(`chess-telemetry-${today}.js`, js, 'application/javascript;charset=utf-8');
  };

  const handleCopyMarkdown = async () => {
    const today = new Date().toISOString().slice(0, 10);
    const md = generateMarkdownReport(telemetry, progress, today);
    try {
      await navigator.clipboard.writeText(md);
      setCopiedMsg(true);
      window.setTimeout(() => setCopiedMsg(false), 2500);
    } catch {
      // ignore clipboard errors in restricted environments
    }
  };

  // ==================== PARENT GATE ====================
  if (!unlocked) {
    return (
      <div className="min-h-[calc(100dvh-7.5rem)] pb-24 pt-10 px-4 bg-slate-50 flex items-start justify-center">
        <div className="w-full max-w-md rounded-3xl bg-white border-2 border-slate-200 p-6 shadow-sm text-center space-y-5">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <Lock className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">لوحة الأب والإحصائيات</h1>
            <p className="text-sm font-medium text-slate-600 mt-1">
              للدخول إلى الإعدادات وتقارير الأداء، يرجى حل المسألة البسيطة:
            </p>
          </div>

          <form onSubmit={handleGateSubmit} className="space-y-4">
            <div dir="ltr" className="text-3xl font-extrabold font-mono text-slate-900 tabular-nums py-2 bg-slate-100 rounded-2xl">
              {challenge.a} + {challenge.b} = ?
            </div>

            <div>
              <label htmlFor="parent-gate-input" className="sr-only">
                أدخل الإجابة
              </label>
              <input
                id="parent-gate-input"
                type="number"
                inputMode="numeric"
                dir="ltr"
                value={gateInput}
                onChange={(e) => {
                  setGateInput(e.target.value);
                  setGateError(false);
                }}
                placeholder="الإجابة"
                className="w-full min-h-[48px] text-center text-xl font-extrabold rounded-xl border-2 border-slate-300 focus:border-emerald-600 focus:outline-none tabular-nums"
              />
              {gateError && (
                <p className="text-xs font-bold text-rose-600 mt-1.5">
                  إجابة غير صحيحة، حاول مرة أخرى!
                </p>
              )}
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-base flex items-center justify-center gap-2"
              >
                <Unlock className="w-4 h-4" />
                <span>دخول</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setChallengeIdx((i) => i + 1);
                  setGateInput('');
                  setGateError(false);
                }}
                className="min-h-[48px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm"
              >
                سؤال آخر
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // ==================== DASHBOARD ====================
  return (
    <div className="min-h-[calc(100dvh-7.5rem)] pb-24 pt-4 px-3 sm:px-6 bg-slate-50">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">لوحة الأب والتحليل التربوي</h1>
              <p className="text-xs sm:text-sm font-medium text-slate-600">
                متابعة دقيقة لتطور البطل عبر مسار التعلّم، الألغاز التكتيكية، ومباريات 8×8 الحقيقية
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowResetConfirm(true)}
            className="min-h-[44px] px-4 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-bold text-sm flex items-center justify-center gap-1.5 shrink-0"
          >
            <Trash2 className="w-4 h-4" />
            <span>إعادة ضبط البيانات</span>
          </button>
        </div>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="rounded-2xl bg-white border border-slate-200 p-4">
            <div className="text-xs font-bold text-slate-500 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              <span>إجمالي وقت اللعب</span>
            </div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">
              {summary.totalPlaytimeMinutes} <span className="text-sm font-bold text-slate-500">د</span>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-4">
            <div className="text-xs font-bold text-slate-500 flex items-center gap-1">
              <Target className="w-3.5 h-3.5" />
              <span>دقة الألغاز</span>
            </div>
            <div className="text-2xl font-extrabold text-emerald-700 mt-1 tabular-nums">
              {summary.accuracyPercent}%
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-4">
            <div className="text-xs font-bold text-slate-500">متوسط التفكير</div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">
              {summary.avgDecisionSeconds} <span className="text-sm font-bold text-slate-500">ث</span>
            </div>
            <div className="text-[11px] font-medium text-slate-500 tabular-nums">
              صح: {summary.avgCorrectSeconds}ث · خطأ: {summary.avgWrongSeconds}ث
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-4">
            <div className="text-xs font-bold text-slate-500">أضعف قطعة</div>
            <div
              className={`text-lg font-extrabold mt-1 ${
                summary.weakestPiece ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {summary.weakestPieceLabelAr}
            </div>
          </div>

          <div className="col-span-2 lg:col-span-1 rounded-2xl bg-white border border-slate-200 p-4">
            <div className="text-xs font-bold text-slate-500">أكثر خطأ متكرر</div>
            <div
              className={`text-sm font-extrabold mt-1 leading-snug ${
                summary.mostFrequentMistakeKey ? 'text-rose-700' : 'text-emerald-700'
              }`}
            >
              {summary.mostFrequentMistakeLabelAr}
            </div>
          </div>
        </div>

        {/* Father's Week-1 Guide for a 5-Year-Old */}
        <section
          data-testid="parent-week1-guide"
          className="rounded-2xl bg-emerald-50/75 border-2 border-emerald-200 p-5 space-y-4"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-emerald-950">
                دليل الأب للأسبوع الأول (طفل بعمر 5 سنوات)
              </h2>
              <p className="text-xs sm:text-sm font-medium text-emerald-900 mt-0.5">
                جلسة قصيرة ممتعة من 5 إلى 10 دقائق يومياً (3 دروس فقط) أفضل بكثير من اللعب الطويل.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {[
              {
                days: 'اليوم 1 – 2',
                title: 'ملعب القطع + القلعة',
                tip: 'ابدأ بدقيقتين في «ملعب القطع الحر» ليسمع قصة القلعة، ثم أنجز أول 3 مراحل من فصل القلعة.',
              },
              {
                days: 'اليوم 3 – 4',
                title: 'الفيل والوزير',
                tip: 'اربط حركة الفيل بالخطوط المائلة ذات اللون الواحد، ثم أره كيف يجمع الوزير بين القلعة والفيل.',
              },
              {
                days: 'اليوم 5 – 6',
                title: 'الملك والبيدق',
                tip: 'علّمه أن الملك يتحرك خطوة آمنة بعيداً عن الخطر الأحمر، وأن البيدق يأكل مائلاً ولا يرجع للخلف.',
              },
              {
                days: 'اليوم 7',
                title: 'الحصان + حرب الجنود',
                tip: 'شجّعه على قفزة الحصان فوق العوائق، ثم جرّبا معاً أول مباراة «حرب الجنود والملوك» في تبويب مباراة.',
              },
            ].map((step) => (
              <div
                key={step.days}
                className="rounded-xl bg-white border border-emerald-200 p-3 space-y-1"
              >
                <span className="inline-block text-[11px] font-extrabold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-lg">
                  {step.days}
                </span>
                <div className="text-sm font-extrabold text-slate-900">{step.title}</div>
                <p className="text-xs font-medium text-slate-600 leading-relaxed">{step.tip}</p>
              </div>
            ))}
          </div>

          <p className="text-xs font-bold text-emerald-900 bg-white/80 rounded-xl px-3.5 py-2 border border-emerald-200">
            نصيحة ذهبية: اتركه يفكر بهدوء دون تسرع، واستخدم زر «تراجع خطوة» إذا أخطأت إصبعه الصغيرة، وتوقفا دائماً وهو ما زال مستمتعاً.
          </p>
        </section>

        {/* Settings Toggles & Export Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Interactive Controls */}
          <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
            <h2 className="text-base font-extrabold text-slate-900">إعدادات التدريب والرقعة</h2>

            {[
              {
                key: 'voiceCoachEnabled' as const,
                title: 'المدرب الصوتي العربي',
                desc: 'قراءة قصص القطع والتعليمات بصوت عربي لطيف للأطفال قبل القراءة',
              },
              {
                key: 'blunderGuardEnabled' as const,
                title: 'حارس التسرع',
                desc: 'تنبيه لطيف قبل وضع قطعة في مربع مهدد في المباريات',
              },
              {
                key: 'visionHelperEnabled' as const,
                title: 'مساعد الرؤية (دروع الخطر الحمراء)',
                desc: 'إظهار المربعات المهددة بدرع أحمر والنقلات المتاحة بالأخضر',
              },
              {
                key: 'showCoordinates' as const,
                title: 'إحداثيات الرقعة',
                desc: 'عرض حروف وأرقام المربعات لتعلم قراءة الرقعة مبكراً',
              },
              {
                key: 'unlockAllLevels' as const,
                title: 'فتح جميع المراحل (التعلّم والألغاز)',
                desc: 'تجاوز التدرج للسماح للأب أو الطفل بتجربة أي مرحلة مباشرة',
              },
            ].map((item) => {
              const checked = settings[item.key];
              return (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-3 py-2 border-b border-slate-100 last:border-b-0"
                >
                  <div>
                    <div className="text-sm font-extrabold text-slate-900">{item.title}</div>
                    <div className="text-xs font-medium text-slate-500">{item.desc}</div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    aria-label={item.title}
                    onClick={() => onUpdateSettings({ [item.key]: !checked })}
                    className={`min-h-[36px] min-w-[60px] px-3 rounded-xl font-extrabold text-xs transition-colors shrink-0 ${
                      checked
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {checked ? 'مفعّل' : 'مغلق'}
                  </button>
                </div>
              );
            })}
          </section>

          {/* Data Export Section */}
          <section className="rounded-2xl bg-white border border-slate-200 p-5 flex flex-col justify-between gap-4">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 mb-1">
                تصدير التقارير والبيانات
              </h2>
              <p className="text-xs sm:text-sm font-medium text-slate-600">
                حمّل ملف تحليل جاهز (.md) للصقه في أي مساعد ذكي والحصول على خطة تدريب أسبوعية مخصصة، أو احفظ البيانات الخام (.js).
              </p>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleExportMarkdown}
                className="w-full min-h-[48px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <FileText className="w-4 h-4" />
                <span>تصدير تقرير تحليل جاهز (.md)</span>
                <Download className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleCopyMarkdown}
                className="w-full min-h-[48px] px-4 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 font-extrabold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                {copiedMsg ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                <span>{copiedMsg ? 'تم نسخ التقرير بنجاح!' : 'نسخ التقرير للحافظة'}</span>
              </button>

              <button
                type="button"
                onClick={handleExportJs}
                className="w-full min-h-[48px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <FileCode2 className="w-4 h-4" />
                <span>تصدير ملف البيانات الخام (.js)</span>
              </button>
            </div>
          </section>
        </div>

        {/* Temporary In-Browser Gemini TTS Audio Pack Generator */}
        <AudioPackGenerator />

        {/* Piece Mastery Table & Error Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <section className="rounded-2xl bg-white border border-slate-200 p-5 overflow-x-auto">
            <h2 className="text-base font-extrabold text-slate-900 mb-3">إحصائيات القطع</h2>
            <table className="w-full text-right text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 font-bold">القطعة</th>
                  <th className="py-2 font-bold text-center">النقلات</th>
                  <th className="py-2 font-bold text-center">صح</th>
                  <th className="py-2 font-bold text-center">أخطاء</th>
                  <th className="py-2 font-bold text-center">مكشوفة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {(Object.keys(telemetry.pieceStats) as PieceSymbol[]).map((p) => {
                  const st = telemetry.pieceStats[p];
                  return (
                    <tr key={p}>
                      <td className="py-2 font-extrabold text-slate-900">{PIECE_NAMES_AR[p]}</td>
                      <td className="py-2 text-center font-bold text-slate-700">{st.totalMoves}</td>
                      <td className="py-2 text-center font-bold text-emerald-700">{st.correctPuzzleMoves}</td>
                      <td className="py-2 text-center font-bold text-rose-600">{st.errors}</td>
                      <td className="py-2 text-center font-bold text-amber-700">{st.hangingPieceBlunders}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>

          <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
            <h2 className="text-base font-extrabold text-slate-900">تصنيف الأخطاء والتسرع</h2>
            <div className="grid grid-cols-2 gap-2.5 text-sm">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <div className="text-xs font-bold text-slate-500">مربعات مكشوفة</div>
                <div className="text-xl font-extrabold text-amber-700 tabular-nums mt-0.5">
                  {telemetry.errorTaxonomy.hangingPieceBlunders}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <div className="text-xs font-bold text-slate-500">تجاهل صيد مجاني</div>
                <div className="text-xl font-extrabold text-sky-700 tabular-nums mt-0.5">
                  {telemetry.errorTaxonomy.missedFreeCaptures}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <div className="text-xs font-bold text-slate-500">تجاهل الكش</div>
                <div className="text-xl font-extrabold text-rose-700 tabular-nums mt-0.5">
                  {telemetry.errorTaxonomy.checkIgnoredAttempts}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <div className="text-xs font-bold text-slate-500">أخطاء التسرع (&lt;3ث)</div>
                <div className="text-xl font-extrabold text-purple-700 tabular-nums mt-0.5">
                  {telemetry.errorTaxonomy.impulsiveErrors}
                </div>
              </div>
            </div>

            {telemetry.struggledPuzzles.length > 0 && (
              <div className="pt-2">
                <h3 className="text-xs font-extrabold text-slate-600 mb-1.5">
                  ألغاز تحتاج مراجعة ({telemetry.struggledPuzzles.length}):
                </h3>
                <ul className="space-y-1 text-xs text-slate-700">
                  {telemetry.struggledPuzzles.slice(0, 4).map((s) => (
                    <li key={s.levelId} className="flex items-center justify-between bg-amber-50/60 px-2.5 py-1.5 rounded-lg">
                      <span className="font-bold">{s.title}</span>
                      <span className="tabular-nums text-slate-500">{s.attempts} محاولات</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Reset Confirmation Modal */}
      {showResetConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="تأكيد إعادة ضبط البيانات"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white border-2 border-rose-300 p-6 text-center shadow-2xl space-y-4">
            <h3 className="text-lg font-extrabold text-slate-900">هل أنت متأكد؟</h3>
            <p className="text-sm font-medium text-slate-600">
              سيؤدي هذا إلى مسح جميع النجوم والجواهر وسجل المباريات وإحصائيات التدريب نهائياً.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onResetAllData();
                  setShowResetConfirm(false);
                }}
                className="min-h-[46px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-sm"
              >
                نعم، امسح الكل
              </button>
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="min-h-[46px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-sm"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
