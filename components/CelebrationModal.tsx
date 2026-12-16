'use client';

import React from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, Gem, RotateCcw, Star, Trophy } from 'lucide-react';

interface CelebrationModalProps {
  titleAr: string;
  starsEarned: number;
  gemsEarned: number;
  hasNextLevel: boolean;
  onNextLevel: () => void;
  onReplay: () => void;
  onBackToMap: () => void;
}

export const CelebrationModal: React.FC<CelebrationModalProps> = ({
  titleAr,
  starsEarned,
  gemsEarned,
  hasNextLevel,
  onNextLevel,
  onReplay,
  onBackToMap,
}) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="celebration-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0, y: 16 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 26 }}
        className="relative w-full max-w-md rounded-3xl bg-white border-4 border-amber-400 p-6 text-center shadow-2xl"
      >
        <div className="mx-auto mb-3 w-16 h-16 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center">
          <Trophy className="w-9 h-9" />
        </div>

        <h2 id="celebration-title" className="text-2xl font-extrabold text-slate-900 mb-1">
          أحسنت!
        </h2>
        <p className="text-sm font-bold text-emerald-700 mb-4">{titleAr}</p>

        {/* Stars Display */}
        <div className="flex items-center justify-center gap-3 my-4" aria-label={`حصلت على ${starsEarned} نجوم`}>
          {[1, 2, 3].map((idx) => {
            const active = idx <= starsEarned;
            return (
              <motion.div
                key={idx}
                initial={{ scale: 0.4, opacity: 0 }}
                animate={{ scale: active ? 1.05 : 0.9, opacity: 1 }}
                transition={{ delay: 0.1 * idx, type: 'spring', stiffness: 360 }}
              >
                <Star
                  className={`w-11 h-11 ${
                    active ? 'text-amber-400 fill-amber-400 drop-shadow' : 'text-slate-200 fill-slate-100'
                  }`}
                />
              </motion.div>
            );
          })}
        </div>

        {/* Gems Earned */}
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-800 font-extrabold text-base tabular-nums mb-6">
          <Gem className="w-5 h-5 text-sky-500 fill-sky-400" />
          <span>+{gemsEarned} جوهرة</span>
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-2.5">
          {hasNextLevel && (
            <button
              type="button"
              onClick={onNextLevel}
              className="w-full min-h-[52px] rounded-2xl bg-emerald-600 hover:bg-emerald-700 border-b-4 border-emerald-800 active:translate-y-0.5 text-white text-lg font-extrabold flex items-center justify-center gap-2 transition-all"
            >
              <span>التالي</span>
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onReplay}
              className="min-h-[46px] rounded-2xl bg-slate-100 hover:bg-slate-200 border-b-4 border-slate-300 active:translate-y-0.5 text-slate-800 font-bold text-sm flex items-center justify-center gap-1.5 transition-all"
            >
              <RotateCcw className="w-4 h-4" />
              <span>إعادة المرحلة</span>
            </button>
            <button
              type="button"
              onClick={onBackToMap}
              className="min-h-[46px] rounded-2xl bg-amber-100 hover:bg-amber-200 border-b-4 border-amber-300 active:translate-y-0.5 text-amber-900 font-bold text-sm flex items-center justify-center gap-1.5 transition-all"
            >
              <span>العودة للمسار</span>
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
