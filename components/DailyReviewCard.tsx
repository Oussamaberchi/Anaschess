'use client';

import React from 'react';
import { CalendarCheck, Play, Sparkles } from 'lucide-react';
import { IllustratedAsset } from '@/src/components/IllustratedAsset';

interface DailyReviewCardProps {
  totalCount: number;
  dueSrsCount: number;
  quickRetryCount: number;
  onStartReview: () => void;
}

const DailyReviewFallbackArt: React.FC = () => (
  <svg viewBox="0 0 96 96" className="w-full h-full" aria-hidden="true">
    <defs>
      <linearGradient id="dailyReviewGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#FEF3C7" />
        <stop offset="100%" stopColor="#A7F3D0" />
      </linearGradient>
    </defs>
    <rect width="96" height="96" rx="20" fill="url(#dailyReviewGrad)" />
    {/* Calendar Card */}
    <rect x="18" y="22" width="60" height="56" rx="12" fill="#FFFFFF" stroke="#D97706" strokeWidth="3" />
    <path d="M18 34c0-6.6 5.4-12 12-12h36c6.6 0 12 5.4 12 12v6H18v-6z" fill="#F59E0B" />
    <circle cx="34" cy="22" r="4" fill="#92400E" />
    <circle cx="62" cy="22" r="4" fill="#92400E" />
    {/* Emerald Checkmark + Sparkle Star */}
    <circle cx="48" cy="58" r="14" fill="#81B64C" />
    <path
      d="M41 58l5 5 10-11"
      fill="none"
      stroke="#FFFFFF"
      strokeWidth="4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M78 16l2.5 5.5 5.5 2.5-5.5 2.5L78 32l-2.5-5.5L70 24l5.5-2.5L78 16z"
      fill="#F59E0B"
    />
  </svg>
);

function formatChallengesCountAr(count: number): string {
  if (count === 1) return 'تحدٍّ واحد';
  if (count === 2) return 'تحديان';
  if (count <= 10) return `${count} تحديات`;
  return `${count} تحدياً`;
}

export const DailyReviewCard: React.FC<DailyReviewCardProps> = ({
  totalCount,
  dueSrsCount,
  quickRetryCount,
  onStartReview,
}) => {
  if (totalCount <= 0) return null;

  const isScheduledDue = dueSrsCount > 0;

  return (
    <section
      data-testid="daily-review-card"
      aria-label="مراجعة اليوم"
      className="rounded-3xl bg-gradient-to-l from-amber-50 via-white to-emerald-50 border-2 border-amber-300 shadow-md p-3.5 sm:p-4 flex flex-col sm:flex-row items-center justify-between gap-3.5"
    >
      <div className="flex items-center gap-3.5 w-full sm:w-auto min-w-0">
        <div className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-2xl overflow-hidden shrink-0 border-2 border-amber-200 bg-amber-50 shadow-xs">
          <IllustratedAsset
            src="/images/ui/daily_review.webp"
            alt="مراجعة اليوم"
            testId="daily-review-art"
            className="w-full h-full flex items-center justify-center"
            imgClassName="w-full h-full object-cover"
            fallbackSvg={<DailyReviewFallbackArt />}
          />
        </div>

        <div className="min-w-0 text-right space-y-0.5">
          <div className="inline-flex items-center gap-1 text-[11px] font-black text-amber-800 bg-amber-100 border border-amber-200 px-2 py-0.5 rounded-lg">
            {isScheduledDue ? (
              <CalendarCheck className="w-3.5 h-3.5 text-amber-700" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
            )}
            <span>{isScheduledDue ? 'مراجعة متباعدة مستحقة' : 'تدريب سريع لإتقان أخطاء اليوم'}</span>
          </div>

          <h2 className="text-base sm:text-lg font-black text-slate-900 leading-snug">
            مراجعة اليوم ({formatChallengesCountAr(totalCount)})
          </h2>

          <p className="text-xs font-bold text-slate-600 leading-snug">
            {dueSrsCount > 0 && quickRetryCount > 0
              ? `${dueSrsCount} للمراجعة المجدولة و ${quickRetryCount} لإعادة سريعة اليوم يا أنس!`
              : dueSrsCount > 0
              ? 'حلّها من أول محاولة لتنتقل إلى مرحلة الإتقان!'
              : 'أعد محاولة التحديات التي أخطأت فيها اليوم لتتقنها بثقة!'}
          </p>
        </div>
      </div>

      <button
        type="button"
        data-testid="start-daily-review-btn"
        onClick={onStartReview}
        className="w-full sm:w-auto min-h-[48px] px-5 py-2.5 rounded-2xl bg-[#81B64C] hover:bg-[#73A640] active:translate-y-0.5 text-white font-black text-sm sm:text-base flex items-center justify-center gap-2 border-b-4 border-[#5B8731] shadow-sm transition-all shrink-0 whitespace-nowrap"
      >
        <Play className="w-4 h-4 fill-white" />
        <span>ابدأ المراجعة</span>
      </button>
    </section>
  );
};
