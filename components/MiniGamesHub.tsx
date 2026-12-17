'use client';

import React, { useEffect, useState } from 'react';
import type { PieceSymbol } from 'chess.js';
import { Flame, Lock, Play, Scale, Shield, ShieldCheck, Shuffle, Sparkles, Zap } from 'lucide-react';
import type { PlayerProgress, PlayerSettings, PuzzleLevel } from '@/lib/chess-types';
import { soundEngine } from '@/lib/sound-effects';
import { voicePlayer } from '@/src/utils/voicePlayer';
import { IllustratedAsset } from '@/src/components/IllustratedAsset';
import { ValueScaleGame } from './ValueScaleGame';
import { SafeSquaresGame } from './SafeSquaresGame';
import { BodyguardGame } from './BodyguardGame';
import { QuickDrillArena } from './QuickDrillArena';
import type { ChessSkillId } from '@/src/utils/learningStats';
import { getMixModeAccess } from '@/src/engine/mixModeEngine';
import type { RankId } from '@/src/data/curriculum';

export type ActiveMiniGameId =
  | 'value_scale'
  | 'safe_squares'
  | 'bodyguard'
  | 'quick_drill'
  | null;

interface MiniGamesHubProps {
  progress: PlayerProgress;
  settings: PlayerSettings;
  onToggleSound: () => void;
  onActiveGameChange: (isActive: boolean) => void;
  onStartMixMode: (unlockedRanks: RankId[]) => void;
  onAwardMiniGameGems: (gems: number) => void;
  onMiniGameSkillOutcome?: (skillId: ChessSkillId, firstTry: boolean) => void;
  onDrillSolved: (gemsEarned: number) => void;
  onDrillAttemptTelemetry: (data: {
    puzzle: PuzzleLevel;
    piece: PieceSymbol;
    isCorrect: boolean;
    decisionTimeMs: number;
    isHangingBlunder: boolean;
    missedFreeCapture: boolean;
    checkIgnored: boolean;
    totalAttemptsOnPuzzle: number;
    hintsUsedOnPuzzle: number;
  }) => void;
  onSessionTime: (minutes: number) => void;
}

const ValueScaleFallbackArt: React.FC = () => (
  <svg viewBox="0 0 240 140" className="w-full h-full" aria-hidden="true">
    <defs>
      <linearGradient id="scaleCardBg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#FEF3C7" />
        <stop offset="100%" stopColor="#FDE68A" />
      </linearGradient>
    </defs>
    <rect width="240" height="140" rx="16" fill="url(#scaleCardBg)" />
    {/* Fulcrum Stand */}
    <rect x="114" y="48" width="12" height="66" rx="4" fill="#B45309" />
    <path d="M84 114h72l6 14H78l6-14z" fill="#92400E" />
    {/* Tilted Golden Beam */}
    <g transform="rotate(-7 120 50)">
      <rect x="42" y="45" width="156" height="10" rx="5" fill="#D97706" stroke="#78350F" strokeWidth="2" />
      <circle cx="120" cy="50" r="8" fill="#FFFBEB" stroke="#92400E" strokeWidth="3" />
      {/* Left Pan (Rook = 5) */}
      <line x1="58" y1="54" x2="58" y2="86" stroke="#92400E" strokeWidth="2.5" />
      <path d="M30 86h56c-4 14-16 20-28 20s-24-6-28-20z" fill="#F59E0B" stroke="#78350F" strokeWidth="2" />
      {/* Mini Rook silhouette */}
      <path d="M48 64h4v4h4v-4h4v4h4v-4h4v7l-2 3v12H50V74l-2-3v-7z" fill="#FFFFFF" stroke="#1F2937" strokeWidth="2" />
      <circle cx="76" cy="64" r="10" fill="#10B981" stroke="#FFFFFF" strokeWidth="2" />
      <text x="76" y="68" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="900">5</text>
      {/* Right Pan (Knight + Pawn = 4) */}
      <line x1="182" y1="54" x2="182" y2="86" stroke="#92400E" strokeWidth="2.5" />
      <path d="M154 86h56c-4 14-16 20-28 20s-24-6-28-20z" fill="#F59E0B" stroke="#78350F" strokeWidth="2" />
      <circle cx="174" cy="70" r="8" fill="#FFFFFF" stroke="#1F2937" strokeWidth="2" />
      <path d="M167 85c1-5 4-7 7-7s6 2 7 7h-14z" fill="#FFFFFF" stroke="#1F2937" strokeWidth="2" />
      <circle cx="196" cy="74" r="6" fill="#FFFFFF" stroke="#1F2937" strokeWidth="2" />
      <path d="M190 85c1-4 3-5 6-5s5 1 6 5h-12z" fill="#FFFFFF" stroke="#1F2937" strokeWidth="2" />
      <circle cx="204" cy="62" r="10" fill="#0EA5E9" stroke="#FFFFFF" strokeWidth="2" />
      <text x="204" y="66" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="900">4</text>
    </g>
  </svg>
);

