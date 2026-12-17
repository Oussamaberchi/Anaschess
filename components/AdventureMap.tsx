'use client';

import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Castle,
  Check,
  Crown,
  Lock,
  Play,
  Shield,
  Sparkles,
  Star,
  Swords,
  Target,
  Trophy,
} from 'lucide-react';
import type { PlayerProgress, PuzzleLevel, WorldId, WorldMeta } from '@/lib/chess-types';
import { CURRICULUM_PUZZLES, WORLDS, getPuzzlesByWorld } from '@/lib/curriculum';
import { isLevelUnlocked } from '@/lib/telemetry';
import { DailyReviewCard } from './DailyReviewCard';

interface AdventureMapProps {
  progress: PlayerProgress;
  unlockAllLevels: boolean;
  onSelectPuzzle: (puzzle: PuzzleLevel) => void;
  dailyReviewSummary?: {
    totalCount: number;
    dueSrsCount: number;
    quickRetryCount: number;
  };
  onStartDailyReview?: () => void;
}

const WORLD_ICONS: Record<WorldMeta['badgeIcon'], React.ComponentType<{ className?: string }>> = {
  target: Target,
  shield: Shield,
  crown: Crown,
  swords: Swords,
  sparkles: Sparkles,
  trophy: Trophy,
};

// Horizontal winding offsets (in %) for 6 nodes per world along a cheerful S-curve
const WINDING_OFFSETS = ['translate-x-0', '-translate-x-10 sm:-translate-x-16', '-translate-x-14 sm:-translate-x-24', 'translate-x-0', 'translate-x-10 sm:translate-x-16', 'translate-x-14 sm:translate-x-24'];

