'use client';

import React from 'react';
import { AlertCircle, CheckCircle2, Lightbulb, Loader2, Sparkles, Volume2 } from 'lucide-react';
import { IllustratedAsset } from '@/src/components/IllustratedAsset';

export type CoachBubbleTone = 'neutral' | 'success' | 'hint' | 'warning' | 'demo';

interface CoachSpeechSlotProps {
  /** Primary short Arabic headline or instruction (clamped cleanly to 2 lines) */
  text: string;
  /** Optional short bold kicker/title line (e.g. "أحسنت يا أنس!") — renders 1 line title + 1 line text */
  title?: string | null;
  /** Visual state tone for status icon */
  tone?: CoachBubbleTone;
  /** Shows subtle animated thinking spinner inside the fixed-height bubble (Bot Match mode) */
  isThinking?: boolean;
  /** Inline tactile Replay Voice button handler */
  onReplayVoice?: () => void;
  /** Optional testid for the replay button */
  speakButtonTestId?: string;
  /** Optional secondary badge text (e.g. "خطوة 1 من 2") shown inline */
  stepBadge?: string | null;
}

/**
 * Cute friendly illustrated Chess Coach portrait matching the Chess.com coach slot aesthetic.
 */
const CoachAvatarPortrait: React.FC<{ tone: CoachBubbleTone }> = ({ tone }) => {
  const shirtColor =
    tone === 'success'
      ? '#4A7C2C'
      : tone === 'warning'
      ? '#9A3412'
      : tone === 'hint'
      ? '#B45309'
      : '#3B596A';

  return (
    <IllustratedAsset
      src="/images/characters/coach.webp"
      alt="مدرب الشطرنج"
      testId="coach-avatar-asset"
      className="w-[62px] h-[72px] shrink-0 rounded-xl select-none flex items-end justify-center"
      imgClassName="w-full h-full object-cover rounded-xl drop-shadow-[0_2px_4px_rgba(0,0,0,0.35)]"
      fallbackSvg={
      <svg viewBox="0 0 64 72" className="w-full h-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.35)]">
        {/* Shoulders / Sweater */}
        <path
          d="M8 72c1-13 9-19 24-19s23 6 24 19H8z"
          fill={shirtColor}
          stroke="#18181B"
          strokeWidth="1.6"
        />
        {/* Crisp White Shirt Collar */}
        <path d="M24 53l8 8 8-8-3-3h-10l-3 3z" fill="#FFFFFF" stroke="#18181B" strokeWidth="1.3" />
        {/* Neck */}
        <rect x="27" y="44" width="10" height="10" rx="4" fill="#E8B896" />
        {/* Ears */}
        <circle cx="17.5" cy="31" r="4" fill="#E8B896" stroke="#18181B" strokeWidth="1.4" />
        <circle cx="46.5" cy="31" r="4" fill="#E8B896" stroke="#18181B" strokeWidth="1.4" />
        {/* Head */}
        <rect
          x="18"
          y="14"
          width="28"
          height="33"
          rx="13"
          fill="#F4C7A6"
          stroke="#18181B"
          strokeWidth="1.6"
        />
        {/* Hair */}
        <path
          d="M17 26c0-9 6-15 15-15 9 0 15 5 15 15-2-5-6-7-11-7-4 0-6 1-10 1-4 0-7 2-9 6z"
          fill="#5C3D28"
          stroke="#18181B"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        {/* Friendly Glasses */}
        <rect
          x="21"
          y="25.5"
          width="9.5"
          height="6.5"
          rx="2.2"
          fill="rgba(255,255,255,0.45)"
          stroke="#27272A"
          strokeWidth="1.5"
        />
        <rect
          x="33.5"
          y="25.5"
          width="9.5"
          height="6.5"
          rx="2.2"
          fill="rgba(255,255,255,0.45)"
          stroke="#27272A"
          strokeWidth="1.5"
        />
        <line x1="30.5" y1="28.5" x2="33.5" y2="28.5" stroke="#27272A" strokeWidth="1.5" />
        {/* Eyes */}
        <circle cx="25.8" cy="28.8" r="1.4" fill="#18181B" />
        <circle cx="38.2" cy="28.8" r="1.4" fill="#18181B" />
        {/* Warm Beard & Friendly Smile */}
        <path
          d="M19 34c1 9 6 13.5 13 13.5S44 43 45 34c-2.5 2-6 3-13 3s-10.5-1-13-3z"
          fill="#6B442A"
          opacity="0.92"
        />
        {tone === 'warning' ? (
          <path
            d="M28 40.5c2-1.2 6-1.2 8 0"
            stroke="#FFFFFF"
            strokeWidth="1.8"
            strokeLinecap="round"
            fill="none"
          />
        ) : (
          <path
            d="M27.5 39c2.2 2.4 6.8 2.4 9 0"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinecap="round"
            fill="none"
          />
        )}
      </svg>
      }
    />
  );
};

