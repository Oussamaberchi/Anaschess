'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Lightbulb,
  Play,
  RotateCcw,
  Star,
  Undo2,
  Volume2,
} from 'lucide-react';
import {
  type GridPos,
  type LearnRuntimeState,
  type LearnStage,
  applyLearnMove,
  createInitialLearnState,
  isLearnDeadEnd,
} from '@/lib/learn-engine';
import { LEARN_CHAPTERS } from '@/lib/learn-curriculum';
import { PIECE_STORIES } from '@/lib/piece-stories';
import { soundEngine } from '@/lib/sound-effects';
import { getPieceInstructionAudioKey } from '@/src/data/audioManifest';
import { voicePlayer } from '@/src/utils/voicePlayer';
import { ChessPieceSvg } from './ChessPieces';
import { LearnBoard } from './LearnBoard';
import { PromotionModal } from './PromotionModal';

interface LearnLessonScreenProps {
  stage: LearnStage;
  hasNextStage: boolean;
  showCoordinates: boolean;
  voiceCoachEnabled: boolean;
  skipStoryIntro?: boolean;
  onStageCompleted: (
    stage: LearnStage,
    starsEarned: number,
    gemsEarned: number,
    movesUsed: number
  ) => void;
  onNextStage: () => void;
  onBackToMap: () => void;
}

