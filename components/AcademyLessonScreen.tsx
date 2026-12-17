'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type PieceSymbol, type Square } from 'chess.js';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Lightbulb,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Star,
  Volume2,
} from 'lucide-react';
import {
  getAcademyRankById,
  resolveDrillAudioKey,
  type AcademyDrill,
  type AcademyLesson,
} from '@/src/data/curriculum';
import { getPraiseAudioKey, type AudioKey } from '@/src/data/audioManifest';
import { generateProceduralSession } from '@/src/engine/proceduralDrills';
import {
  applyOpponentReply,
  evaluateAcademyDrillMove,
  getActiveDrillDangerSquares,
  getActiveDrillGoalSquares,
  getActiveDrillHintMove,
} from '@/lib/academy-evaluator';
import { soundEngine } from '@/lib/sound-effects';
import { voicePlayer } from '@/src/utils/voicePlayer';
import { ChessBoard } from './ChessBoard';
import { ChessPieceSvg } from './ChessPieces';

interface AcademyLessonScreenProps {
  lesson: AcademyLesson;
  hasNextLesson: boolean;
  showCoordinates: boolean;
  visionHelperEnabled: boolean;
  voiceCoachEnabled: boolean;
  onLessonCompleted: (
    lesson: AcademyLesson,
    starsEarned: number,
    gemsEarned: number,
    mistakes: number
  ) => void;
  onNextLesson: () => void;
  onBackToMap: () => void;
}

const PROCEDURAL_PIECE_CHOICES: Array<{ piece: PieceSymbol; labelAr: string }> = [
  { piece: 'r', labelAr: 'القلعة' },
  { piece: 'b', labelAr: 'الفيل' },
  { piece: 'q', labelAr: 'الوزير' },
  { piece: 'k', labelAr: 'الملك' },
  { piece: 'n', labelAr: 'الحصان' },
  { piece: 'p', labelAr: 'البيدق' },
];