const SafeSquaresFallbackArt: React.FC = () => (
  <svg viewBox="0 0 240 140" className="w-full h-full" aria-hidden="true">
    <rect width="240" height="140" rx="16" fill="#E0F2FE" />
    {/* Mini 4x3 Chess Board Preview */}
    <g transform="translate(36, 16)">
      {[0, 1, 2].map((r) =>
        [0, 1, 2, 3].map((c) => (
          <rect
            key={`${r}-${c}`}
            x={c * 42}
            y={r * 36}
            width="42"
            height="36"
            rx="4"
            fill={(r + c) % 2 === 0 ? '#DEE3E6' : '#8CA2AD'}
            stroke="#FFFFFF"
            strokeWidth="1.5"
          />
        ))
      )}
      {/* Safe Green Check Square */}
      <rect x="126" y="0" width="42" height="36" rx="6" fill="#81B64C" stroke="#FFFFFF" strokeWidth="2" />
      <path d="M139 18l6 6 12-13" fill="none" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      {/* Safe Shield Candidate Square */}
      <rect x="0" y="72" width="42" height="36" rx="6" fill="#0EA5E9" stroke="#FFFFFF" strokeWidth="2" />
      <path d="M21 79l10 4v7c0 6-4 10-10 12-6-2-10-6-10-12v-7l10-4z" fill="#FFFFFF" opacity="0.9" />
      {/* Black Rook Enemy */}
      <path d="M11 8h4v4h4V8h4v4h4V8h4v6l-2 2v11H13V16l-2-2V8z" fill="#3F4247" stroke="#18181B" strokeWidth="1.8" />
      {/* Red Cause-and-Effect Attack Arrow */}
      <line x1="32" y1="18" x2="96" y2="18" stroke="#FFFFFF" strokeWidth="9" strokeLinecap="round" />
      <line x1="32" y1="18" x2="96" y2="18" stroke="#EF4444" strokeWidth="5.5" strokeLinecap="round" />
      <polygon points="112,18 92,9 92,27" fill="#EF4444" stroke="#FFFFFF" strokeWidth="1.5" />
    </g>
  </svg>
);

const MixModeFallbackArt: React.FC = () => (
  <svg viewBox="0 0 240 140" className="w-full h-full" aria-hidden="true">
    <defs>
      <linearGradient id="mixCardBg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#1E293B" />
        <stop offset="100%" stopColor="#0F172A" />
      </linearGradient>
    </defs>
    <rect width="240" height="140" rx="16" fill="url(#mixCardBg)" />
    {/* Subtle chess grid corners */}
    <g opacity="0.18">
      <rect x="14" y="14" width="24" height="24" fill="#94A3B8" rx="4" />
      <rect x="38" y="38" width="24" height="24" fill="#94A3B8" rx="4" />
      <rect x="178" y="78" width="24" height="24" fill="#94A3B8" rx="4" />
      <rect x="202" y="102" width="24" height="24" fill="#94A3B8" rx="4" />
    </g>
    {/* Three interleaved puzzle tiles with mystery question mark */}
    <g transform="translate(30, 26)">
      <rect x="0" y="12" width="54" height="66" rx="12" fill="#334155" stroke="#F59E0B" strokeWidth="2.5" />
      <path d="M18 54h18v5H18zM20 49l2-14h10l2 14zM22 30h10v4H22z" fill="#FDE68A" />
      <rect x="63" y="0" width="56" height="78" rx="14" fill="#0F766E" stroke="#34D399" strokeWidth="3" />
      <text x="91" y="51" textAnchor="middle" fill="#FFFFFF" fontSize="36" fontWeight="900">؟</text>
      <rect x="128" y="12" width="54" height="66" rx="12" fill="#334155" stroke="#38BDF8" strokeWidth="2.5" />
      <circle cx="155" cy="36" r="10" fill="#BAE6FD" />
      <path d="M143 58c2-9 6-13 12-13s10 4 12 13h-24z" fill="#BAE6FD" />
    </g>
  </svg>
);