export const LearnLessonScreen: React.FC<LearnLessonScreenProps> = ({
  stage,
  hasNextStage,
  showCoordinates,
  voiceCoachEnabled,
  skipStoryIntro = false,
  onStageCompleted,
  onNextStage,
  onBackToMap,
}) => {
  const [showStoryIntro, setShowStoryIntro] = useState(
    () => stage.stageNumber === 1 && !skipStoryIntro
  );
  const [state, setState] = useState<LearnRuntimeState>(() => createInitialLearnState(stage));
  const [history, setHistory] = useState<LearnRuntimeState[]>([]);
  const [consecutiveWrong, setConsecutiveWrong] = useState(0);
  const [totalWrong, setTotalWrong] = useState(0);
  const [hintActive, setHintActive] = useState(false);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [shaking, setShaking] = useState(false);
  const [lastMoveFrom, setLastMoveFrom] = useState<GridPos | null>(null);
  const [collectedPos, setCollectedPos] = useState<GridPos | null>(null);
  const [pendingPromotionTarget, setPendingPromotionTarget] = useState<GridPos | null>(null);
  const [earnedStars, setEarnedStars] = useState<number | null>(null);

  const chapterMeta = useMemo(
    () => LEARN_CHAPTERS.find((c) => c.piece === stage.piece),
    [stage.piece]
  );
  const story = PIECE_STORIES[stage.piece];

  // Stop voice only when leaving the screen completely
  useEffect(() => {
    return () => {
      voicePlayer.stop();
    };
  }, []);

  // Auto-play pre-generated Arabic instruction clip for pre-reader 5-year-olds
  const stageAudioKey = getPieceInstructionAudioKey(stage.piece);
  useEffect(() => {
    if (!voiceCoachEnabled || state.completed) return;
    voicePlayer.play(stageAudioKey);
  }, [voiceCoachEnabled, showStoryIntro, stageAudioKey, state.completed]);

  const targetMetrics = useMemo(() => {
    const total =
      stage.stars.length +
      stage.enemies.filter((e) => e.isTarget).length +
      (stage.goalMode === 'king-escape' || stage.goalMode === 'pawn-promote' ? 1 : 0);

    if (total <= 0) return { total: 1, done: state.completed ? 1 : 0, percent: state.completed ? 100 : 8 };

    const remaining =
      state.remainingStars.length +
      state.remainingEnemies.filter((e) => e.isTarget).length +
      ((stage.goalMode === 'king-escape' || stage.goalMode === 'pawn-promote') && !state.completed
        ? 1
        : 0);

    const done = state.completed ? total : Math.max(0, total - remaining);
    const percent = state.completed ? 100 : Math.max(8, Math.round((done / total) * 100));
    return { total, done, percent };
  }, [stage, state]);

  const deadEnd = useMemo(() => isLearnDeadEnd(stage, state), [stage, state]);

  const triggerShake = () => {
    setShaking(true);
    window.setTimeout(() => setShaking(false), 320);
  };

  const finalizeMove = (target: GridPos, promotedToQueen = false) => {
    const prevPos = state.playerPos;
    const result = applyLearnMove(stage, state, target, promotedToQueen);

    if (result.needsPromotion) {
      setPendingPromotionTarget(target);
      return;
    }

    if (!result.valid) {
      // Calm, balanced feedback: gentle horizontal shake + soft error thud (zero harsh text popups!)
      soundEngine.playError();
      triggerShake();
      const nextConsec = consecutiveWrong + 1;
      setConsecutiveWrong(nextConsec);
      setTotalWrong((w) => w + 1);

      // Fading scaffolding: show subtle valid square pulse ONLY after 2 consecutive wrong moves (unless Stage 7 Exam)
      if (!stage.hintsDisabled && nextConsec >= 2) {
        setHintActive(true);
        setHintsUsed((h) => h + 1);
      }
      return;
    }

    // Valid move! Push current state to undo stack
    setHistory((prev) => [...prev, state]);
    setConsecutiveWrong(0);
    if (!stage.showLegalDotsByDefault) {
      setHintActive(false);
    }

    if (result.capturedEnemy) {
      soundEngine.playCapture();
      setCollectedPos(target);
      window.setTimeout(() => setCollectedPos(null), 360);
    } else if (result.collectedStar) {
      soundEngine.playStar();
      setCollectedPos(target);
      window.setTimeout(() => setCollectedPos(null), 360);
    } else {
      soundEngine.playMove();
    }

    setLastMoveFrom(prevPos);
    setState(result.nextState);

    if (result.nextState.completed) {
      const withinPar = result.nextState.movesUsed <= stage.parMoves + 1;
      const stars =
        totalWrong === 0 && hintsUsed === 0 && withinPar
          ? 3
          : totalWrong <= 2 && hintsUsed <= 1
          ? 2
          : 1;
      const gems = stage.stageNumber === 7 ? 15 : stars === 3 ? 8 : 5;
      soundEngine.playVictory();
      if (voiceCoachEnabled) {
        voicePlayer.play('praise_1');
      }
      setEarnedStars(stars);
      onStageCompleted(stage, stars, gems, result.nextState.movesUsed);
    }
  };

  const handleUndo = () => {
    if (stage.hintsDisabled || history.length === 0 || state.completed) return;
    soundEngine.playSelect();
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setState(prev);
    setLastMoveFrom(null);
    setConsecutiveWrong(0);
  };

  const handleManualHint = () => {
    if (stage.hintsDisabled || state.completed) return;
    soundEngine.playSelect();
    setHintActive(true);
    setHintsUsed((h) => h + 1);
    if (stage.hintAr && voiceCoachEnabled) {
      voicePlayer.play('hint_prompt');
    }
  };

  const handleRestart = () => {
    soundEngine.playSelect();
    voicePlayer.stop();
    setState(createInitialLearnState(stage));
    setHistory([]);
    setConsecutiveWrong(0);
    setTotalWrong(0);
    setHintActive(false);
    setHintsUsed(0);
    setShaking(false);
    setLastMoveFrom(null);
    setCollectedPos(null);
    setPendingPromotionTarget(null);
    setEarnedStars(null);
  };

  // ==================== STAGE 1 PIECE STORY INTRO CARD ====================
  if (showStoryIntro) {
    return (
      <div className="min-h-[calc(100dvh-7.5rem)] pb-24 pt-4 px-3 sm:px-6 bg-gradient-to-b from-emerald-50 to-amber-50/40 flex items-start sm:items-center justify-center">
        <motion.div
          data-testid="piece-story-intro"
          initial={{ scale: 0.94, opacity: 0, y: 12 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="w-full max-w-lg rounded-3xl bg-white border-4 border-emerald-300 shadow-xl p-5 sm:p-7 text-center space-y-5"
        >
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                voicePlayer.stop();
                onBackToMap();
              }}
              className="min-h-[44px] px-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm flex items-center gap-1.5"
            >
              <ArrowRight className="w-4 h-4" />
              <span>رجوع</span>
            </button>

            <button
              type="button"
              data-testid="story-speak-btn"
              onClick={() => voicePlayer.play(stageAudioKey, true)}
              className="min-h-[44px] px-3.5 rounded-2xl bg-sky-50 hover:bg-sky-100 border-2 border-sky-300 text-sky-900 font-extrabold text-sm flex items-center gap-1.5"
            >
              <Volume2 className="w-4 h-4 text-sky-600" />
              <span>اسمع القصة</span>
            </button>
          </div>

          <div className="mx-auto w-28 h-28 rounded-3xl bg-emerald-50 border-4 border-emerald-200 p-3 flex items-center justify-center shadow-inner">
            <ChessPieceSvg type={stage.piece} color="w" />
          </div>

          <div className="space-y-1.5">
            <div className="text-sm font-extrabold text-emerald-700">
              تعرّف على صديقنا الجديد
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              {story.nameAr} — {story.nicknameAr}
            </h1>
            <p className="text-base font-bold text-slate-700 leading-relaxed pt-1">
              {story.shortRuleAr}
            </p>
            <div className="text-xs font-extrabold text-slate-500 pt-1">
              طريقة الحركة: {story.patternHintAr}
            </div>
          </div>

          <button
            type="button"
            data-testid="story-start-lesson-btn"
            onClick={() => {
              soundEngine.playSelect();
              setShowStoryIntro(false);
            }}
            className="w-full min-h-[56px] rounded-2xl bg-emerald-600 hover:bg-emerald-700 border-b-4 border-emerald-800 active:translate-y-0.5 text-white font-extrabold text-lg flex items-center justify-center gap-2.5 transition-all"
          >
            <Play className="w-5 h-5 fill-white" />
            <span>هيا نلعب!</span>
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100dvh-7.5rem)] pb-24 pt-2 sm:pt-3 px-3 sm:px-6 bg-gradient-to-b from-emerald-50 to-amber-50/30">
      <div className="max-w-3xl mx-auto flex flex-col gap-3">
        {/* Distraction-Free Top Bar: Back, Progress Bar + Visual Star Pips, Undo, Hint, Restart */}
        <div className="flex items-center gap-1.5 sm:gap-2.5">
          <button
            type="button"
            onClick={() => {
              voicePlayer.stop();
              onBackToMap();
            }}
            aria-label="العودة للخريطة"
            className="min-h-[44px] px-2.5 sm:px-3 rounded-2xl bg-white border-2 border-slate-200 border-b-4 hover:bg-slate-50 active:translate-y-0.5 text-slate-800 font-extrabold text-sm flex items-center gap-1.5 shrink-0 transition-all"
          >
            <ArrowRight className="w-4 h-4" />
            <span className="hidden sm:inline">رجوع</span>
          </button>

          {/* Sleek Horizontal Progress Bar with Kid-Friendly Visual Target Pips */}
          <div className="flex-1 flex flex-col gap-1 min-w-0">
            <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs font-extrabold text-emerald-900 px-1">
              <span className="truncate">
                {chapterMeta?.titleAr} · {stage.stageNumber}. {stage.titleAr}
              </span>
              <div
                className="flex items-center gap-0.5 shrink-0"
                data-testid="lesson-target-pips"
                aria-label={`تم إنجاز ${targetMetrics.done} من ${targetMetrics.total}`}
              >
                {Array.from({ length: Math.min(targetMetrics.total, 5) }).map((_, i) => (
                  <Star
                    key={i}
                    className={`w-3.5 h-3.5 ${
                      i < targetMetrics.done
                        ? 'text-amber-400 fill-amber-400'
                        : 'text-emerald-200 fill-emerald-100'
                    }`}
                  />
                ))}
              </div>
            </div>
            <div
              role="progressbar"
              aria-valuenow={targetMetrics.percent}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-3.5 w-full rounded-full bg-emerald-100 border border-emerald-200 overflow-hidden p-0.5"
            >
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${targetMetrics.percent}%` }}
              />
            </div>
          </div>

          {/* Undo 1 Step Button (Stages 1-6 only, great for 5-year-old mis-taps) */}
          {!stage.hintsDisabled && (
            <button
              type="button"
              data-testid="learn-undo-btn"
              disabled={history.length === 0 || state.completed}
              onClick={handleUndo}
              aria-label="تراجع خطوة"
              className={`min-h-[44px] min-w-[44px] rounded-2xl border-2 border-b-4 flex items-center justify-center shrink-0 transition-all ${
                history.length > 0 && !state.completed
                  ? 'bg-sky-50 hover:bg-sky-100 border-sky-300 text-sky-800 active:translate-y-0.5'
                  : 'bg-slate-50 border-slate-200 text-slate-300 cursor-not-allowed'
              }`}
            >
              <Undo2 className="w-4 h-4" />
            </button>
          )}

          {/* Hint Button (Hidden on Stage 7 Mastery Exam) */}
          {!stage.hintsDisabled && (
            <button
              type="button"
              data-testid="learn-hint-btn"
              onClick={handleManualHint}
              aria-label="تلميح"
              className={`min-h-[44px] min-w-[44px] rounded-2xl border-2 border-b-4 flex items-center justify-center transition-all shrink-0 ${
                hintActive
                  ? 'bg-amber-300 border-amber-500 text-amber-950'
                  : 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-700 active:translate-y-0.5'
              }`}
            >
              <Lightbulb className="w-5 h-5" />
            </button>
          )}

          {/* Restart Icon Button */}
          <button
            type="button"
            data-testid="learn-restart-btn"
            onClick={handleRestart}
            aria-label="إعادة المرحلة"
            className="min-h-[44px] min-w-[44px] rounded-2xl bg-white hover:bg-slate-50 border-2 border-slate-200 border-b-4 active:translate-y-0.5 text-slate-700 flex items-center justify-center shrink-0 transition-all"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        {/* Clean 1-Line Visual Instruction Card with Speaker Button for Pre-Readers */}
        <div className="rounded-2xl bg-white border-2 border-emerald-200 px-3.5 py-2.5 shadow-xs flex items-center justify-between gap-2.5">
          <button
            type="button"
            data-testid="lesson-speak-btn"
            onClick={() => voicePlayer.play(stageAudioKey, true)}
            aria-label="استمع لتعليمات المرحلة"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0 transition-colors"
          >
            <Volume2 className="w-5 h-5" />
          </button>

          <div className="flex-1 text-right">
            <p className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug">
              {stage.instructionAr}
            </p>
            {hintActive && stage.hintAr && (
              <p className="text-xs sm:text-sm font-bold text-amber-800 mt-1">
                {stage.hintAr}
              </p>
            )}
          </div>
        </div>

        {/* Soft Dead-End Helper Banner (if child trapped a Pawn or ran out of moves) */}
        {deadEnd && !state.completed && (
          <div
            role="status"
            data-testid="learn-deadend-banner"
            className="rounded-2xl bg-amber-50 border-2 border-amber-300 px-4 py-2.5 flex items-center justify-between gap-3"
          >
            <span className="text-xs sm:text-sm font-extrabold text-amber-950">
              الطريق مسدود هنا! لا بأس، يمكنك التراجع خطوة أو إعادة المحاولة.
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              {!stage.hintsDisabled && history.length > 0 && (
                <button
                  type="button"
                  onClick={handleUndo}
                  className="min-h-[40px] px-3 rounded-xl bg-white border border-amber-300 text-amber-950 font-extrabold text-xs"
                >
                  تراجع
                </button>
              )}
              <button
                type="button"
                onClick={handleRestart}
                className="min-h-[40px] px-3.5 rounded-xl bg-amber-400 hover:bg-amber-500 border-b-2 border-amber-600 text-slate-950 font-extrabold text-xs"
              >
                إعادة
              </button>
            </div>
          </div>
        )}

        {/* Centered Interactive Board */}
        <div className="py-1">
          <LearnBoard
            stage={stage}
            state={state}
            hintActive={hintActive}
            shaking={shaking}
            lastMoveFrom={lastMoveFrom}
            collectedPos={collectedPos}
            showCoordinates={showCoordinates}
            interactive={!state.completed && !pendingPromotionTarget}
            onPieceSelect={() => soundEngine.playSelect()}
            onAttemptMove={(pos) => finalizeMove(pos, false)}
          />
        </div>
      </div>

      {/* Pawn Promotion Modal (Stage 6 & 7) */}
      {pendingPromotionTarget && (
        <PromotionModal
          color="w"
          onSelect={(chosen) => {
            const target = pendingPromotionTarget;
            setPendingPromotionTarget(null);
            void chosen;
            finalizeMove(target, true);
          }}
          onCancel={() => setPendingPromotionTarget(null)}
        />
      )}

      {/* Sleek Compact Bottom Completion Sheet (Zero Noisy Confetti) */}
      {earnedStars !== null && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="إتمام الدرس"
          data-testid="learn-completion-sheet"
          initial={{ y: 120, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          className="fixed bottom-16 left-0 right-0 z-40 px-3 pb-3 pointer-events-none"
        >
          <div className="max-w-xl mx-auto rounded-3xl bg-white border-2 border-emerald-400 shadow-[0_-8px_30px_rgba(15,23,42,0.16)] p-4 sm:p-5 pointer-events-auto">
            <div className="flex items-center justify-between gap-3 mb-3">
              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-emerald-950">
                  أحسنت!
                </h2>
                <p className="text-xs sm:text-sm font-bold text-slate-600">
                  {stage.titleAr}
                </p>
              </div>

              {/* Clean Star Animation */}
              <div className="flex items-center gap-1.5" aria-label={`${earnedStars} نجوم`}>
                {[1, 2, 3].map((idx) => (
                  <motion.div
                    key={idx}
                    initial={{ scale: 0.4, opacity: 0 }}
                    animate={{ scale: idx <= earnedStars ? 1 : 0.85, opacity: 1 }}
                    transition={{ delay: idx * 0.1, type: 'spring', stiffness: 360 }}
                  >
                    <Star
                      className={`w-8 h-8 ${
                        idx <= earnedStars
                          ? 'text-amber-400 fill-amber-400 drop-shadow-xs'
                          : 'text-slate-200 fill-slate-100'
                      }`}
                    />
                  </motion.div>
                ))}
              </div>
            </div>

            {/* Mastery Badge Award on Stage 7 */}
            {stage.stageNumber === 7 && chapterMeta && (
              <div
                data-testid="mastery-badge-earned"
                className="mb-3 rounded-2xl bg-amber-50 border-2 border-amber-300 px-3.5 py-2 flex items-center gap-2.5 text-amber-950"
              >
                <Award className="w-6 h-6 text-amber-600 shrink-0" />
                <span className="text-sm font-extrabold">
                  حصلت على {chapterMeta.badgeTitleAr}!
                </span>
              </div>
            )}

            <div className="flex items-center gap-2.5">
              {hasNextStage ? (
                <button
                  type="button"
                  data-testid="learn-next-btn"
                  onClick={() => {
                    voicePlayer.stop();
                    onNextStage();
                  }}
                  className="flex-1 min-h-[50px] rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:translate-y-0.5 text-white font-extrabold text-base border-b-4 border-emerald-800 flex items-center justify-center gap-2 transition-all"
                >
                  <span>التالي</span>
                  <ArrowLeft className="w-5 h-5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    voicePlayer.stop();
                    onBackToMap();
                  }}
                  className="flex-1 min-h-[50px] rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:translate-y-0.5 text-white font-extrabold text-base border-b-4 border-emerald-800 flex items-center justify-center gap-2 transition-all"
                >
                  <span>العودة للخريطة</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleRestart}
                aria-label="إعادة"
                className="min-h-[50px] px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 border-b-4 border-slate-300 active:translate-y-0.5 text-slate-800 font-extrabold text-sm transition-all"
              >
                إعادة
              </button>
              <button
                type="button"
                onClick={() => {
                  voicePlayer.stop();
                  onBackToMap();
                }}
                className="min-h-[50px] px-4 rounded-2xl bg-amber-100 hover:bg-amber-200 border-b-4 border-amber-300 active:translate-y-0.5 text-amber-950 font-extrabold text-sm transition-all"
              >
                الخريطة
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
};