/**
 * Strict fixed-height (h-[84px] shrink-0) Coach Speech Slot.
 * Guarantees 0px layout shift on the chessboard regardless of feedback, praise, or hint text.
 */
export const CoachSpeechSlot: React.FC<CoachSpeechSlotProps> = ({
  text,
  title = null,
  tone = 'neutral',
  isThinking = false,
  onReplayVoice,
  speakButtonTestId = 'academy-speak-btn',
  stepBadge = null,
}) => {
  return (
    <div
      data-testid="coach-speech-slot"
      className="h-[84px] shrink-0 w-full max-w-[480px] mx-auto px-2.5 flex items-end gap-2"
    >
      {/* Coach Avatar on start edge (right side in RTL) */}
      <CoachAvatarPortrait tone={tone} />

      {/* Crisp Pure-White Rounded Speech Bubble with strict fixed height */}
      <div
        role={tone === 'success' || tone === 'warning' || isThinking ? 'status' : undefined}
        data-testid={
          isThinking
            ? 'bot-thinking-banner'
            : tone === 'success'
            ? 'drill-solved-banner'
            : tone === 'warning'
            ? 'suboptimal-feedback-banner'
            : 'coach-instruction-bubble'
        }
        className="relative flex-1 min-w-0 h-[72px] mb-1.5 rounded-xl bg-white text-[#262421] shadow-[0_3px_12px_rgba(0,0,0,0.3)] px-3 py-1.5 flex items-center gap-2"
      >
        {/* Speech bubble pointer pointing toward coach avatar (right side in RTL) */}
        <span
          aria-hidden="true"
          className="absolute -right-1.5 bottom-4 w-3 h-3 bg-white rotate-45 rounded-[2px]"
        />

        {/* Status Icon */}
        {isThinking ? (
          <Loader2 className="w-5 h-5 text-[#4E7A28] animate-spin shrink-0" />
        ) : (
          <>
            {tone === 'success' && (
              <CheckCircle2 className="w-6 h-6 text-[#81B64C] fill-[#81B64C]/15 shrink-0" />
            )}
            {tone === 'hint' && (
              <Lightbulb className="w-5 h-5 text-amber-500 fill-amber-100 shrink-0" />
            )}
            {tone === 'warning' && (
              <AlertCircle className="w-5 h-5 text-rose-600 fill-rose-100 shrink-0" />
            )}
            {tone === 'demo' && (
              <Sparkles className="w-5 h-5 text-amber-500 shrink-0" />
            )}
          </>
        )}

        {/* Vertically centered Arabic text clamped strictly to 2 lines */}
        <div className="flex-1 min-w-0 text-right flex flex-col justify-center overflow-hidden">
          {title ? (
            <>
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[13px] sm:text-sm font-black text-[#262421] leading-tight truncate">
                  {title}
                </span>
                {stepBadge && (
                  <span
                    data-testid="multi-step-counter"
                    className="text-[10px] font-extrabold text-[#4E7A28] bg-[#ECF5E3] px-1.5 py-0.5 rounded shrink-0"
                  >
                    {stepBadge}
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-[13px] font-bold text-[#4B4845] leading-snug line-clamp-1 mt-0.5">
                {text}
              </p>
            </>
          ) : (
            <div className="flex flex-col justify-center min-w-0">
              {stepBadge && (
                <span
                  data-testid="multi-step-counter"
                  className="text-[10px] font-extrabold text-[#4E7A28] leading-none mb-0.5"
                >
                  {stepBadge}
                </span>
              )}
              <p className="text-[13px] sm:text-sm font-extrabold text-[#262421] leading-[1.32] line-clamp-2">
                {text}
              </p>
            </div>
          )}
        </div>

        {/* Inline tactile Replay Voice button */}
        {onReplayVoice && (
          <button
            type="button"
            data-testid={speakButtonTestId}
            onClick={onReplayVoice}
            aria-label="إعادة سماع صوت المدرب"
            className="w-10 h-10 rounded-xl bg-[#EEF3F6] hover:bg-[#DEE3E6] active:scale-95 text-[#262421] border-b-2 border-[#CBD5E1] flex items-center justify-center shrink-0 transition-all"
          >
            <Volume2 className="w-5 h-5 text-[#262421]" />
          </button>
        )}
      </div>
    </div>
  );
};