const BodyguardFallbackArt: React.FC = () => (
  <svg viewBox="0 0 240 140" className="w-full h-full" aria-hidden="true">
    <defs>
      <linearGradient id="bgGuardBg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#ECFDF5" />
        <stop offset="100%" stopColor="#D1FAE5" />
      </linearGradient>
    </defs>
    <rect width="240" height="140" rx="16" fill="url(#bgGuardBg)" />
    {/* Mini 3x3 board preview */}
    <g transform="translate(45, 16)">
      {[0, 1, 2].map((r) =>
        [0, 1, 2].map((c) => (
          <rect
            key={`${r}-${c}`}
            x={c * 50}
            y={r * 36}
            width="50"
            height="36"
            rx="4"
            fill={(r + c) % 2 === 0 ? '#DEE3E6' : '#8CA2AD'}
            stroke="#FFFFFF"
            strokeWidth="1.5"
          />
        ))
      )}
      {/* Endangered White Friend with emerald shield glow */}
      <circle cx="125" cy="18" r="15" fill="#10B981" opacity="0.25" stroke="#10B981" strokeWidth="2.5" />
      <circle cx="125" cy="14" r="6" fill="#FFFFFF" stroke="#1F2937" strokeWidth="1.8" />
      <path d="M117 28c1-5 4-7 8-7s7 2 8 7h-16z" fill="#FFFFFF" stroke="#1F2937" strokeWidth="1.8" />
      {/* Bodyguard White Rook at bottom-left */}
      <path d="M16 78h4v3h3v-3h4v3h3v-3h4v6l-2 2v11H18V86l-2-2v-6z" fill="#FFFFFF" stroke="#1F2937" strokeWidth="1.8" />
      {/* Crisp Green Protection Arrow + Shield */}
      <line x1="38" y1="84" x2="104" y2="31" stroke="#FFFFFF" strokeWidth="9" strokeLinecap="round" />
      <line x1="38" y1="84" x2="104" y2="31" stroke="#10B981" strokeWidth="5.5" strokeLinecap="round" />
      <polygon points="114,23 95,27 104,39" fill="#10B981" stroke="#FFFFFF" strokeWidth="1.5" />
      <circle cx="72" cy="56" r="11" fill="#059669" stroke="#FFFFFF" strokeWidth="2.5" />
      <path d="M72 49l6 3v4c0 4-2.5 6.5-6 8-3.5-1.5-6-4-6-8v-4l6-3z" fill="#FFFFFF" />
    </g>
  </svg>
);

