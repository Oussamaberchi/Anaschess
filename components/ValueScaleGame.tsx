'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Equal,
  Eye,
  EyeOff,
  Gem,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ChessPieceSvg } from './ChessPieces';
import { CoachSpeechSlot, type CoachBubbleTone } from './CoachSpeechSlot';
import {
  SCALE_LEVELS,
  SCALE_PIECE_LABELS_AR,
  SCALE_PIECE_VALUES,
  evaluateScaleChoice,
  generateScaleRound,
  type ScaleAnswer,
  type ScaleLevel,
  type ScalePieceType,
} from '@/src/engine/valueScaleGame';
import { soundEngine } from '@/lib/sound-effects';
import { voicePlayer } from '@/src/utils/voicePlayer';
import type { AudioKey } from '@/src/data/audioManifest';

interface ValueScaleGameProps {
  soundEnabled: boolean;
  voiceCoachEnabled: boolean;
  onToggleSound: () => void;
  onAwardGems: (gems: number) => void;
  onRoundOutcome?: (firstTry: boolean) => void;
  onBack: () => void;
}

const PiecePanCluster: React.FC<{
  pieces: ScalePieceType[];
  showNumbers: boolean;
}> = ({ pieces, showNumbers }) => {
  const isCompact = pieces.length >= 4;
  return (
    <div className="flex flex-wrap items-center justify-center gap-1 sm:gap-1.5 px-1">
      {pieces.map((piece, idx) => (
        <div
          key={`${piece}-${idx}`}
          title={SCALE_PIECE_LABELS_AR[piece]}
          className="relative flex flex-col items-center justify-center"
        >
          <div
            className={`${
              isCompact ? 'w-9 h-9 sm:w-11 sm:h-11' : 'w-12 h-12 sm:w-14 sm:h-14'
            } drop-shadow-[0_3px_5px_rgba(0,0,0,0.45)]`}
          >
            <ChessPieceSvg type={piece} color="w" />
          </div>
          {showNumbers && (
            <span
              data-testid="scale-piece-value-badge"
              className="mt-0.5 min-w-[20px] h-5 px-1 rounded-md bg-[#FBBF24] text-[#262421] text-[11px] font-black leading-none flex items-center justify-center shadow"
            >
              {SCALE_PIECE_VALUES[piece]}
            </span>
          )}
        </div>
      ))}
    </div>
  );
};

