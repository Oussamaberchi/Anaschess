'use client';

import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import {
  Award,
  Castle,
  Check,
  Crown,
  Infinity as InfinityIcon,
  Lock,
  Play,
  Sparkles,
  Star,
} from 'lucide-react';
import type { PlayerProgress } from '@/lib/chess-types';
import {
  ACADEMY_RANKS,
  ALL_ACADEMY_LESSONS,
  type AcademyLesson,
} from '@/src/data/curriculum';
import { getRankCompletedCount, isAcademyLessonUnlocked } from '@/lib/academy-evaluator';
import { PIECE_ORDER, PIECE_STORIES } from '@/lib/piece-stories';
import { ChessPieceSvg } from './ChessPieces';

interface LearnMapProps {
  progress: PlayerProgress;
  unlockAllLevels: boolean;
  dailyLessonsToday: number;
  onSelectLesson: (lesson: AcademyLesson) => void;
  onOpenPlayground: () => void;
}

const WINDING_OFFSETS = [
  'translate-x-0',
  '-translate-x-10 sm:-translate-x-20',
  '-translate-x-14 sm:-translate-x-28',
  'translate-x-0',
  'translate-x-10 sm:translate-x-20',
  'translate-x-14 sm:translate-x-28',
];

export const LearnMap: React.FC<LearnMapProps> = ({
  progress,
  unlockAllLevels,
  dailyLessonsToday,
  onSelectLesson,
  onOpenPlayground,
}) => {
  const nextRecommendedLesson = useMemo(() => {
    const next = ALL_ACADEMY_LESSONS.find(
      (l) =>
        !progress.learnLevels[l.id]?.completed &&
        isAcademyLessonUnlocked(l, progress, unlockAllLevels)
    );
    return next ?? ALL_ACADEMY_LESSONS[0];
  }, [progress, unlockAllLevels]);

  const completedTotal = useMemo(
    () => ALL_ACADEMY_LESSONS.filter((l) => progress.learnLevels[l.id]?.completed).length,
    [progress.learnLevels]
  );

  const dailyCapped = Math.min(3, Math.max(0, dailyLessonsToday));

  return (
    <div
      data-testid="academy-vertical-map"
      className="min-h-[calc(100dvh-7.5rem)] pb-28 pt-4 px-3 sm:px-6"
      style={{
        backgroundColor: '#E8FAEE',
        backgroundImage:
          'radial-gradient(rgba(16, 185, 129, 0.16) 1.5px, transparent 1.5px), linear-gradient(180deg, #E8FAEE 0%, #DCFCE7 55%, #D1FAE5 100%)',
        backgroundSize: '26px 26px, 100% 100%',
      }}
    >
      <div className="max-w-4xl mx-auto space-y-5">
        {/* Hero Callout Card */}
        <div className="rounded-3xl bg-white/95 border-2 border-emerald-300 shadow-md p-4 sm:p-6 flex flex-col lg:flex-row items-center justify-between gap-4">
          <div className="text-center lg:text-right space-y-1">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-emerald-950 text-balance">
              أكاديمية مملكة الشطرنج
            </h1>
            <p className="text-sm sm:text-base font-medium text-emerald-800">
              مسار الأبطال عبر 6 رتب متدرجة من حركة القطع حتى الملك الخارق{' '}
              <span
                dir="ltr"
                className="inline-block font-extrabold text-emerald-950 whitespace-nowrap"
              >
                ({completedTotal} / {ALL_ACADEMY_LESSONS.length})
              </span>
            </p>
          </div>

          <div className="w-full lg:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            <button
              type="button"
              data-testid="learn-continue-btn"
              onClick={() => onSelectLesson(nextRecommendedLesson)}
              className="min-h-[54px] px-5 py-3 rounded-2xl bg-amber-400 hover:bg-amber-500 active:translate-y-0.5 text-slate-950 font-extrabold text-base flex items-center justify-center gap-2 border-b-4 border-amber-600 transition-all whitespace-nowrap"
            >
              <Play className="w-5 h-5 fill-slate-950" />
              <span>
                {progress.learnLevels[nextRecommendedLesson.id]?.completed
                  ? 'ابدأ من جديد'
                  : `تابع: ${nextRecommendedLesson.titleAr}`}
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
                  أكمل دروس القطع الست في رتبة الجندي لتفتح أوسمتها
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

        {/* Rich Vertical Meadow Path Divided into 6 Themed Castle/Banner Ranks */}
        <div className="relative space-y-6 pt-2">
          {ACADEMY_RANKS.map((rank, rankIndex) => {
            const completedInRank = getRankCompletedCount(rank.lessons, progress);
            const rankComplete = completedInRank === rank.lessons.length;

            return (
              <section
                key={rank.id}
                data-testid={`academy-rank-${rank.id}`}
                aria-label={`${rank.titleAr} - ${rank.subtitleAr}`}
                className="relative"
              >
                {/* Castle / Rank Banner Header */}
                <div
                  className={`relative z-20 rounded-3xl bg-gradient-to-l ${rank.bannerGradient} text-white p-4 sm:p-5 border-2 border-b-[6px] border-black/20 shadow-md flex items-center justify-between gap-3`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    {/* Sculpted Castle Emblem */}
                    <div className="relative w-16 h-16 rounded-2xl bg-white/95 border-b-4 border-black/15 p-1.5 flex items-center justify-center shrink-0 shadow-sm">
                      <ChessPieceSvg type={rank.emblemPiece} color="w" />
                      <span className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-amber-400 border-2 border-white text-slate-950 flex items-center justify-center shadow-xs">
                        <Castle className="w-3.5 h-3.5" />
                      </span>
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-extrabold text-white/90">
                          الرتبة {rank.id} · {rank.castleLabelAr}
                        </span>
                        {rankComplete && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-300 text-amber-950 text-[11px] font-extrabold shadow-xs">
                            <Crown className="w-3.5 h-3.5" />
                            <span>رتبة مكتملة</span>
                          </span>
                        )}
                      </div>
                      <h2 className="text-xl sm:text-2xl font-extrabold truncate">
                        {rank.titleAr}
                      </h2>
                      <p className="text-xs sm:text-sm font-bold text-white/90">
                        {rank.subtitleAr}
                      </p>
                    </div>
                  </div>

                  {/* Rank Progress Badge (e.g., 2/6) */}
                  <div
                    data-testid={`rank-progress-${rank.id}`}
                    className="text-center shrink-0 tabular-nums bg-black/20 backdrop-blur-xs rounded-2xl px-4 py-2 border border-white/20"
                  >
                    <div dir="ltr" className="text-lg sm:text-xl font-extrabold leading-none">
                      {completedInRank}/{rank.lessons.length}
                    </div>
                    <div className="text-[11px] font-bold text-white/90 mt-1">دروس</div>
                  </div>
                </div>

                {/* Lush Winding Stepping-Stone Meadow Path (6 numbered lesson nodes) */}
                <div className="relative mx-2 sm:mx-6 -mt-3 pt-10 pb-8 px-4 rounded-b-3xl bg-gradient-to-b from-emerald-100/75 via-emerald-50/75 to-white/90 border-x-2 border-b-2 border-emerald-200/90 flex flex-col items-center gap-7 overflow-hidden">
                  {/* Winding Checkered Meadow Trail Line */}
                  <div
                    aria-hidden="true"
                    className="absolute top-6 bottom-6 w-4 rounded-full bg-amber-200/80 border-2 border-dashed border-amber-500/70"
                  />

                  {/* Decorative Meadow Grass Dots */}
                  <span
                    aria-hidden="true"
                    className="absolute top-12 right-8 w-5 h-5 rounded-full bg-emerald-300/45"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute top-1/2 left-8 w-6 h-6 rounded-full bg-teal-300/35"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute bottom-14 right-12 w-4 h-4 rounded-full bg-amber-300/45"
                  />

                  {rank.lessons.map((lesson, idx) => {
                    const lvl = progress.learnLevels[lesson.id];
                    const unlocked = isAcademyLessonUnlocked(lesson, progress, unlockAllLevels);
                    const completed = Boolean(lvl?.completed);
                    const stars = lvl?.stars ?? 0;
                    const isActive = nextRecommendedLesson.id === lesson.id;
                    const offsetClass = WINDING_OFFSETS[idx % WINDING_OFFSETS.length];

                    return (
                      <motion.div
                        key={lesson.id}
                        initial={{ opacity: 0, y: 8 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.25 }}
                        transition={{ duration: 0.2 }}
                        className={`relative z-10 flex flex-col items-center ${offsetClass}`}
                      >
                        <div className="relative">
                          {isActive && unlocked && (
                            <>
                              <span
                                aria-hidden="true"
                                className="absolute -inset-2 rounded-full border-4 border-amber-400/80 animate-ping"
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
                            data-testid={`academy-node-${lesson.id}`}
                            disabled={!unlocked}
                            onClick={() => onSelectLesson(lesson)}
                            aria-label={`${rank.titleAr} - ${lesson.order}. ${lesson.titleAr} ${
                              completed
                                ? `مكتمل بـ ${stars} نجوم`
                                : unlocked
                                ? 'متاح'
                                : 'مقفل'
                            }`}
                            className={`relative w-20 h-20 rounded-full flex flex-col items-center justify-center border-4 border-b-[6px] transition-transform focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-400 ${
                              completed
                                ? 'bg-amber-400 border-amber-600 text-amber-950 shadow-md hover:scale-105 active:translate-y-0.5'
                                : isActive && unlocked
                                ? `${rank.nodeBg} ${rank.nodeBorder} text-white shadow-lg hover:scale-105 active:translate-y-0.5`
                                : unlocked
                                ? `${rank.nodeBg} ${rank.nodeBorder} text-white shadow-md hover:scale-105 active:translate-y-0.5`
                                : 'bg-slate-200 border-slate-300 text-slate-400 cursor-not-allowed'
                            }`}
                          >
                            {completed ? (
                              <Check className="w-8 h-8 stroke-[3]" />
                            ) : unlocked ? (
                              lesson.isEndless ? (
                                <InfinityIcon className="w-8 h-8 stroke-[2.5]" />
                              ) : (
                                <span className="text-2xl font-extrabold tabular-nums">
                                  {lesson.order}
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

                        {/* Stepping-Stone Label */}
                        <div className="mt-1 px-3 py-1 rounded-2xl bg-white/95 border border-emerald-200 text-center max-w-[210px] shadow-xs">
                          <div className="text-xs sm:text-sm font-extrabold text-slate-900 leading-tight">
                            {lesson.order}. {lesson.titleAr}
                          </div>
                          <div className="text-[11px] font-bold text-emerald-700 mt-0.5">
                            {lesson.isEndless
                              ? 'تحدٍ لا نهائي'
                              : lesson.drills.length === 1
                              ? 'تدريب تمهيدي'
                              : lesson.drills.length === 2
                              ? 'تدريبان'
                              : `${lesson.drills.length} تدريبات`}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>

                {/* Golden Path Bridge Connecting to Next Rank Castle */}
                {rankIndex < ACADEMY_RANKS.length - 1 && (
                  <div
                    aria-hidden="true"
                    className="flex justify-center -my-1 relative z-10"
                  >
                    <div className="w-4 h-8 bg-amber-300/80 border-x-2 border-dashed border-amber-500/80" />
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
};