export const MiniGamesHub: React.FC<MiniGamesHubProps> = ({
  progress,
  settings,
  onToggleSound,
  onActiveGameChange,
  onStartMixMode,
  onAwardMiniGameGems,
  onMiniGameSkillOutcome,
  onDrillSolved,
  onDrillAttemptTelemetry,
  onSessionTime,
}) => {
  const [activeGame, setActiveGame] = useState<ActiveMiniGameId>(null);
  const mixAccess = getMixModeAccess(
    progress.learnLevels,
    settings.unlockAllLevels
  );

  useEffect(() => {
    onActiveGameChange(activeGame !== null);
    return () => {
      onActiveGameChange(false);
    };
  }, [activeGame, onActiveGameChange]);

  const handleCloseGame = () => {
    voicePlayer.stop();
    setActiveGame(null);
  };

  if (activeGame === 'value_scale') {
    return (
      <ValueScaleGame
        soundEnabled={settings.soundEnabled}
        voiceCoachEnabled={settings.voiceCoachEnabled}
        onToggleSound={onToggleSound}
        onAwardGems={onAwardMiniGameGems}
        onRoundOutcome={(firstTry) => onMiniGameSkillOutcome?.('scale', firstTry)}
        onBack={handleCloseGame}
      />
    );
  }

  if (activeGame === 'safe_squares') {
    return (
      <SafeSquaresGame
        soundEnabled={settings.soundEnabled}
        voiceCoachEnabled={settings.voiceCoachEnabled}
        onToggleSound={onToggleSound}
        onAwardGems={onAwardMiniGameGems}
        onRoundOutcome={(firstTry) => onMiniGameSkillOutcome?.('safe_capture', firstTry)}
        onBack={handleCloseGame}
      />
    );
  }

  if (activeGame === 'bodyguard') {
    return (
      <BodyguardGame
        soundEnabled={settings.soundEnabled}
        voiceCoachEnabled={settings.voiceCoachEnabled}
        onToggleSound={onToggleSound}
        onAwardGems={onAwardMiniGameGems}
        onRoundOutcome={(firstTry) => onMiniGameSkillOutcome?.('safe_capture', firstTry)}
        onBack={handleCloseGame}
      />
    );
  }

  if (activeGame === 'quick_drill') {
    return (
      <QuickDrillArena
        progress={progress}
        settings={settings}
        onToggleSound={onToggleSound}
        onDrillSolved={onDrillSolved}
        onDrillAttemptTelemetry={onDrillAttemptTelemetry}
        onSessionTime={onSessionTime}
        onBackToHub={handleCloseGame}
      />
    );
  }

  return (
    <div
      data-testid="minigames-hub"
      className="w-full max-w-3xl mx-auto px-4 pt-5 pb-28 space-y-5"
    >
      {/* Hub Hero Header */}
      <div className="rounded-3xl bg-gradient-to-l from-amber-50 via-white to-sky-50 border-2 border-amber-200/80 shadow-sm p-5 flex items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-black text-amber-700 bg-amber-100 px-3 py-1 rounded-full">
            <Sparkles className="w-3.5 h-3.5" />
            <span>ألعاب الذكاء والمنطق</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900">
            اختر لعبتك الذكية يا أنس!
          </h1>
          <p className="text-sm font-bold text-slate-600">
            تدرب على الحساب الذهني، كشف المربعات الآمنة، والتحديات السريعة.
          </p>
        </div>
        <div className="hidden sm:flex flex-col items-center justify-center w-20 h-20 rounded-2xl bg-amber-100/80 border border-amber-200 text-amber-700 shrink-0">
          <Flame className="w-8 h-8 text-orange-500 fill-orange-400" />
          <span className="text-xs font-black mt-0.5">{progress.bestDrillStreak} أفضل</span>
        </div>
      </div>

      {/* Mini-Games Cards Grid (2x2 Signature Deduction & Math Pack) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* 1. Zero-Spoiler Mix Mode ("التحدي المختلط") */}
        <button
          type="button"
          data-testid="open-minigame-mix-btn"
          data-unlocked={mixAccess.isUnlocked ? 'true' : 'false'}
          disabled={!mixAccess.isUnlocked}
          onClick={() => {
            if (!mixAccess.isUnlocked) return;
            soundEngine.playSelect();
            onStartMixMode(mixAccess.unlockedRanks);
          }}
          className={`group text-right rounded-3xl bg-white border-2 shadow-md overflow-hidden flex flex-col transition-all ${
            mixAccess.isUnlocked
              ? 'border-slate-300 hover:border-emerald-500 hover:shadow-lg active:scale-[0.99] cursor-pointer'
              : 'border-slate-200 opacity-85 cursor-not-allowed'
          }`}
        >
          <div className="w-full h-36 bg-slate-900 p-2.5 flex items-center justify-center overflow-hidden relative">
            <IllustratedAsset
              src="/images/minigames/mix_mode.webp"
              alt="التحدي المختلط"
              testId="minigame-mix-art"
              className="w-full h-full rounded-2xl overflow-hidden flex items-center justify-center"
              imgClassName="w-full h-full object-cover rounded-2xl"
              fallbackSvg={<MixModeFallbackArt />}
            />
            {!mixAccess.isUnlocked && (
              <div className="absolute inset-0 bg-slate-950/55 flex items-center justify-center">
                <div className="w-12 h-12 rounded-2xl bg-slate-900/90 border border-white/20 flex items-center justify-center text-amber-300 shadow-lg">
                  <Lock className="w-6 h-6" />
                </div>
              </div>
            )}
          </div>
          <div className="p-4 flex-1 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-lg font-black text-slate-900">
                  <Shuffle className="w-5 h-5 text-emerald-700" />
                  <span>التحدي المختلط</span>
                </span>
                <span className="text-xs font-bold text-slate-500 tabular-nums">
                  {mixAccess.isUnlocked
                    ? `8 مراحل · ${mixAccess.unlockedRanks.length} رتب`
                    : 'مقفل'}
                </span>
              </div>
              <p className="text-xs font-bold text-slate-600 leading-relaxed">
                {mixAccess.isUnlocked
                  ? '8 تحديات متنوّعة بدون تلميحات أو عنوان للمهارة لتعتمد على تحليلك الذكي!'
                  : 'أكمل الرتبة الأولى أو فعّل «فتح الكل» في بوابة الأب لفتح التحدي المختلط.'}
              </p>
            </div>
            <div
              className={`w-full h-11 rounded-2xl font-black text-sm flex items-center justify-center gap-2 border-b-4 ${
                mixAccess.isUnlocked
                  ? 'bg-slate-900 group-hover:bg-emerald-700 text-white border-slate-950'
                  : 'bg-slate-200 text-slate-500 border-slate-300'
              }`}
            >
              {mixAccess.isUnlocked ? (
                <>
                  <Play className="w-4 h-4 fill-white" />
                  <span>ابدأ التحدي المختلط</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  <span>مقفل حالياً</span>
                </>
              )}
            </div>
          </div>
        </button>

        {/* 2. Bodyguard Defense Mini-Game ("حماية الصديق") */}
        <button
          type="button"
          data-testid="open-minigame-bodyguard-btn"
          onClick={() => {
            soundEngine.playSelect();
            setActiveGame('bodyguard');
          }}
          className="group text-right rounded-3xl bg-white border-2 border-emerald-200 hover:border-emerald-400 shadow-md hover:shadow-lg overflow-hidden flex flex-col transition-all active:scale-[0.99]"
        >
          <div className="w-full h-36 bg-emerald-50 p-2.5 flex items-center justify-center overflow-hidden">
            <IllustratedAsset
              src="/images/minigames/bodyguard.webp"
              alt="حماية الصديق"
              testId="minigame-bodyguard-art"
              className="w-full h-full rounded-2xl overflow-hidden flex items-center justify-center"
              imgClassName="w-full h-full object-cover rounded-2xl"
              fallbackSvg={<BodyguardFallbackArt />}
            />
          </div>
          <div className="p-4 flex-1 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-lg font-black text-slate-900">
                  <Shield className="w-5 h-5 text-emerald-600" />
                  <span>حماية الصديق</span>
                </span>
                <span className="text-xs font-bold text-emerald-700">
                  دفاع · 6×6 و 8×8
                </span>
              </div>
              <p className="text-xs font-bold text-slate-600 leading-relaxed">
                حرّك الحارس إلى مربع آمن يحمي قطعتك المهدّدة واصنع سهم الدرع الأخضر!
              </p>
            </div>
            <div className="w-full h-11 rounded-2xl bg-emerald-600 group-hover:bg-emerald-500 text-white font-black text-sm flex items-center justify-center gap-2 border-b-4 border-emerald-800">
              <Play className="w-4 h-4 fill-white" />
              <span>ابدأ حماية الصديق</span>
            </div>
          </div>
        </button>

        {/* 3. Piece Value Scale ("ميزان القطع") */}
        <button
          type="button"
          data-testid="open-minigame-scale-btn"
          onClick={() => {
            soundEngine.playSelect();
            setActiveGame('value_scale');
          }}
          className="group text-right rounded-3xl bg-white border-2 border-amber-200 hover:border-amber-400 shadow-md hover:shadow-lg overflow-hidden flex flex-col transition-all active:scale-[0.99]"
        >
          <div className="w-full h-36 bg-amber-50 p-2.5 flex items-center justify-center overflow-hidden">
            <IllustratedAsset
              src="/images/minigames/value_scale.webp"
              alt="ميزان القطع"
              testId="minigame-scale-art"
              className="w-full h-full rounded-2xl overflow-hidden flex items-center justify-center"
              imgClassName="w-full h-full object-cover rounded-2xl"
              fallbackSvg={<ValueScaleFallbackArt />}
            />
          </div>
          <div className="p-4 flex-1 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-lg font-black text-slate-900">
                  <Scale className="w-5 h-5 text-amber-600" />
                  <span>ميزان القطع</span>
                </span>
                <span className="text-[11px] font-black text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-lg">
                  رياضيات • 3 مستويات
                </span>
              </div>
              <p className="text-xs font-bold text-slate-600 leading-relaxed">
                قارن مجموع قيم القطع في الكفتين واكتشف الأثقل أو المتساوي!
              </p>
            </div>
            <div className="w-full h-11 rounded-2xl bg-[#81B64C] group-hover:bg-[#73A640] text-white font-black text-sm flex items-center justify-center gap-2 border-b-4 border-[#5B8731]">
              <Play className="w-4 h-4 fill-white" />
              <span>ابدأ ميزان القطع</span>
            </div>
          </div>
        </button>

        {/* 2. Safe Squares Radar ("المربع الآمن") */}
        <button
          type="button"
          data-testid="open-minigame-safe-btn"
          onClick={() => {
            soundEngine.playSelect();
            setActiveGame('safe_squares');
          }}
          className="group text-right rounded-3xl bg-white border-2 border-sky-200 hover:border-sky-400 shadow-md hover:shadow-lg overflow-hidden flex flex-col transition-all active:scale-[0.99]"
        >
          <div className="w-full h-36 bg-sky-50 p-2.5 flex items-center justify-center overflow-hidden">
            <IllustratedAsset
              src="/images/minigames/safe_squares.webp"
              alt="المربع الآمن"
              testId="minigame-safe-art"
              className="w-full h-full rounded-2xl overflow-hidden flex items-center justify-center"
              imgClassName="w-full h-full object-cover rounded-2xl"
              fallbackSvg={<SafeSquaresFallbackArt />}
            />
          </div>
          <div className="p-4 flex-1 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-lg font-black text-slate-900">
                  <ShieldCheck className="w-5 h-5 text-sky-600" />
                  <span>المربع الآمن</span>
                </span>
                <span className="text-[11px] font-black text-sky-800 bg-sky-100 px-2.5 py-0.5 rounded-lg">
                  منطق • رادار الأمان
                </span>
              </div>
              <p className="text-xs font-bold text-slate-600 leading-relaxed">
                اكشف كل المربعات الآمنة البعيدة عن هجوم قطع الخصم السوداء!
              </p>
            </div>
            <div className="w-full h-11 rounded-2xl bg-sky-600 group-hover:bg-sky-500 text-white font-black text-sm flex items-center justify-center gap-2 border-b-4 border-sky-800">
              <Play className="w-4 h-4 fill-white" />
              <span>ابدأ رادار الأمان</span>
            </div>
          </div>
        </button>
      </div>

      {/* 3. Classic Quick Drill Card ("تحدي سريع") */}
      <button
        type="button"
        data-testid="open-minigame-quick-btn"
        onClick={() => {
          soundEngine.playSelect();
          setActiveGame('quick_drill');
        }}
        className="w-full text-right rounded-3xl bg-white border-2 border-emerald-200 hover:border-emerald-400 shadow-sm hover:shadow-md p-4 flex items-center justify-between gap-4 transition-all active:scale-[0.99]"
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
            <Zap className="w-7 h-7 fill-emerald-500/25" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-black text-slate-900">تحدي التكتيك السريع</h2>
              <span className="text-[11px] font-black text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-lg">
                سلسلة: {progress.drillStreak} • محلولة: {progress.totalDrillsSolved}
              </span>
            </div>
            <p className="text-xs font-bold text-slate-600 mt-0.5">
              ألغاز خاطفة لتدريب العين على الالتقاط والحماية بسهم الخطر الأحمر.
            </p>
          </div>
        </div>
        <div className="h-11 px-4 rounded-2xl bg-[#81B64C] text-white font-black text-sm flex items-center gap-1.5 border-b-4 border-[#5B8731] shrink-0">
          <Play className="w-4 h-4 fill-white" />
          <span>العب</span>
        </div>
      </button>
    </div>
  );
};