export const ValueScaleGame: React.FC<ValueScaleGameProps> = ({
  soundEnabled,
  voiceCoachEnabled,
  onToggleSound,
  onAwardGems,
  onRoundOutcome,
  onBack,
}) => {
  const [level, setLevel] = useState<ScaleLevel>(1);
  const [roundIndex, setRoundIndex] = useState(0);
  const [showNumbers, setShowNumbers] = useState(true);
  const [solvedCount, setSolvedCount] = useState(0);
  const [isSolved, setIsSolved] = useState(false);
  const [wrongChoice, setWrongChoice] = useState<ScaleAnswer | null>(null);
  const [roundHadMistake, setRoundHadMistake] = useState(false);
  const [selectedCorrect, setSelectedCorrect] = useState<ScaleAnswer | null>(null);

  const [coachTitle, setCoachTitle] = useState<string | null>('ميزان القطع');
  const [coachText, setCoachText] = useState<string>(
    'أي كفة أثقل يا أنس؟ اضغط على الكفة الأثقل أو متساويان!'
  );
  const [coachTone, setCoachTone] = useState<CoachBubbleTone>('neutral');
  const [lastAudioKey, setLastAudioKey] = useState<AudioKey>('minigame_scale_intro');

  const wrongTimerRef = useRef<number | null>(null);

  const round = useMemo(
    () => generateScaleRound(level, roundIndex, 108),
    [level, roundIndex]
  );

  // Play intro voice once on entry
  useEffect(() => {
    if (voiceCoachEnabled) {
      voicePlayer.play('minigame_scale_intro', true);
    }
    return () => {
      voicePlayer.stop();
      if (wrongTimerRef.current) window.clearTimeout(wrongTimerRef.current);
    };
  }, [voiceCoachEnabled]);

  const handleReplayVoice = useCallback(() => {
    soundEngine.playSelect();
    voicePlayer.play(lastAudioKey, true);
  }, [lastAudioKey]);

  const resetRoundUi = useCallback((nextLevel: ScaleLevel, nextIndex: number) => {
    if (wrongTimerRef.current) window.clearTimeout(wrongTimerRef.current);
    setLevel(nextLevel);
    setRoundIndex(nextIndex);
    setIsSolved(false);
    setWrongChoice(null);
    setRoundHadMistake(false);
    setSelectedCorrect(null);
    setCoachTitle('ميزان القطع');
    setCoachText('أي كفة أثقل يا أنس؟ اضغط على الكفة الأثقل أو متساويان!');
    setCoachTone('neutral');
    setLastAudioKey('minigame_scale_intro');
  }, []);

  const handleSelectAnswer = useCallback(
    (choice: ScaleAnswer) => {
      if (isSolved) return;

      const result = evaluateScaleChoice(round, choice);
      setLastAudioKey(result.audioKey);

      if (result.isCorrect) {
        setIsSolved(true);
        setWrongChoice(null);
        setSelectedCorrect(choice);
        setSolvedCount((c) => c + 1);
        setCoachTitle(result.feedbackTitleAr);
        setCoachText(result.feedbackTextAr);
        setCoachTone('success');
        soundEngine.playVictory();
        if (voiceCoachEnabled) {
          voicePlayer.play(result.audioKey, true);
        }
        onRoundOutcome?.(!roundHadMistake);
        onAwardGems(3);
      } else {
        setWrongChoice(choice);
        setRoundHadMistake(true);
        setCoachTitle(result.feedbackTitleAr);
        setCoachText(result.feedbackTextAr);
        setCoachTone('warning');
        soundEngine.playHmm();
        if (voiceCoachEnabled) {
          voicePlayer.play(result.audioKey, true);
        }
        if (wrongTimerRef.current) window.clearTimeout(wrongTimerRef.current);
        wrongTimerRef.current = window.setTimeout(() => {
          setWrongChoice(null);
        }, 700);
      }
    },
    [isSolved, round, roundHadMistake, voiceCoachEnabled, onRoundOutcome, onAwardGems]
  );

  // Physical scale beam tilt angle (in degrees):
  // Left pan heavier -> beam tilts down on left (-11deg)
  // Right pan heavier -> beam tilts down on right (+11deg)
  // Equal or unanswered -> 0deg
  const beamRotationDeg = isSolved
    ? round.correctAnswer === 'left'
      ? -11
      : round.correctAnswer === 'right'
      ? 11
      : 0
    : wrongChoice === 'left'
    ? -4
    : wrongChoice === 'right'
    ? 4
    : 0;

  return (
    <div
      data-testid="value-scale-game"
      className="h-[100dvh] w-full overflow-hidden flex flex-col justify-between bg-[#262421] text-white select-none"
    >
      {/* 1. FIXED TOP BAR (h-12) */}
      <header className="h-12 shrink-0 w-full max-w-[560px] mx-auto px-2.5 flex items-center justify-between gap-1.5 border-b border-white/10">
        <button
          type="button"
          data-testid="scale-back-btn"
          onClick={() => {
            soundEngine.playSelect();
            voicePlayer.stop();
            onBack();
          }}
          aria-label="العودة للألعاب"
          className="h-9 px-2.5 rounded-xl bg-[#383531] hover:bg-[#46423D] text-white text-xs font-extrabold flex items-center gap-1 transition-colors"
        >
          <ArrowRight className="w-4 h-4" />
          <span>الألعاب</span>
        </button>

        {/* Progressive Level Pills (1 / 2 / 3) */}
        <div className="flex items-center gap-1 bg-[#1D1B19] p-1 rounded-xl border border-white/10">
          {SCALE_LEVELS.map((lvl) => {
            const active = level === lvl.level;
            return (
              <button
                key={lvl.level}
                type="button"
                data-testid={`scale-level-${lvl.level}`}
                onClick={() => {
                  soundEngine.playSelect();
                  resetRoundUi(lvl.level, 0);
                }}
                className={`h-7 px-2 sm:px-2.5 rounded-lg text-[11px] font-black transition-all ${
                  active
                    ? 'bg-[#81B64C] text-white shadow'
                    : 'text-[#BABABA] hover:text-white'
                }`}
              >
                {lvl.level === 1 ? 'م1' : lvl.level === 2 ? 'م2' : 'م3'}
              </button>
            );
          })}
        </div>

        {/* Show Numbers Toggle ("إظهار الأرقام") + Sound */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-testid="scale-toggle-numbers-btn"
            aria-pressed={showNumbers}
            onClick={() => {
              soundEngine.playSelect();
              setShowNumbers((prev) => !prev);
            }}
            className={`h-9 px-2.5 rounded-xl text-[11px] font-black flex items-center gap-1 border transition-all ${
              showNumbers
                ? 'bg-amber-400/20 border-amber-400/50 text-amber-200'
                : 'bg-[#383531] border-white/10 text-[#BABABA]'
            }`}
          >
            {showNumbers ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span className="sm:hidden">أرقام</span>
            <span className="hidden sm:inline">إظهار الأرقام</span>
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'كتم الصوت' : 'تفعيل الصوت'}
            className="w-9 h-9 rounded-xl bg-[#383531] hover:bg-[#46423D] flex items-center justify-center text-white"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-rose-400" />}
          </button>
        </div>
      </header>

      {/* 2. FIXED COACH SPEECH SLOT (h-[84px] shrink-0) */}
      <CoachSpeechSlot
        title={coachTitle}
        text={coachText}
        tone={coachTone}
        onReplayVoice={handleReplayVoice}
        speakButtonTestId="scale-speak-btn"
        stepBadge={`جولة ${roundIndex + 1} • ${SCALE_LEVELS[level - 1].shortAr}`}
      />

      {/* 3. INTERACTIVE BALANCE SCALE STAGE */}
      <section className="flex-1 min-h-0 w-full max-w-[520px] mx-auto px-3 flex flex-col items-center justify-center gap-3">
        {/* Scale Frame (LTR inside so Left Pan is always left and Right Pan is always right, matching math equation) */}
        <div
          dir="ltr"
          className="relative w-full max-w-[460px] h-[246px] sm:h-[268px] flex flex-col items-center justify-start pt-5"
        >
          {/* Sturdy Center Fulcrum Stand positioned cleanly behind the beam pivot */}
          <div className="absolute top-[26px] bottom-2 left-1/2 -translate-x-1/2 flex flex-col items-center justify-end pointer-events-none z-0">
            <div className="w-3.5 flex-1 bg-gradient-to-b from-[#B45309] to-[#78350F] rounded-t-md shadow-inner" />
            <div className="w-28 h-5 rounded-t-xl bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#92400E] border-b-4 border-[#451A03] shadow-lg" />
          </div>

          {/* Animated Pivoting Beam + Hanging Pans Anchored Cleanly Below Beam Ends */}
          <motion.div
            data-testid="scale-beam"
            animate={{ rotate: beamRotationDeg }}
            transition={{ type: 'spring', stiffness: 170, damping: 16 }}
            className="relative w-[58%] sm:w-[66%] h-3 rounded-full bg-gradient-to-r from-[#D97706] via-[#FBBF24] to-[#D97706] shadow-[0_4px_12px_rgba(0,0,0,0.45)] z-10"
          >
            {/* Center Pivot Pin */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#FEF3C7] border-4 border-[#B45309] shadow-md z-20" />

            {/* LEFT HANGING PAN (anchored at left end of beam, hanging downward) */}
            <div className="absolute top-1.5 left-0 -translate-x-1/2">
              <motion.div
                animate={{ rotate: -beamRotationDeg }}
                transition={{ type: 'spring', stiffness: 170, damping: 16 }}
                className="flex flex-col items-center origin-top"
              >
                {/* Pivot Ring + Hanging Chain */}
                <div className="w-2.5 h-2.5 rounded-full bg-amber-200 border-2 border-amber-700 -mt-1" />
                <div className="w-0.5 h-8 sm:h-10 bg-amber-300/90" />
                <button
                  type="button"
                  data-testid="scale-pan-left"
                  disabled={isSolved}
                  onClick={() => handleSelectAnswer('left')}
                  aria-label="اختيار الكفة اليسرى كأثقل"
                  className={`relative w-[138px] sm:w-[164px] min-h-[112px] sm:min-h-[124px] rounded-2xl border-b-4 px-2 py-2.5 flex flex-col items-center justify-center transition-all active:scale-95 ${
                    isSolved && selectedCorrect === 'left'
                      ? 'bg-[#81B64C]/25 border-[#81B64C] ring-2 ring-[#81B64C]'
                      : isSolved && round.correctAnswer === 'equal'
                      ? 'bg-sky-500/20 border-sky-400 ring-2 ring-sky-400'
                      : wrongChoice === 'left'
                      ? 'bg-rose-500/25 border-rose-500 ring-2 ring-rose-400'
                      : 'bg-[#36332F] hover:bg-[#413D38] border-[#1B1917] shadow-[0_8px_20px_rgba(0,0,0,0.35)]'
                  }`}
                >
                  <PiecePanCluster pieces={round.leftPieces} showNumbers={showNumbers} />
                  {isSolved && (
                    <span className="mt-1 text-xs font-black text-amber-300">
                      = {round.leftSum}
                    </span>
                  )}
                </button>
              </motion.div>
            </div>

            {/* RIGHT HANGING PAN (anchored at right end of beam, hanging downward) */}
            <div className="absolute top-1.5 right-0 translate-x-1/2">
              <motion.div
                animate={{ rotate: -beamRotationDeg }}
                transition={{ type: 'spring', stiffness: 170, damping: 16 }}
                className="flex flex-col items-center origin-top"
              >
                {/* Pivot Ring + Hanging Chain */}
                <div className="w-2.5 h-2.5 rounded-full bg-amber-200 border-2 border-amber-700 -mt-1" />
                <div className="w-0.5 h-8 sm:h-10 bg-amber-300/90" />
                <button
                  type="button"
                  data-testid="scale-pan-right"
                  disabled={isSolved}
                  onClick={() => handleSelectAnswer('right')}
                  aria-label="اختيار الكفة اليمنى كأثقل"
                  className={`relative w-[138px] sm:w-[164px] min-h-[112px] sm:min-h-[124px] rounded-2xl border-b-4 px-2 py-2.5 flex flex-col items-center justify-center transition-all active:scale-95 ${
                    isSolved && selectedCorrect === 'right'
                      ? 'bg-[#81B64C]/25 border-[#81B64C] ring-2 ring-[#81B64C]'
                      : isSolved && round.correctAnswer === 'equal'
                      ? 'bg-sky-500/20 border-sky-400 ring-2 ring-sky-400'
                      : wrongChoice === 'right'
                      ? 'bg-rose-500/25 border-rose-500 ring-2 ring-rose-400'
                      : 'bg-[#36332F] hover:bg-[#413D38] border-[#1B1917] shadow-[0_8px_20px_rgba(0,0,0,0.35)]'
                  }`}
                >
                  <PiecePanCluster pieces={round.rightPieces} showNumbers={showNumbers} />
                  {isSolved && (
                    <span className="mt-1 text-xs font-black text-amber-300">
                      = {round.rightSum}
                    </span>
                  )}
                </button>
              </motion.div>
            </div>
          </motion.div>
        </div>

        {/* Tactile "متساويان (=)" Button */}
        <button
          type="button"
          data-testid="scale-equal-btn"
          disabled={isSolved}
          onClick={() => handleSelectAnswer('equal')}
          className={`h-12 px-7 rounded-2xl font-black text-base flex items-center justify-center gap-2 border-b-4 transition-all active:scale-95 ${
            isSolved && round.correctAnswer === 'equal'
              ? 'bg-[#81B64C] border-[#5B8731] text-white shadow-lg'
              : wrongChoice === 'equal'
              ? 'bg-rose-600 border-rose-800 text-white'
              : 'bg-[#3D3A36] hover:bg-[#4C4843] border-[#22201D] text-amber-200'
          }`}
        >
          <Equal className="w-5 h-5" />
          <span>متساويان (=)</span>
        </button>

        {/* Fixed-Height Visual Math Equation Proof Bar (Zero Layout Shift) */}
        <div className="h-12 shrink-0 w-full max-w-[460px] rounded-2xl bg-[#1E1C1A] border border-white/10 px-3 flex items-center justify-center">
          {isSolved ? (
            <div
              dir="ltr"
              data-testid="scale-equation-proof"
              className="flex items-center justify-center gap-2.5 text-base sm:text-lg font-black tracking-wide"
            >
              <span className="text-sky-300">{round.leftExpression}</span>
              <span className="w-8 h-8 rounded-xl bg-[#81B64C] text-white flex items-center justify-center text-lg shadow">
                {round.operatorSymbol}
              </span>
              <span className="text-amber-300">{round.rightExpression}</span>
            </div>
          ) : showNumbers ? (
            <div
              dir="rtl"
              data-testid="scale-legend-bar"
              className="flex items-center justify-center gap-2 sm:gap-3 text-[11px] sm:text-xs font-extrabold text-[#C9C6C2] flex-wrap"
            >
              <span>البيدق 1</span>
              <span>•</span>
              <span>الحصان 3</span>
              <span>•</span>
              <span>الفيل 3</span>
              <span>•</span>
              <span>القلعة 5</span>
              <span>•</span>
              <span>الوزير 9</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-300">
              <Sparkles className="w-4 h-4" />
              <span>وضع الحساب الذهني مفعل — احسب القيمة بعقلك يا أنس!</span>
            </div>
          )}
        </div>
      </section>

      {/* 4. FIXED BOTTOM ACTION DOCK (h-[84px]) */}
      <footer className="h-[84px] shrink-0 w-full max-w-[520px] mx-auto px-3 pb-3 pt-1.5 flex items-center justify-between gap-2.5">
        <div className="h-12 px-3.5 rounded-2xl bg-[#34312D] border border-white/10 flex items-center gap-2 shrink-0">
          <Gem className="w-4 h-4 text-sky-400" />
          <span className="text-sm font-black text-white">{solvedCount}</span>
          <span className="text-[11px] font-bold text-[#BABABA]">محلولة</span>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.playSelect();
            resetRoundUi(level, roundIndex + 1);
          }}
          aria-label="تبديل المسألة"
          className="h-12 w-12 rounded-2xl bg-[#383531] hover:bg-[#47433E] border-b-4 border-[#1F1D1B] flex items-center justify-center text-[#D6D3CF] active:scale-95 transition-all shrink-0"
        >
          <RotateCcw className="w-5 h-5" />
        </button>

        <button
          type="button"
          data-testid="scale-next-btn"
          disabled={!isSolved}
          onClick={() => {
            soundEngine.playSelect();
            resetRoundUi(level, roundIndex + 1);
          }}
          className={`flex-1 h-12 rounded-2xl font-black text-base flex items-center justify-center gap-2 border-b-4 transition-all active:scale-95 ${
            isSolved
              ? 'bg-[#81B64C] hover:bg-[#8EC258] border-[#5B8731] text-white shadow-lg'
              : 'bg-[#34312D] border-[#1F1D1B] text-[#7D7974] cursor-not-allowed'
          }`}
        >
          <span>التالي</span>
          <ArrowLeft className="w-5 h-5" />
        </button>
      </footer>
    </div>
  );
};
