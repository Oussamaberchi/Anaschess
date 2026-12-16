'use client';

import React from 'react';
import { Crown, Gem, Star, Volume2, VolumeX } from 'lucide-react';

interface TopHudProps {
  totalStars: number;
  maxStars?: number;
  gems: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
}

export const TopHud: React.FC<TopHudProps> = ({
  totalStars,
  maxStars = 234,
  gems,
  soundEnabled,
  onToggleSound,
}) => {
  return (
    <header className="sticky top-0 z-30 h-14 bg-[#14532D] text-white border-b-2 border-[#166534] shadow-sm px-3 sm:px-6 flex items-center justify-between gap-3">
      {/* Zone 1: Brand Title */}
      <div className="flex items-center gap-2 shrink-0">
        <span className="w-9 h-9 rounded-xl bg-amber-400 text-[#14532D] flex items-center justify-center shadow-inner">
          <Crown className="w-5 h-5" />
        </span>
        <span className="text-base sm:text-lg font-extrabold tracking-tight whitespace-nowrap">
          مملكة الشطرنج
        </span>
      </div>

      {/* Zone 2: Live Stars & Gems Readouts */}
      <div className="flex items-center gap-3 sm:gap-5 text-sm font-bold tabular-nums">
        <div className="flex items-center gap-1.5" aria-label={`النجوم: ${totalStars} من ${maxStars}`}>
          <Star className="w-5 h-5 text-amber-400 fill-amber-400 shrink-0" />
          <span>{totalStars}</span>
          <span className="text-emerald-200/80 text-xs hidden sm:inline">/ {maxStars}</span>
        </div>

        <span className="text-emerald-600" aria-hidden="true">|</span>

        <div className="flex items-center gap-1.5" aria-label={`الجواهر: ${gems}`}>
          <Gem className="w-5 h-5 text-sky-300 fill-sky-400 shrink-0" />
          <span>{gems}</span>
        </div>
      </div>

      {/* Zone 3: Sound Toggle */}
      <button
        type="button"
        onClick={onToggleSound}
        aria-label={soundEnabled ? 'كتم الصوت' : 'تشغيل الصوت'}
        className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl bg-emerald-800/80 hover:bg-emerald-700 text-white flex items-center justify-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
      >
        {soundEnabled ? <Volume2 className="w-5 h-5 text-amber-300" /> : <VolumeX className="w-5 h-5 text-emerald-300" />}
        <span className="text-xs font-bold hidden sm:inline whitespace-nowrap">
          {soundEnabled ? 'الصوت' : 'صامت'}
        </span>
      </button>
    </header>
  );
};
