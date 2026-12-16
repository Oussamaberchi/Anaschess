'use client';

import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import { Award, Check, Crown, Lock, Play, Sparkles, Star } from 'lucide-react';
import type { PlayerProgress } from '@/lib/chess-types';
import { LEARN_CHAPTERS, LEARN_STAGES, getLearnStagesByPiece } from '@/lib/learn-curriculum';
import type { LearnStage } from '@/lib/learn-engine';
import { PIECE_ORDER, PIECE_STORIES } from '@/lib/piece-stories';
import { isLearnStageUnlocked } from '@/lib/telemetry';
import { ChessPieceSvg } from './ChessPieces';

interface LearnMapProps {
  progress: PlayerProgress;
  unlockAllLevels: boolean;
  dailyLessonsToday: number;
  onSelectStage: (stage: LearnStage) => void;
  onOpenPlayground: () => void;
}

const WINDING_OFFSETS = [
  'translate-x-0',
  '-translate-x-8 sm:-translate-x-14',
  '-translate-x-12 sm:-translate-x-20',
  'translate-x-0',
  'translate-x-8 sm:translate-x-14',
  'translate-x-12 sm:translate-x-20',
  'translate-x-0',
];

export const LearnMap: React.FC<LearnMapProps> = ({
  progress,
  unlockAllLevels,
  dailyLessonsToday,
  onSelectStage,
  onOpenPlayground,
}) => {
  const nextRecommendedStage = useMemo(() => {
    const next = LEARN_STAGES.find(
      (s) => !progress.learnLevels[s.id]?.completed && isLearnStageUnlocked(s, progress, unlockAllLevels)
    );
    return next ?? LEARN_STAGES[0];
  }, [progress, unlockAllLevels]);

  const completedTotal = useMemo(
    () => LEARN_STAGES.filter((s) => progress.learnLevels[s.id]?.completed).length,
    [progress.learnLevels]
  );

  const dailyCapped = Math.min(3, Math.max(0, dailyLessonsToday));

  return (
    <div
      className="min-h-[calc(100dvh-7.5rem)] pb-24 pt-4 px-3 sm:px-6"
      style={{
        backgroundColor: '#ECFDF5',
        backgroundImage:
          'radial-gradient(rgba(16, 185, 129, 0.12) 1.5px, transparent 1.5px)',
        backgroundSize: '28px 28px',
      }}
    >
      <div className="max-w-4xl mx-auto space-y-5">
        {/* Hero Callout Card */}
        <div className="rounded-3xl bg-white border-2 border-emerald-300 shadow-md p-4 sm:p-6 flex flex-col lg:flex-row items-center justify-between gap-4">
          <div className="text-center lg:text-right space-y-1">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-emerald-950 text-balance">
              رحلة إتقان القطع الست
            </h1>
            <p className="text-sm sm:text-base font-medium text-emerald-800">
              تعلّم أسرار كل قطعة عبر 7 مراحل متدرجة من الاستكشاف حتى وسام الإتقان{' '}
              <span dir="ltr" className="inline-block font-extrabold text-emerald-950 whitespace-nowrap">
                ({completedTotal} / 42)
              </span>
            </p>
          </div>

          <div className="w-full lg:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            <button
              type="button"
              data-testid="learn-continue-btn"
              onClick={() => onSelectStage(nextRecommendedStage)}
              className="min-h-[54px] px-5 py-3 rounded-2xl bg-amber-400 hover:bg-amber-500 active:translate-y-0.5 text-slate-950 font-extrabold text-base flex items-center justify-center gap-2 border-b-4 border-amber-600 transition-all whitespace-nowrap"
            >
              <Play className="w-5 h-5 fill-slate-950" />
              <span>
                {progress.learnLevels[nextRecommendedStage.id]?.completed
                  ? 'ابدأ من جديد'
                  : `تابع: ${nextRecommendedStage.titleAr}`}
              </span>
            </button>

            <button
              type="button"
              data-testid="open-playground-btn"
              onClick={onOpenPlayground}
              className="min-h-[54px] px-5 py-3 rounded-2xl bg-sky-500 hover:bg-sky-600 active:translate-y-0.5 text-white font-extrabold text-base flex items-center justify-center gap-2 border-b-4 border-sky-700 transition-all whitespace-nowrap"
            >
              <Sparkles className="w-5 h-5" />
              <span>ملعب القطع الحر</span>
            </button>
          </div>
        </div>

        {/* Daily 3-Lesson Mini-Quest + 6-Piece Medal Shelf */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {/* Daily Quest */}
          <section
            data-testid="daily-quest-card"
            aria-label="مهمة اليوم"
            className="rounded-3xl bg-white/95 border-2 border-amber-200 shadow-sm p-4 flex flex-col justify-between gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">مهمة اليوم</h2>
                <p className="text-xs font-medium text-slate-600">
                  {dailyCapped >= 3
                    ? 'أتممت مهمة اليوم! وقت رائع للراحة يا بطل'
                    : '3 دروس صغيرة يومياً تكفي لتصبح بطلاً!'}
                </p>
              </div>
              <span
                dir="ltr"
                data-testid="daily-quest-counter"
                className="px-3 py-1 rounded-xl bg-amber-100 border border-amber-300 text-amber-950 font-extrabold text-sm tabular-nums shrink-0"
              >
                {dailyCapped} / 3
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {[1, 2, 3].map((slot) => {
                const filled = slot <= dailyCapped;
                return (
                  <div
                    key={slot}
                    className={`h-12 rounded-2xl border-2 flex items-center justify-center gap-1.5 transition-all ${
                      filled
                        ? 'bg-amber-100 border-amber-400 text-amber-900 shadow-xs'
                        : 'bg-slate-50 border-slate-200 text-slate-400'
                    }`}
                  >
                    <Star
                      className={`w-6 h-6 ${
                        filled ? 'text-amber-500 fill-amber-400' : 'text-slate-300'
                      }`}
                    />
                    <span className="text-xs font-extrabold">درس {slot}</span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 6-Piece Medal Shelf */}
          <section
            data-testid="piece-medals-shelf"
            aria-label="أوسمة القطع الست"
            className="rounded-3xl bg-white/95 border-2 border-emerald-200 shadow-sm p-4 flex flex-col justify-between gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">أوسمة القطع الست</h2>
                <p className="text-xs font-medium text-slate-600">
                  أكمل اختبار كل قطعة لتفتح وسامها الذهبي
                </p>
              </div>
              <span
                dir="ltr"
                className="px-3 py-1 rounded-xl bg-emerald-100 border border-emerald-300 text-emerald-950 font-extrabold text-sm tabular-nums shrink-0"
              >
                {progress.masteryBadges.length} / 6
              </span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {PIECE_ORDER.map((piece) => {
                const earned = progress.masteryBadges.includes(piece);
                const story = PIECE_STORIES[piece];
                return (
                  <div
                    key={piece}
                    title={story.nameAr}
                    aria-label={`${story.nameAr} ${earned ? 'وسام مكتسب' : 'لم يُكتسب بعد'}`}
                    className={`relative rounded-2xl border-2 p-2 sm:p-1.5 flex flex-col items-center justify-center transition-all ${
                      earned
                        ? 'bg-amber-50 border-amber-400 shadow-xs'
                        : 'bg-slate-50 border-slate-200 opacity-55 grayscale'
                    }`}
                  >
                    <div className="w-8 h-8 sm:w-9 sm:h-9">
                      <ChessPieceSvg type={piece} color="w" />
                    </div>
                    <span className="text-xs sm:text-[10px] font-extrabold text-slate-700 mt-1 sm:mt-0.5 whitespace-nowrap">
                      {story.nameAr}
                    </span>
                    {earned && (
                      <span className="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full bg-amber-400 border border-white flex items-center justify-center shadow-xs">
                        <Award className="w-3 h-3 text-amber-950" />
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* 6 Piece Chapters */}
        <div className="space-y-8">
          {LEARN_CHAPTERS.map((chapter) => {
            const stages = getLearnStagesByPiece(chapter.piece);
            const completedInChapter = stages.filter(
              (s) => progress.learnLevels[s.id]?.completed
            ).length;
            const hasBadge = progress.masteryBadges.includes(chapter.piece);

            return (
              <section
                key={chapter.piece}
                data-testid={`learn-chapter-${chapter.piece}`}
                aria-label={`فصل ${chapter.titleAr}`}
                className="rounded-3xl bg-white/95 border-2 border-emerald-200 shadow-sm overflow-hidden"
              >
                {/* Chapter Banner Header with 2.5D Piece SVG + Completion Counter */}
                <div
                  className={`bg-gradient-to-l ${chapter.accentBg} text-white p-4 sm:p-5 flex items-center justify-between gap-3`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-14 h-14 rounded-2xl bg-white/95 border-b-4 border-black/15 p-1.5 flex items-center justify-center shrink-0 shadow-sm">
                      <ChessPieceSvg type={chapter.piece} color="w" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-extrabold text-white/90">
                          الفصل {chapter.order}
                        </span>
                        {hasBadge && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-300 text-amber-950 text-[11px] font-extrabold shadow-xs">
                            <Award className="w-3.5 h-3.5" />
                            <span>{chapter.badgeTitleAr}</span>
                          </span>
                        )}
                      </div>
                      <h2 className="text-lg sm:text-xl font-extrabold truncate">
                        {chapter.titleAr}
                      </h2>
                      <p className="text-xs sm:text-sm text-white/90 font-medium">
                        {chapter.subtitleAr}
                      </p>
                    </div>
                  </div>

                  <div className="text-center shrink-0 tabular-nums bg-black/15 rounded-2xl px-3.5 py-2">
                    <div dir="ltr" className="text-lg sm:text-xl font-extrabold leading-none">
                      {completedInChapter} / 7
                    </div>
                    <div className="text-[11px] font-bold text-white/90 mt-1">مراحل</div>
                  </div>
                </div>

                {/* Winding Adventure Stepping-Stone Path */}
                <div className="relative py-8 px-4 flex flex-col items-center gap-6 bg-gradient-to-b from-emerald-50/60 to-white">
                  <div
                    aria-hidden="true"
                    className="absolute top-12 bottom-12 w-3 rounded-full bg-amber-200/75 border-2 border-dashed border-amber-400/80"
                  />

                  {stages.map((stage, idx) => {
                    const lvl = progress.learnLevels[stage.id];
                    const unlocked = isLearnStageUnlocked(stage, progress, unlockAllLevels);
                    const completed = Boolean(lvl?.completed);
                    const stars = lvl?.stars ?? 0;
                    const isActive = nextRecommendedStage.id === stage.id;
                    const isExam = stage.stageNumber === 7;
                    const offsetClass = WINDING_OFFSETS[idx % WINDING_OFFSETS.length];

                    return (
                      <motion.div
                        key={stage.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.03 }}
                        className={`relative z-10 flex flex-col items-center ${offsetClass}`}
                      >
                        {/* Pulsing ring + hero avatar indicator on active node */}
                        <div className="relative">
                          {isActive && unlocked && (
                            <>
                              <span
                                aria-hidden="true"
                                className="absolute -inset-2 rounded-full border-4 border-amber-400/75 animate-ping"
                              />
                              <span
                                aria-hidden="true"
                                className="absolute -top-4 left-1/2 -translate-x-1/2 z-20 w-7 h-7 rounded-full bg-amber-400 border-2 border-white shadow flex items-center justify-center"
                              >
                                <Crown className="w-4 h-4 text-slate-950" />
                              </span>
                            </>
                          )}

                          <button
                            type="button"
                            data-testid={`learn-node-${stage.id}`}
                            disabled={!unlocked}
                            onClick={() => onSelectStage(stage)}
                            aria-label={`${stage.stageNumber}. ${stage.titleAr} ${
                              completed ? `مكتمل بـ ${stars} نجوم` : unlocked ? 'متاح' : 'مقفل'
                            }`}
                            className={`relative w-20 h-20 rounded-full flex flex-col items-center justify-center border-4 border-b-[6px] transition-transform focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-400 ${
                              completed
                                ? 'bg-amber-400 border-amber-600 text-amber-950 shadow-md hover:scale-105 active:translate-y-0.5'
                                : isActive && unlocked
                                ? 'bg-emerald-500 border-emerald-700 text-white shadow-lg hover:scale-105 active:translate-y-0.5'
                                : unlocked
                                ? isExam
                                  ? 'bg-violet-500 border-violet-700 text-white shadow-md hover:scale-105 active:translate-y-0.5'
                                  : 'bg-sky-500 border-sky-700 text-white shadow-md hover:scale-105 active:translate-y-0.5'
                                : 'bg-slate-200 border-slate-300 text-slate-400 cursor-not-allowed'
                            }`}
                          >
                            {completed ? (
                              <Check className="w-8 h-8 stroke-[3]" />
                            ) : unlocked ? (
                              isExam ? (
                                <Award className="w-8 h-8" />
                              ) : (
                                <span className="text-2xl font-extrabold tabular-nums">
                                  {stage.stageNumber}
                                </span>
                              )
                            ) : (
                              <Lock className="w-6 h-6" />
                            )}
                          </button>
                        </div>

                        {/* Mini Stars Row */}
                        <div className="flex items-center gap-0.5 mt-1.5" aria-hidden="true">
                          {[1, 2, 3].map((s) => (
                            <Star
                              key={s}
                              className={`w-4 h-4 ${
                                s <= stars
                                  ? 'text-amber-400 fill-amber-400'
                                  : 'text-slate-300 fill-slate-200'
                              }`}
                            />
                          ))}
                        </div>

                        {/* Stage Name Label */}
                        <span
                          className={`mt-1 px-2.5 py-0.5 rounded-xl border text-xs sm:text-sm font-bold text-center max-w-[190px] shadow-xs ${
                            isExam
                              ? 'bg-violet-50 border-violet-200 text-violet-900'
                              : 'bg-white/95 border-slate-200 text-slate-800'
                          }`}
                        >
                          {stage.stageNumber}. {stage.titleAr}
                        </span>
                      </motion.div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
};