export const AcademyLessonScreen: React.FC<AcademyLessonScreenProps> = ({
  lesson,
  hasNextLesson,
  showCoordinates,
  visionHelperEnabled,
  voiceCoachEnabled,
  onLessonCompleted,
  onNextLesson,
  onBackToMap,
}) => {
  const rankMeta = useMemo(() => getAcademyRankById(lesson.rankId), [lesson.rankId]);

  const [sessionSeed, setSessionSeed] = useState<number>(1);
  const [selectedProceduralPiece, setSelectedProceduralPiece] = useState<PieceSymbol>(
    lesson.focusPiece ?? 'r'
  );

  const activeDrills: AcademyDrill[] = useMemo(() => {
    if (lesson.proceduralMode) {
      const generated = generateProceduralSession({
        mode: lesson.proceduralMode,
        seed: sessionSeed,
        count: 5,
        selectedPiece: selectedProceduralPiece,
      });
      return generated.length > 0 ? generated : lesson.drills;
    }
    return lesson.drills;
  }, [lesson.drills, lesson.proceduralMode, sessionSeed, selectedProceduralPiece]);

  const totalDrills = activeDrills.length;

  const [drillIdx, setDrillIdx] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);
  const [currentFen, setCurrentFen] = useState<string>(() => activeDrills[0].fen);
  const [previewFen, setPreviewFen] = useState<string | null>(null);
  const [lastMove, setLastMove] = useState<{ from: Square; to: Square } | null>(null);
  const [suboptimalSquare, setSuboptimalSquare] = useState<Square | null>(null);
  const [suboptimalMessage, setSuboptimalMessage] = useState<string | null>(null);
  const [attackArrow, setAttackArrow] = useState<{ from: Square; to: Square } | null>(null);
  const [dangerAttackers, setDangerAttackers] = useState<Square[]>([]);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: Square; to: Square } | null>(
    null
  );
  const [drillSolvedFlash, setDrillSolvedFlash] = useState(false);
  const [lessonCompleted, setLessonCompleted] = useState(false);

  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);
  const [consecutiveMistakes, setConsecutiveMistakes] = useState(0);
  const [totalMistakes, setTotalMistakes] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [shakingSquare, setShakingSquare] = useState<Square | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const timersRef = useRef<number[]>([]);
  const completedReportedRef = useRef(false);

  const clearTimers = useCallback(() => {
    for (const t of timersRef.current) {
      window.clearTimeout(t);
    }
    timersRef.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    return () => {
      clearTimers();
      voicePlayer.stop();
    };
  }, [clearTimers]);

  const currentDrill: AcademyDrill = activeDrills[drillIdx % totalDrills];
  const currentAudioKey: AudioKey = useMemo(
    () => resolveDrillAudioKey(currentDrill, lesson.id),
    [currentDrill, lesson.id]
  );

  // Auto-play pre-generated Arabic instruction clip when moving to a new drill
  useEffect(() => {
    if (!voiceCoachEnabled || lessonCompleted) return;
    const t = window.setTimeout(() => {
      voicePlayer.play(currentAudioKey);
    }, 180);
    return () => {
      window.clearTimeout(t);
      voicePlayer.stop();
    };
  }, [currentDrill.id, currentAudioKey, voiceCoachEnabled, lessonCompleted]);

  const activeGoalSquares = useMemo(
    () => getActiveDrillGoalSquares(currentDrill, stepIndex),
    [currentDrill, stepIndex]
  );

  const activeDangerSquares = useMemo(
    () => getActiveDrillDangerSquares(currentDrill, stepIndex),
    [currentDrill, stepIndex]
  );

  const hintMove = useMemo(
    () => getActiveDrillHintMove(currentDrill, stepIndex),
    [currentDrill, stepIndex]
  );

  const hintsDisabled = Boolean(currentDrill.disableHints);
  const showLegalDots =
    !hintsDisabled &&
    (Boolean(currentDrill.showLegalDotsByDefault) || hintLevel > 0 || consecutiveMistakes >= 2);

  const displayedFen = previewFen ?? currentFen;

  const loadDrillListAtIndex = useCallback(
    (drillsList: AcademyDrill[], nextIdx: number) => {
      clearTimers();
      const targetDrill = drillsList[nextIdx % drillsList.length];
      setDrillIdx(nextIdx);
      setStepIndex(0);
      setCurrentFen(targetDrill.fen);
      setPreviewFen(null);
      setLastMove(null);
      setSuboptimalSquare(null);
      setSuboptimalMessage(null);
      setAttackArrow(null);
      setDangerAttackers([]);
      setPendingPromotion(null);
      setDrillSolvedFlash(false);
      setHintLevel(0);
      setConsecutiveMistakes(0);
      setShakingSquare(null);
      setIsBusy(false);
    },
    [clearTimers]
  );

  const handleRestartCurrentDrill = () => {
    soundEngine.playSelect();
    loadDrillListAtIndex(activeDrills, drillIdx);
  };

  const handleRestartLesson = () => {
    soundEngine.playSelect();
    completedReportedRef.current = false;
    setLessonCompleted(false);
    setTotalMistakes(0);
    setHintsUsed(0);
    loadDrillListAtIndex(activeDrills, 0);
  };

  const handleNewProceduralSession = (nextPiece?: PieceSymbol) => {
    if (!lesson.proceduralMode) return;
    soundEngine.playSelect();
    const nextSeed = sessionSeed + 1;
    const pieceToUse = nextPiece ?? selectedProceduralPiece;
    const nextDrills = generateProceduralSession({
      mode: lesson.proceduralMode,
      seed: nextSeed,
      count: 5,
      selectedPiece: pieceToUse,
    });
    if (nextPiece) setSelectedProceduralPiece(nextPiece);
    setSessionSeed(nextSeed);
    completedReportedRef.current = false;
    setLessonCompleted(false);
    setTotalMistakes(0);
    setHintsUsed(0);
    if (nextDrills.length > 0) {
      loadDrillListAtIndex(nextDrills, 0);
    }
  };

  const handleManualHint = () => {
    if (hintsDisabled) return;
    soundEngine.playSelect();
    const nextLevel: 1 | 2 = hintLevel === 0 ? 1 : 2;
    setHintLevel(nextLevel);
    setHintsUsed((h) => h + 1);
    if (voiceCoachEnabled) {
      voicePlayer.play('hint_prompt', true);
    }
  };

  const executeEvaluatedMove = (
    from: Square,
    to: Square,
    promotionChoice?: 'q' | 'r' | 'b' | 'n'
  ) => {
    const evalResult = evaluateAcademyDrillMove(
      currentDrill,
      currentFen,
      stepIndex,
      from,
      to,
      promotionChoice
    );

    if (evalResult.outcome === 'illegal') {
      soundEngine.playError();
      setShakingSquare(from);
      schedule(() => setShakingSquare(null), 320);
      return;
    }

    if (evalResult.outcome === 'suboptimal') {
      setIsBusy(true);
      setPreviewFen(evalResult.previewFen);
      setLastMove({ from, to });
      setSuboptimalSquare(to);
      setSuboptimalMessage(evalResult.feedbackAr);
      setAttackArrow(evalResult.dangerArrow ?? null);
      setDangerAttackers(evalResult.dangerAttackers ?? []);
      setTotalMistakes((m) => m + 1);
      setConsecutiveMistakes((c) => c + 1);

      soundEngine.playHmm();
      if (voiceCoachEnabled) {
        const isStalemate = new Chess(evalResult.previewFen).isStalemate();
        const retryKey: AudioKey = isStalemate
          ? 'retry_stalemate'
          : evalResult.dangerArrow
          ? 'retry_danger'
          : evalResult.feedbackAr.includes('أثمن')
          ? 'retry_suboptimal'
          : 'retry_better';
        voicePlayer.play(retryKey);
      }

      schedule(() => {
        setPreviewFen(null);
        setLastMove(null);
        setSuboptimalSquare(null);
        setAttackArrow(null);
        setDangerAttackers([]);
        setIsBusy(false);
      }, evalResult.dangerArrow ? 1350 : 1150);
      return;
    }

    // ==================== BEST MOVE ====================
    setSuboptimalMessage(null);
    setSuboptimalSquare(null);
    setAttackArrow(null);
    setDangerAttackers([]);
    setPendingPromotion(null);
    setConsecutiveMistakes(0);
    setHintLevel(0);
    setCurrentFen(evalResult.afterPlayerFen);
    setLastMove({ from, to });

    if (evalResult.isCheck) {
      soundEngine.playCheck();
    } else if (evalResult.isCapture) {
      soundEngine.playCapture();
    } else {
      soundEngine.playMove();
    }

    if (!evalResult.completedDrill) {
      setIsBusy(true);
      if (voiceCoachEnabled) {
        voicePlayer.play('step_good');
      }
      schedule(() => {
        if (evalResult.opponentReply) {
          const afterReplyFen = applyOpponentReply(
            evalResult.afterPlayerFen,
            evalResult.opponentReply
          );
          setCurrentFen(afterReplyFen);
          setLastMove({
            from: evalResult.opponentReply.from,
            to: evalResult.opponentReply.to,
          });
          soundEngine.playMove();
        }
        setStepIndex(evalResult.nextStepIndex);
        setIsBusy(false);
      }, 360);
      return;
    }

    // Drill completed!
    setIsBusy(true);
    setDrillSolvedFlash(true);
    soundEngine.playStar();

    const isLastDrill = drillIdx + 1 >= totalDrills;
    if (!isLastDrill) {
      if (voiceCoachEnabled) {
        voicePlayer.play(getPraiseAudioKey(drillIdx));
      }
      schedule(() => {
        loadDrillListAtIndex(activeDrills, drillIdx + 1);
      }, 700);
      return;
    }

    // Entire 5-drill lesson/session completed! Show inline seamless completion card (no modal)
    schedule(() => {
      setDrillSolvedFlash(false);
      setLessonCompleted(true);
      setIsBusy(false);
      if (!completedReportedRef.current) {
        completedReportedRef.current = true;
        const stars = totalMistakes === 0 && hintsUsed <= 1 ? 3 : totalMistakes <= 3 ? 2 : 1;
        const gems = 8 + stars * 3;
        soundEngine.playVictory();
        if (voiceCoachEnabled) {
          voicePlayer.play(lesson.order === 6 ? 'rank_complete' : 'lesson_complete');
        }
        onLessonCompleted(lesson, stars, gems, totalMistakes);
      }
    }, 650);
  };

  const handleMoveAttempt = (from: Square, to: Square) => {
    if (isBusy || lessonCompleted || pendingPromotion) return;
    voicePlayer.stop();

    // If this drill uses the visual Pawn Promotion picker, pause on 8th rank so child picks Queen or Rook!
    if (currentDrill.requirePromotionPicker && to[1] === '8') {
      const sim = new Chess(currentFen);
      const movingPiece = sim.get(from);
      if (movingPiece && movingPiece.type === 'p' && movingPiece.color === 'w') {
        const legal = sim
          .moves({ square: from, verbose: true })
          .some((m) => m.to === to && Boolean(m.promotion));
        if (legal) {
          soundEngine.playSelect();
          setPendingPromotion({ from, to });
          return;
        }
      }
    }

    executeEvaluatedMove(from, to);
  };

  const handleSelectPromotion = (promoPiece: 'q' | 'r') => {
    if (!pendingPromotion) return;
    const { from, to } = pendingPromotion;
    setPendingPromotion(null);
    executeEvaluatedMove(from, to, promoPiece);
  };

  const earnedStars = useMemo(() => {
    return totalMistakes === 0 && hintsUsed <= 1 ? 3 : totalMistakes <= 3 ? 2 : 1;
  }, [totalMistakes, hintsUsed]);

  const progressPercent = lessonCompleted
    ? 100
    : Math.round(((drillIdx + (drillSolvedFlash ? 1 : 0)) / totalDrills) * 100);

  return (
    <div
      data-testid="academy-lesson-screen"
      className={`${
        lessonCompleted
          ? 'min-h-[calc(100dvh-3.5rem)] pb-28 pt-3'
          : 'h-[calc(100dvh-7.5rem)] overflow-y-auto overflow-x-clip [-webkit-overflow-scrolling:touch] py-1.5 sm:py-2.5'
      } px-2.5 sm:px-6 bg-gradient-to-b from-[#ECFDF5] via-[#E6F9EE] to-[#D7F5E5] flex flex-col`}
    >
      <div className="max-w-3xl w-full mx-auto flex-1 min-h-0 flex flex-col gap-1.5 sm:gap-2">
        {/* Seamless Top Bar: Back, Progress Bar (1/5..5/5), Optional Hint, Restart */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              voicePlayer.stop();
              onBackToMap();
            }}
            aria-label="العودة للخريطة"
            className="min-h-[44px] px-3 rounded-2xl bg-white/95 border-2 border-emerald-200 border-b-4 hover:bg-white active:translate-y-0.5 text-emerald-950 font-extrabold text-sm flex items-center gap-1.5 shrink-0 transition-all"
          >
            <ArrowRight className="w-4 h-4" />
            <span className="hidden sm:inline">رجوع</span>
          </button>

          {/* Lesson Title & Drill Progress Bar */}
          <div className="flex-1 min-w-0 flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-emerald-950 px-1">
              <span className="truncate">
                {rankMeta?.titleAr} · {lesson.order}. {lesson.titleAr}
              </span>
              <span
                dir="ltr"
                data-testid="drill-progress-counter"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-600 text-white text-xs font-extrabold tabular-nums shrink-0"
              >
                {`${Math.min(drillIdx + 1, totalDrills)}/${totalDrills}`}
              </span>
            </div>

            <div
              role="progressbar"
              aria-valuenow={progressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-3.5 w-full rounded-full bg-white/90 border border-emerald-300 overflow-hidden p-0.5"
            >
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${Math.max(8, progressPercent)}%` }}
              />
            </div>
          </div>

          {/* Hint Button (hidden when disableHints is true, e.g., Checkmate Mastery) */}
          {!lessonCompleted && !hintsDisabled && (
            <button
              type="button"
              data-testid="academy-hint-btn"
              onClick={handleManualHint}
              aria-label="تلميح"
              className={`min-h-[44px] min-w-[44px] rounded-2xl border-2 border-b-4 flex items-center justify-center shrink-0 transition-all ${
                hintLevel > 0
                  ? 'bg-amber-300 border-amber-500 text-amber-950'
                  : 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-700 active:translate-y-0.5'
              }`}
            >
              <Lightbulb className="w-5 h-5" />
            </button>
          )}

          {/* Restart Drill Button */}
          {!lessonCompleted && (
            <button
              type="button"
              data-testid="academy-restart-btn"
              onClick={handleRestartCurrentDrill}
              aria-label="إعادة التدريب"
              className="min-h-[44px] min-w-[44px] rounded-2xl bg-white/95 hover:bg-white border-2 border-emerald-200 border-b-4 active:translate-y-0.5 text-emerald-900 flex items-center justify-center shrink-0 transition-all"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Rank 6 Star Hunt Piece Selector Bar (child picks any piece for fresh 5-drill procedural session) */}
        {!lessonCompleted && lesson.proceduralMode === 'star_hunt' && (
          <div
            data-testid="procedural-piece-picker"
            className="rounded-2xl bg-white/95 border-2 border-emerald-200 p-1.5 flex items-center justify-center gap-1.5 flex-wrap shadow-xs"
          >
            {PROCEDURAL_PIECE_CHOICES.map(({ piece, labelAr }) => {
              const active = selectedProceduralPiece === piece;
              return (
                <button
                  key={piece}
                  type="button"
                  data-testid={`procedural-piece-${piece}`}
                  onClick={() => handleNewProceduralSession(piece)}
                  className={`min-h-[40px] px-2.5 py-1 rounded-xl border-2 font-extrabold text-xs flex items-center gap-1.5 transition-all ${
                    active
                      ? 'bg-emerald-600 border-emerald-700 text-white shadow-xs'
                      : 'bg-emerald-50/70 hover:bg-emerald-100 border-emerald-200 text-emerald-950'
                  }`}
                >
                  <span className="w-5 h-5 inline-block shrink-0">
                    <ChessPieceSvg type={piece} color="w" />
                  </span>
                  <span>{labelAr}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Inline Seamless Instruction, Visual Promotion Picker & Evaluator Feedback (No Modals!) */}
        {!lessonCompleted && (
          <div className="space-y-2">
            <div className="rounded-2xl bg-white/95 border-2 border-emerald-300 px-3.5 py-2.5 shadow-xs flex items-center justify-between gap-2.5">
              <button
                type="button"
                data-testid="academy-speak-btn"
                onClick={() => voicePlayer.play(currentAudioKey, true)}
                aria-label="استمع لتعليمات التدريب"
                className="min-h-[44px] min-w-[44px] rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0 transition-colors"
              >
                <Volume2 className="w-5 h-5" />
              </button>

              <div className="flex-1 text-right min-w-0">
                <p className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug">
                  {currentDrill.instructionAr}
                </p>
                {!hintsDisabled && hintLevel > 0 && currentDrill.hintAr && (
                  <p className="text-xs sm:text-sm font-bold text-amber-800 mt-1">
                    {currentDrill.hintAr}
                  </p>
                )}
              </div>

              {lesson.proceduralMode && (
                <button
                  type="button"
                  data-testid="procedural-shuffle-btn"
                  onClick={() => handleNewProceduralSession()}
                  aria-label="جلسة جديدة عشوائية"
                  className="min-h-[40px] px-3 rounded-xl bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-950 font-extrabold text-xs flex items-center gap-1 shrink-0 transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">جديد</span>
                </button>
              )}
            </div>

            {/* Clean Inline Pawn Promotion Visual Picker (Queen / Rook — No Modal!) */}
            {pendingPromotion && (
              <div
                data-testid="promotion-picker"
                className="rounded-2xl bg-amber-50 border-2 border-amber-400 px-4 py-3 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3"
              >
                <p className="text-sm sm:text-base font-extrabold text-amber-950">
                  اختر القطعة الجديدة لترقية البيدق:
                </p>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    data-testid="promo-pick-q"
                    onClick={() => handleSelectPromotion('q')}
                    className="min-h-[52px] px-4 py-1.5 rounded-2xl bg-white hover:bg-emerald-50 border-2 border-emerald-400 border-b-4 active:translate-y-0.5 flex items-center gap-2 font-extrabold text-slate-900 transition-all"
                  >
                    <span className="w-9 h-9 inline-block">
                      <ChessPieceSvg type="q" color="w" />
                    </span>
                    <span>الوزير</span>
                  </button>
                  <button
                    type="button"
                    data-testid="promo-pick-r"
                    onClick={() => handleSelectPromotion('r')}
                    className="min-h-[52px] px-4 py-1.5 rounded-2xl bg-white hover:bg-sky-50 border-2 border-sky-400 border-b-4 active:translate-y-0.5 flex items-center gap-2 font-extrabold text-slate-900 transition-all"
                  >
                    <span className="w-9 h-9 inline-block">
                      <ChessPieceSvg type="r" color="w" />
                    </span>
                    <span>القلعة</span>
                  </button>
                </div>
              </div>
            )}

            {/* Suboptimal Legal Move Feedback Banner (inline, gentle, no modal!) */}
            {suboptimalMessage && (
              <div
                role="status"
                data-testid="suboptimal-feedback-banner"
                className="rounded-2xl bg-amber-100 border-2 border-amber-500 px-3.5 py-2 flex items-center gap-2 text-amber-950 shadow-xs"
              >
                <Sparkles className="w-4 h-4 text-amber-700 shrink-0" />
                <p className="text-xs sm:text-sm font-extrabold leading-snug">{suboptimalMessage}</p>
              </div>
            )}

            {/* Calm inline solved checkmark between drills */}
            {drillSolvedFlash && (
              <motion.div
                role="status"
                data-testid="drill-solved-banner"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                className="rounded-2xl bg-emerald-600 text-white px-4 py-2 flex items-center justify-center gap-2 font-extrabold text-sm shadow-xs"
              >
                <CheckCircle2 className="w-5 h-5 text-amber-300" />
                <span>أحسنت! نقلة رائعة!</span>
              </motion.div>
            )}
          </div>
        )}

        {/* Inline Seamless Lesson Completion Card (No Modals!) */}
        {lessonCompleted ? (
          <motion.section
            data-testid="academy-lesson-complete"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl bg-white/95 border-2 border-emerald-400 shadow-md p-6 sm:p-8 text-center space-y-5 my-2"
          >
            <div className="flex items-center justify-center gap-2" aria-label={`${earnedStars} نجوم`}>
              {[1, 2, 3].map((idx) => (
                <motion.div
                  key={idx}
                  initial={{ scale: 0.5, opacity: 0 }}
                  animate={{ scale: idx <= earnedStars ? 1.08 : 0.85, opacity: 1 }}
                  transition={{ delay: idx * 0.1, type: 'spring', stiffness: 320 }}
                >
                  <Star
                    className={`w-12 h-12 ${
                      idx <= earnedStars
                        ? 'text-amber-400 fill-amber-400 drop-shadow-xs'
                        : 'text-slate-200 fill-slate-100'
                    }`}
                  />
                </motion.div>
              ))}
            </div>

            <div className="space-y-1">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-emerald-950">
                أحسنت يا بطل!
              </h2>
              <p className="text-sm sm:text-base font-bold text-emerald-800">
                أكملت «{lesson.titleAr}» بنجاح!
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 max-w-md mx-auto">
              {lesson.proceduralMode ? (
                <button
                  type="button"
                  data-testid="procedural-new-session-btn"
                  onClick={() => handleNewProceduralSession()}
                  className="flex-1 min-h-[52px] px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:translate-y-0.5 text-white font-extrabold text-base border-b-4 border-emerald-800 flex items-center justify-center gap-2 transition-all"
                >
                  <RefreshCw className="w-5 h-5" />
                  <span>جلسة جديدة (5 تدريبات)</span>
                </button>
              ) : (
                hasNextLesson && (
                  <button
                    type="button"
                    data-testid="academy-next-lesson-btn"
                    onClick={onNextLesson}
                    className="flex-1 min-h-[52px] px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:translate-y-0.5 text-white font-extrabold text-base border-b-4 border-emerald-800 flex items-center justify-center gap-2 transition-all"
                  >
                    <span>الدرس التالي</span>
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                )
              )}

              <button
                type="button"
                onClick={handleRestartLesson}
                className="min-h-[52px] px-5 rounded-2xl bg-slate-100 hover:bg-slate-200 border-b-4 border-slate-300 active:translate-y-0.5 text-slate-800 font-extrabold text-sm transition-all"
              >
                إعادة
              </button>

              <button
                type="button"
                onClick={onBackToMap}
                className="min-h-[52px] px-5 rounded-2xl bg-amber-100 hover:bg-amber-200 border-b-4 border-amber-300 active:translate-y-0.5 text-amber-950 font-extrabold text-sm transition-all"
              >
                الأكاديمية
              </button>
            </div>
          </motion.section>
        ) : (
          /* Full-width 8x8 Interactive Chessboard centered inside remaining 100dvh space */
          <div className="flex-1 min-h-0 flex items-center justify-center">
            <ChessBoard
              fen={displayedFen}
              playerColor="w"
              interactive={!isBusy && !pendingPromotion}
              showCoordinates={showCoordinates}
              visionHelperEnabled={visionHelperEnabled && showLegalDots}
              showLegalDots={showLegalDots}
              lastMove={lastMove}
              goalSquares={activeGoalSquares}
              dangerSquares={activeDangerSquares}
              suboptimalSquare={suboptimalSquare}
              attackArrow={attackArrow}
              blunderAttackerSquares={dangerAttackers}
              hintFromSquare={!hintsDisabled && hintLevel >= 1 ? hintMove?.from ?? null : null}
              hintToSquare={!hintsDisabled && hintLevel >= 2 ? hintMove?.to ?? null : null}
              shakingSquare={shakingSquare}
              onPieceSelect={() => soundEngine.playSelect()}
              onMoveAttempt={handleMoveAttempt}
            />
          </div>
        )}
      </div>
    </div>
  );
};