export const AdventureMap: React.FC<AdventureMapProps> = ({
  progress,
  unlockAllLevels,
  onSelectPuzzle,
  dailyReviewSummary,
  onStartDailyReview,
}) => {
  const [selectedWorld, setSelectedWorld] = useState<WorldId | 'all'>('all');

  const nextRecommendedPuzzle = useMemo(() => {
    const nextUncompleted = CURRICULUM_PUZZLES.find(
      (p) => !progress.levels[p.id]?.completed && isLevelUnlocked(p, progress, unlockAllLevels)
    );
    return nextUncompleted ?? CURRICULUM_PUZZLES[0];
  }, [progress, unlockAllLevels]);

  const visibleWorlds = useMemo(() => {
    if (selectedWorld === 'all') return WORLDS;
    return WORLDS.filter((w) => w.id === selectedWorld);
  }, [selectedWorld]);

  return (
    <div
      className="min-h-[calc(100dvh-3.5rem)] pb-28 pt-4 px-3 sm:px-6"
      style={{
        backgroundColor: '#DCFCE7',
        backgroundImage:
          'linear-gradient(45deg, rgba(22,163,74,0.06) 25%, transparent 25%), linear-gradient(-45deg, rgba(22,163,74,0.06) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(22,163,74,0.06) 75%), linear-gradient(-45deg, transparent 75%, rgba(22,163,74,0.06) 75%)',
        backgroundSize: '48px 48px',
        backgroundPosition: '0 0, 0 24px, 24px -24px, -24px 0',
      }}
    >
      <div className="max-w-4xl mx-auto space-y-5">
        {/* Daily Spaced Repetition Review Card ("مراجعة اليوم") */}
        {dailyReviewSummary && dailyReviewSummary.totalCount > 0 && onStartDailyReview && (
          <DailyReviewCard
            totalCount={dailyReviewSummary.totalCount}
            dueSrsCount={dailyReviewSummary.dueSrsCount}
            quickRetryCount={dailyReviewSummary.quickRetryCount}
            onStartReview={onStartDailyReview}
          />
        )}

        {/* Hero Callout Banner */}
        <div className="rounded-3xl bg-white border-2 border-emerald-300 shadow-md p-4 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-center sm:text-right space-y-1">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-emerald-950 text-balance">
              مغامرة الشطرنج الحقيقي 8×8
            </h1>
            <p className="text-sm sm:text-base font-medium text-emerald-800">
              تدرّب خطوة بخطوة عبر 6 عوالم و 36 مرحلة لتصبح بطل الشطرنج!
            </p>
          </div>

          <button
            type="button"
            data-start="true"
            onClick={() => onSelectPuzzle(nextRecommendedPuzzle)}
            className="w-full sm:w-auto min-h-[52px] px-6 py-3 rounded-2xl bg-amber-400 hover:bg-amber-500 active:scale-[0.98] text-slate-950 font-extrabold text-base sm:text-lg flex items-center justify-center gap-2.5 shadow-[0_4px_0_#B45309] transition-all shrink-0 whitespace-nowrap"
          >
            <Play className="w-5 h-5 fill-slate-950" />
            <span>
              {progress.levels[nextRecommendedPuzzle.id]?.completed
                ? 'العب المرحلة الأولى'
                : `العب: ${nextRecommendedPuzzle.titleAr}`}
            </span>
          </button>
        </div>

        {/* World Filter Segmented Bar */}
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="تصفية العوالم">
          <button
            type="button"
            role="tab"
            aria-selected={selectedWorld === 'all'}
            onClick={() => setSelectedWorld('all')}
            className={`min-h-[44px] px-4 rounded-xl text-sm font-bold whitespace-nowrap transition-colors shrink-0 ${
              selectedWorld === 'all'
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'bg-white text-emerald-900 border border-emerald-200 hover:bg-emerald-50'
            }`}
          >
            كل العوالم (6)
          </button>
          {WORLDS.map((w) => (
            <button
              key={w.id}
              type="button"
              role="tab"
              aria-selected={selectedWorld === w.id}
              onClick={() => setSelectedWorld(w.id)}
              className={`min-h-[44px] px-3.5 rounded-xl text-sm font-bold whitespace-nowrap transition-colors shrink-0 ${
                selectedWorld === w.id
                  ? 'bg-emerald-700 text-white shadow-sm'
                  : 'bg-white text-emerald-900 border border-emerald-200 hover:bg-emerald-50'
              }`}
            >
              {w.id}. {w.titleAr}
            </button>
          ))}
        </div>

        {/* Worlds & Winding Checkered Paths */}
        <div className="space-y-8">
          {visibleWorlds.map((world) => {
            const worldPuzzles = getPuzzlesByWorld(world.id);
            const WorldIcon = WORLD_ICONS[world.badgeIcon];
            const completedCount = worldPuzzles.filter((p) => progress.levels[p.id]?.completed).length;
            const worldStars = worldPuzzles.reduce(
              (sum, p) => sum + (progress.levels[p.id]?.stars ?? 0),
              0
            );

            return (
              <section
                key={world.id}
                aria-label={`العالم ${world.id}: ${world.titleAr}`}
                className="rounded-3xl bg-white/95 border-2 border-emerald-200 shadow-sm overflow-hidden"
              >
                {/* World Castle Header */}
                <div className={`bg-gradient-to-l ${world.bgGradient} text-white p-4 sm:p-5 flex items-center justify-between gap-3`}>
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
                      <Castle className="w-7 h-7 text-white" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <WorldIcon className="w-4 h-4 shrink-0" />
                        <span className="text-xs font-bold text-white/90">العالم {world.id}</span>
                      </div>
                      <h2 className="text-lg sm:text-xl font-extrabold">{world.titleAr}</h2>
                      <p className="text-xs sm:text-sm text-white/90 font-medium">{world.subtitleAr}</p>
                    </div>
                  </div>

                  <div className="text-left shrink-0 tabular-nums">
                    <div className="text-lg font-extrabold flex items-center justify-end gap-1">
                      <Star className="w-5 h-5 fill-amber-300 text-amber-300" />
                      <span dir="ltr">{worldStars}/18</span>
                    </div>
                    <div className="text-xs font-bold text-white/90">
                      <span dir="ltr">{completedCount}/6</span> مراحل
                    </div>
                  </div>
                </div>

                {/* Winding Adventure Path */}
                <div className="relative py-8 px-4 flex flex-col items-center gap-7 bg-gradient-to-b from-emerald-50/70 to-white">
                  {/* Vertical dashed adventure trail line behind nodes */}
                  <div
                    aria-hidden="true"
                    className="absolute top-12 bottom-12 w-3 rounded-full bg-amber-200/70 border-2 border-dashed border-amber-400/80"
                  />

                  {worldPuzzles.map((puzzle, idx) => {
                    const lvl = progress.levels[puzzle.id];
                    const unlocked = isLevelUnlocked(puzzle, progress, unlockAllLevels);
                    const completed = Boolean(lvl?.completed);
                    const stars = lvl?.stars ?? 0;
                    const isNext = nextRecommendedPuzzle.id === puzzle.id;
                    const offsetClass = WINDING_OFFSETS[idx % WINDING_OFFSETS.length];

                    return (
                      <motion.div
                        key={puzzle.id}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.04 }}
                        className={`relative z-10 flex flex-col items-center ${offsetClass}`}
                      >
                        <button
                          type="button"
                          disabled={!unlocked}
                          onClick={() => onSelectPuzzle(puzzle)}
                          aria-label={`المرحلة ${puzzle.order}: ${puzzle.titleAr} ${
                            completed ? `مكتملة بـ ${stars} نجوم` : unlocked ? 'متاحة للعب' : 'مقفلة'
                          }`}
                          className={`group relative w-20 h-20 rounded-full flex flex-col items-center justify-center border-4 transition-transform focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-400 ${
                            completed
                              ? 'bg-emerald-500 border-emerald-700 text-white shadow-[0_5px_0_#15803D] hover:scale-105 active:translate-y-1'
                              : unlocked
                              ? isNext
                                ? 'bg-amber-400 border-amber-600 text-slate-950 shadow-[0_5px_0_#B45309] hover:scale-105 active:translate-y-1'
                                : 'bg-sky-500 border-sky-700 text-white shadow-[0_5px_0_#0369A1] hover:scale-105 active:translate-y-1'
                              : 'bg-slate-200 border-slate-300 text-slate-400 cursor-not-allowed'
                          }`}
                        >
                          {completed ? (
                            <Check className="w-7 h-7 stroke-[3]" />
                          ) : unlocked ? (
                            <span className="text-2xl font-extrabold tabular-nums">{puzzle.order}</span>
                          ) : (
                            <Lock className="w-6 h-6" />
                          )}
                        </button>

                        {/* 3-Star Rating Row */}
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

                        {/* Level Title Label */}
                        <span className="mt-1 px-2.5 py-0.5 rounded-lg bg-white/95 border border-slate-200 text-xs sm:text-sm font-bold text-slate-800 text-center max-w-[180px] shadow-xs">
                          {puzzle.order}. {puzzle.titleAr}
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
