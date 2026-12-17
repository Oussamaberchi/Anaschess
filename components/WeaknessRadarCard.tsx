'use client';

import React, { useMemo } from 'react';
import { AlertTriangle, CheckCircle2, Flame, Radar, Sparkles, Target } from 'lucide-react';
import {
  getDailyReviewQueue,
  getSkillRadarMetrics,
  getWeakestSkill,
  type ChessSkillId,
  type LearningStatsState,
} from '@/src/utils/learningStats';

interface WeaknessRadarCardProps {
  learningStats: LearningStatsState;
  onStartFocusedSession: (skillId: ChessSkillId) => void;
}

export const WeaknessRadarCard: React.FC<WeaknessRadarCardProps> = ({
  learningStats,
  onStartFocusedSession,
}) => {
  const radarItems = useMemo(() => getSkillRadarMetrics(learningStats), [learningStats]);
  const weakestSkill = useMemo(() => getWeakestSkill(learningStats), [learningStats]);

  const srsSummary = useMemo(() => {
    const allItems = Object.values(learningStats.srsQueue);
    const masteredCount = allItems.filter((i) => i.mastered).length;
    const { dueItems, quickRetryItems } = getDailyReviewQueue(learningStats);
    return {
      masteredCount,
      dueCount: dueItems.length,
      quickRetryCount: quickRetryItems.length,
      trackedCount: allItems.length,
    };
  }, [learningStats]);

  const totalPracticedAttempts = useMemo(
    () => radarItems.reduce((sum, item) => sum + item.attempts, 0),
    [radarItems]
  );

  return (
    <section
      data-testid="weakness-radar-card"
      aria-label="رادار المهارات"
      className="rounded-2xl bg-white border-2 border-emerald-200 p-4 sm:p-5 shadow-xs space-y-4"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
            <Radar className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
              رادار المهارات (تحليل الدقة)
            </h2>
            <p className="text-xs font-medium text-slate-500 mt-0.5">
              نسبة الحل الصحيح من أول محاولة لكل مهارة — أضعف مهارتين تظهران باللون الكهرماني
            </p>
          </div>
        </div>
      </div>

      {/* Compact SRS Summary Strip */}
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-2 py-2">
          <div className="text-base font-black text-amber-800 tabular-nums">
            {srsSummary.dueCount + srsSummary.quickRetryCount}
          </div>
          <div className="text-[11px] font-bold text-amber-900">للمراجعة اليوم</div>
        </div>
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-2 py-2">
          <div className="text-base font-black text-emerald-800 tabular-nums">
            {srsSummary.masteredCount}
          </div>
          <div className="text-[11px] font-bold text-emerald-900">تحديات مُتقَنة</div>
        </div>
        <div className="rounded-xl bg-slate-50 border border-slate-200 px-2 py-2">
          <div className="text-base font-black text-slate-800 tabular-nums">
            {totalPracticedAttempts}
          </div>
          <div className="text-[11px] font-bold text-slate-600">إجمالي التدريبات</div>
        </div>
      </div>

      {/* Per-Skill Accuracy Bars (All 11 Skills) */}
      <div className="space-y-2.5">
        {radarItems.map((item) => {
          const pct = item.accuracyPct ?? 0;
          const isPracticed = item.attempts > 0 && item.accuracyPct !== null;
          const isStrong = isPracticed && pct >= 80 && !item.isWeakest;

          return (
            <div
              key={item.skillId}
              data-testid={`radar-skill-${item.skillId}`}
              data-weakest={item.isWeakest ? 'true' : 'false'}
              className={`rounded-xl border px-3 py-2.5 transition-colors ${
                item.isWeakest
                  ? 'bg-amber-50/90 border-amber-300'
                  : 'bg-slate-50/70 border-slate-200/80'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  {item.isWeakest ? (
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  ) : isStrong ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  )}
                  <span className="text-sm font-extrabold text-slate-900 truncate">
                    {item.labelAr}
                  </span>
                  {item.isWeakest && (
                    <span className="text-[10px] font-black text-amber-800 bg-amber-200/80 px-1.5 py-0.5 rounded-md shrink-0">
                      تحتاج تركيزاً
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0 tabular-nums">
                  {isPracticed ? (
                    <>
                      <span className="text-[11px] font-bold text-slate-500" dir="ltr">
                        {item.firstTrySolves}/{item.attempts}
                      </span>
                      <span
                        className={`text-xs font-black min-w-[38px] text-left ${
                          item.isWeakest
                            ? 'text-amber-700'
                            : isStrong
                            ? 'text-emerald-700'
                            : 'text-slate-700'
                        }`}
                        dir="ltr"
                      >
                        {pct}%
                      </span>
                    </>
                  ) : (
                    <span className="text-[11px] font-bold text-slate-400">لم تُجرّب بعد</span>
                  )}
                </div>
              </div>

              {/* 0-100% Accuracy Progress Bar */}
              <div className="w-full h-2.5 rounded-full bg-slate-200/90 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    !isPracticed
                      ? 'bg-slate-300'
                      : item.isWeakest
                      ? 'bg-amber-500'
                      : isStrong
                      ? 'bg-[#81B64C]'
                      : 'bg-sky-500'
                  }`}
                  style={{ width: `${isPracticed ? Math.max(6, pct) : 0}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* 1-Tap Focused 6-Drill Practice Button for Weakest Skill */}
      <div className="pt-1">
        <button
          type="button"
          data-testid="launch-focused-session-btn"
          onClick={() => onStartFocusedSession(weakestSkill.skillId)}
          className="w-full min-h-[52px] px-4 py-3 rounded-2xl bg-amber-500 hover:bg-amber-600 active:translate-y-0.5 text-slate-950 font-black text-sm sm:text-base flex items-center justify-center gap-2 border-b-4 border-amber-700 shadow-sm transition-all"
        >
          <Target className="w-5 h-5 shrink-0" />
          <span>
            إنشاء جلسة مركّزة لأضعف مهارة ({weakestSkill.labelAr})
          </span>
        </button>
        <p className="text-[11px] font-bold text-slate-500 text-center mt-1.5 flex items-center justify-center gap-1">
          <Flame className="w-3.5 h-3.5 text-amber-500" />
          <span>تُطلق فوراً 6 تدريبات مختارة خصيصاً لتقوية مهارة {weakestSkill.labelAr} لدى أنس</span>
        </p>
      </div>
    </section>
  );
};
