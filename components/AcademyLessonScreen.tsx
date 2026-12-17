'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type PieceSymbol, type Square } from 'chess.js';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Crown,
  Heart,
  Lightbulb,
  Play,
  RefreshCw,
  RotateCcw,
  Star,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  getAcademyRankById,
  resolveDrillAudioKey,
  type AcademyDrill,
  type AcademyLesson,
} from '@/src/data/curriculum';
import {
  getBossIntroAudioKey,
  getLessonDemoAudioKey,
  getPraiseAudioKey,
  getRankVictoryAudioKey,
  type AudioKey,
} from '@/src/data/audioManifest';
import { generateProceduralSession } from '@/src/engine/proceduralDrills';
import {
  applyOpponentReply,
  evaluateAcademyDrillMove,
  getActiveDrillDangerSquares,
  getActiveDrillGoalSquares,
  getActiveDrillHintMove,
} from '@/lib/academy-evaluator';
import { computeSolveBadges } from '@/lib/board-badges';
import { soundEngine } from '@/lib/sound-effects';
import { voicePlayer } from '@/src/utils/voicePlayer';
import {
  inferSkillFromAcademy,
  type ChessSkillId,
} from '@/src/utils/learningStats';
import type { MixSkillRevealMeta } from '@/src/engine/mixModeEngine';
import { ChessBoard } from './ChessBoard';
import { ChessPieceSvg } from './ChessPieces';
import { CoachSpeechSlot, type CoachBubbleTone } from './CoachSpeechSlot';

interface AcademyLessonScreenProps {
  lesson: AcademyLesson;
  hasNextLesson: boolean;
  showCoordinates: boolean;
  visionHelperEnabled: boolean;
  voiceCoachEnabled: boolean;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onLessonCompleted: (
    lesson: AcademyLesson,
    starsEarned: number,
    gemsEarned: number,
    mistakes: number
  ) => void;
  onNextLesson: () => void;
  onBackToMap: () => void;
  /** Optional custom intro clip (e.g., srs_review_intro or focused_session_intro) */
  customIntroAudioKey?: AudioKey;
  /** Optional custom completion clip (e.g., srs_review_complete or mix_complete) */
  customCompleteAudioKey?: AudioKey;
  /** Skip Show-Then-Do Intro Demo (used for SRS Review, Focused Practice, & Mix Mode) */
  skipIntroDemo?: boolean;
  /** Zero-Spoiler Mix Mode skill reveal map keyed by drillId */
  mixRevealByDrillId?: Record<string, MixSkillRevealMeta>;
  /** Automatic skill & SRS telemetry callback fired whenever a drill is solved */
  onDrillOutcome?: (outcome: {
    drillId: string;
    skillId: ChessSkillId;
    firstTry: boolean;
    lessonId: string;
  }) => void;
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
  soundEnabled,
  onToggleSound,
  onLessonCompleted,
  onNextLesson,
  onBackToMap,
  customIntroAudioKey,
  customCompleteAudioKey,
  skipIntroDemo = false,
  mixRevealByDrillId,
  onDrillOutcome,
}) => {
  const rankMeta = useMemo(() => getAcademyRankById(lesson.rankId), [lesson.rankId]);
  const isBossLesson = Boolean(lesson.isBoss);
  const maxHearts = lesson.bossHearts ?? 3;

  const [sessionSeed, setSessionSeed] = useState<number>(1);
  const [selectedProceduralPiece, setSelectedProceduralPiece] = useState<PieceSymbol>(
    lesson.focusPiece ?? 'r'
  );
  const [showPiecePickerOverlay, setShowPiecePickerOverlay] = useState(false);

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
  const [solvedWasCheckmate, setSolvedWasCheckmate] = useState(false);
  const [lessonCompleted, setLessonCompleted] = useState(false);

  // Interactive 2.5s Show-Then-Do Intro Demo before Drill 1 (non-Boss regular lessons)
  const [introDemoActive, setIntroDemoActive] = useState<boolean>(
    () => !isBossLesson && !skipIntroDemo && !customIntroAudioKey
  );
  const [introDemoRunKey, setIntroDemoRunKey] = useState<number>(0);
  const customIntroPlayedRef = useRef(false);
  const drillMistakesRef = useRef(0);
  const drillHintsRef = useRef(0);
  const [introDemoFen, setIntroDemoFen] = useState<string | null>(null);

  // Boss Challenge 3-Heart state
  const [hearts, setHearts] = useState<number>(maxHearts);
  const [bossFailed, setBossFailed] = useState<boolean>(false);
  const [heartLostPulse, setHeartLostPulse] = useState<boolean>(false);

  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);
  const [consecutiveMistakes, setConsecutiveMistakes] = useState(0);
  const [totalMistakes, setTotalMistakes] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [shakingSquare, setShakingSquare] = useState<Square | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const timersRef = useRef<number[]>([]);
  const completedReportedRef = useRef(false);
  const isMountedRef = useRef(true);
  const transitionTokenRef = useRef(0);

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

  const waitBreathingPause = useCallback(
    (ms: number, token: number) =>
      new Promise<void>((resolve) => {
        if (transitionTokenRef.current !== token || !isMountedRef.current) {
          resolve();
          return;
        }
        schedule(() => resolve(), ms);
      }),
    [schedule]
  );

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      transitionTokenRef.current += 1;
      clearTimers();
      voicePlayer.stop();
    };
  }, [clearTimers]);

  const currentDrill: AcademyDrill = activeDrills[drillIdx % totalDrills];
  const currentAudioKey: AudioKey = useMemo(
    () => resolveDrillAudioKey(currentDrill, lesson.id),
    [currentDrill, lesson.id]
  );
  const introDemoAudioKey: AudioKey | null = useMemo(
    () => getLessonDemoAudioKey(lesson.id),
    [lesson.id]
  );
  const bossIntroPlayedRef = useRef(false);

  // Compute the animated demo move & post-move FEN for Drill 1 Show-Then-Do preview
  const introDemoMove = useMemo(() => {
    if (!introDemoActive || drillIdx !== 0) return null;
    return getActiveDrillHintMove(activeDrills[0], 0);
  }, [introDemoActive, drillIdx, activeDrills]);

  const introAfterMoveFen = useMemo(() => {
    if (!introDemoMove) return null;
    try {
      const sim = new Chess(activeDrills[0].fen);
      const piece = sim.get(introDemoMove.from);
      const promo =
        introDemoMove.promotion ??
        (piece?.type === 'p' && introDemoMove.to[1] === '8' ? 'q' : undefined);
      const mv = sim.move({
        from: introDemoMove.from,
        to: introDemoMove.to,
        promotion: promo,
      });
      return mv ? sim.fen() : null;
    } catch {
      return null;
    }
  }, [activeDrills, introDemoMove]);

  // Run the non-blocking 2.5-second animated intro preview on the live board
  useEffect(() => {
    if (!introDemoActive || !introAfterMoveFen) {
      return;
    }
    const moveTimer = window.setTimeout(() => {
      setIntroDemoFen(introAfterMoveFen);
    }, 850);
    const resetTimer = window.setTimeout(() => {
      setIntroDemoFen(null);
    }, 2400);
    return () => {
      window.clearTimeout(moveTimer);
      window.clearTimeout(resetTimer);
    };
  }, [introDemoActive, introDemoRunKey, introAfterMoveFen]);

  // Auto-play Lesson Intro Demo clip when Intro Demo starts
  useEffect(() => {
    if (!voiceCoachEnabled || !introDemoActive || !introDemoAudioKey || lessonCompleted || bossFailed) {
      return;
    }
    const t = window.setTimeout(() => {
      voicePlayer.play(introDemoAudioKey);
    }, 160);
    return () => {
      window.clearTimeout(t);
    };
  }, [
    introDemoActive,
    introDemoAudioKey,
    introDemoRunKey,
    voiceCoachEnabled,
    lessonCompleted,
    bossFailed,
  ]);

  // Auto-play pre-generated Arabic instruction clip (or custom SRS/Focused intro, or Boss intro)
  useEffect(() => {
    if (!voiceCoachEnabled || lessonCompleted || bossFailed || introDemoActive) return;
    let keyToPlay: AudioKey = currentAudioKey;
    let markCustomIntro = false;
    let markBossIntro = false;
    if (customIntroAudioKey && drillIdx === 0 && !customIntroPlayedRef.current) {
      keyToPlay = customIntroAudioKey;
      markCustomIntro = true;
    } else if (isBossLesson && drillIdx === 0 && !bossIntroPlayedRef.current) {
      keyToPlay = getBossIntroAudioKey(lesson.rankId);
      markBossIntro = true;
    }
    const t = window.setTimeout(() => {
      if (markCustomIntro) customIntroPlayedRef.current = true;
      if (markBossIntro) bossIntroPlayedRef.current = true;
      voicePlayer.play(keyToPlay);
    }, 180);
    return () => {
      window.clearTimeout(t);
    };
  }, [
    currentDrill.id,
    currentAudioKey,
    customIntroAudioKey,
    drillIdx,
    isBossLesson,
    lesson.rankId,
    voiceCoachEnabled,
    lessonCompleted,
    bossFailed,
    introDemoActive,
  ]);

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

  const hintsDisabled = Boolean(currentDrill.disableHints || isBossLesson);
  const showLegalDots =
    !introDemoActive &&
    !drillSolvedFlash &&
    !hintsDisabled &&
    (Boolean(currentDrill.showLegalDotsByDefault) || hintLevel > 0 || consecutiveMistakes >= 2);

  const displayedFen = (introDemoActive ? introDemoFen : null) ?? previewFen ?? currentFen;

  // Square corner badges when a drill move completes (green ✓, green King crown, red mate icon)
  const squareBadges = useMemo(() => {
    if (!drillSolvedFlash) return {};
    return computeSolveBadges(currentFen, lastMove?.to ?? null, 'w');
  }, [drillSolvedFlash, currentFen, lastMove]);

  const loadDrillListAtIndex = useCallback(
    (drillsList: AcademyDrill[], nextIdx: number) => {
      transitionTokenRef.current += 1;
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
      setSolvedWasCheckmate(false);
      setHintLevel(0);
      setConsecutiveMistakes(0);
      drillMistakesRef.current = 0;
      drillHintsRef.current = 0;
      setShakingSquare(null);
      setIsBusy(false);
    },
    [clearTimers]
  );

  const handleStartFromIntroDemo = () => {
    soundEngine.playSelect();
    voicePlayer.stop();
    setIntroDemoFen(null);
    setIntroDemoActive(false);
  };

  const handleReplayIntroDemo = () => {
    soundEngine.playSelect();
    setIntroDemoFen(null);
    setIntroDemoRunKey((k) => k + 1);
    if (introDemoAudioKey) {
      voicePlayer.play(introDemoAudioKey, true);
    }
  };

  const handleRestartCurrentDrill = () => {
    soundEngine.playSelect();
    voicePlayer.stop();
    if (introDemoActive) {
      handleReplayIntroDemo();
      return;
    }
    loadDrillListAtIndex(activeDrills, drillIdx);
  };

  const handleRestartLesson = () => {
    soundEngine.playSelect();
    voicePlayer.stop();
    completedReportedRef.current = false;
    setLessonCompleted(false);
    setBossFailed(false);
    setHearts(maxHearts);
    setHeartLostPulse(false);
    setTotalMistakes(0);
    setHintsUsed(0);
    setIntroDemoFen(null);
    setIntroDemoActive(false);
    loadDrillListAtIndex(activeDrills, 0);
  };

  const handleNewProceduralSession = (nextPiece?: PieceSymbol) => {
    if (!lesson.proceduralMode) return;
    soundEngine.playSelect();
    voicePlayer.stop();
    setShowPiecePickerOverlay(false);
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
    setIntroDemoFen(null);
    setIntroDemoActive(false);
    if (nextDrills.length > 0) {
      loadDrillListAtIndex(nextDrills, 0);
    }
  };

  const handleManualHint = () => {
    if (hintsDisabled || introDemoActive || drillSolvedFlash) return;
    soundEngine.playSelect();
    const nextLevel: 1 | 2 = hintLevel === 0 ? 1 : 2;
    setHintLevel(nextLevel);
    setHintsUsed((h) => h + 1);
    drillHintsRef.current += 1;
    if (voiceCoachEnabled) {
      voicePlayer.play('hint_prompt', true);
    }
  };

  const handleAdvanceAfterSolved = () => {
    if (!drillSolvedFlash) return;
    soundEngine.playSelect();
    voicePlayer.stop();

    const isLastDrill = drillIdx + 1 >= totalDrills;
    if (!isLastDrill) {
      loadDrillListAtIndex(activeDrills, drillIdx + 1);
      return;
    }

    // Complete lesson / Boss Challenge
    setDrillSolvedFlash(false);
    setLessonCompleted(true);
    setIsBusy(false);
    if (!completedReportedRef.current) {
      completedReportedRef.current = true;
      const stars = isBossLesson
        ? hearts >= 3
          ? 3
          : hearts === 2
          ? 2
          : 1
        : totalMistakes === 0 && hintsUsed <= 1
        ? 3
        : totalMistakes <= 3
        ? 2
        : 1;
      const gems = (isBossLesson ? 18 : 8) + stars * 3;
      soundEngine.playVictory();
      if (voiceCoachEnabled) {
        voicePlayer.play(
          customCompleteAudioKey
            ? customCompleteAudioKey
            : isBossLesson
            ? getRankVictoryAudioKey(lesson.rankId)
            : lesson.order === 6
            ? 'rank_complete'
            : 'lesson_complete'
        );
      }
      onLessonCompleted(lesson, stars, gems, totalMistakes);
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
      drillMistakesRef.current += 1;

      let outOfHearts = false;
      if (isBossLesson) {
        const nextHearts = Math.max(0, hearts - 1);
        setHearts(nextHearts);
        setHeartLostPulse(true);
        schedule(() => setHeartLostPulse(false), 500);
        if (nextHearts === 0) {
          outOfHearts = true;
        }
      }

      soundEngine.playHmm();
      if (voiceCoachEnabled) {
        const isStalemate = new Chess(evalResult.previewFen).isStalemate();
        const retryKey: AudioKey = isBossLesson
          ? 'boss_heart_lost'
          : isStalemate
          ? 'retry_stalemate'
          : evalResult.dangerArrow
          ? 'retry_danger'
          : evalResult.feedbackAr.includes('أثمن')
          ? 'retry_suboptimal'
          : 'retry_better';
        voicePlayer.play(retryKey);
      }

      schedule(
        () => {
          setPreviewFen(null);
          setLastMove(null);
          setSuboptimalSquare(null);
          setAttackArrow(null);
          setDangerAttackers([]);
          setIsBusy(false);
          if (outOfHearts) {
            setBossFailed(true);
          }
        },
        outOfHearts ? 1050 : evalResult.dangerArrow ? 1400 : 1200
      );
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
      // Multi-step drill: wait strictly for step_good audio + 350ms natural pause before opponent reply
      setIsBusy(true);
      const token = transitionTokenRef.current;
      void (async () => {
        if (voiceCoachEnabled) {
          await voicePlayer.playVoiceAndWait('step_good');
        }
        await waitBreathingPause(350, token);
        if (transitionTokenRef.current !== token || !isMountedRef.current) return;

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
      })();
      return;
    }

    // Drill completed! Lock board, display corner badges, play full praise uninterrupted, enable green التالي button!
    let isMate = false;
    try {
      isMate = new Chess(evalResult.afterPlayerFen).isCheckmate();
    } catch {
      isMate = false;
    }

    setIsBusy(false);
    setSolvedWasCheckmate(isMate);
    setDrillSolvedFlash(true);
    soundEngine.playStar();

    const mixMeta = mixRevealByDrillId?.[currentDrill.id];
    onDrillOutcome?.({
      drillId: currentDrill.id,
      skillId: mixMeta ? mixMeta.skillId : inferSkillFromAcademy(lesson, currentDrill),
      firstTry: drillMistakesRef.current === 0 && drillHintsRef.current === 0,
      lessonId: mixMeta ? mixMeta.sourceLessonId : lesson.id,
    });

    if (voiceCoachEnabled) {
      voicePlayer.play(getPraiseAudioKey(drillIdx));
    }
  };

  const handleMoveAttempt = (from: Square, to: Square) => {
    if (
      introDemoActive ||
      isBusy ||
      drillSolvedFlash ||
      lessonCompleted ||
      bossFailed ||
      pendingPromotion
    ) {
      return;
    }
    voicePlayer.stop();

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
    if (isBossLesson) {
      return hearts >= 3 ? 3 : hearts === 2 ? 2 : 1;
    }
    return totalMistakes === 0 && hintsUsed <= 1 ? 3 : totalMistakes <= 3 ? 2 : 1;
  }, [isBossLesson, hearts, totalMistakes, hintsUsed]);

  const progressPercent = lessonCompleted
    ? 100
    : Math.round(((drillIdx + (drillSolvedFlash ? 1 : 0)) / totalDrills) * 100);

  const totalMultiSteps =
    currentDrill.goalType === 'multi_step' && currentDrill.steps ? currentDrill.steps.length : 0;

  // Derive Coach Speech Slot state cleanly (always inside strict h-[84px] container!)
  const coachDisplay = useMemo((): {
    title: string | null;
    text: string;
    tone: CoachBubbleTone;
    replayKey: AudioKey | null;
  } => {
    if (introDemoActive) {
      return {
        title: 'شاهد أولاً',
        text: lesson.introDemoCaptionAr ?? currentDrill.instructionAr,
        tone: 'demo',
        replayKey: introDemoAudioKey ?? currentAudioKey,
      };
    }
    if (drillSolvedFlash) {
      const mixReveal = mixRevealByDrillId?.[currentDrill.id];
      if (mixReveal) {
        return {
          title: `✓ ${mixReveal.badgeAr}`,
          text: mixReveal.praiseAr,
          tone: 'success',
          replayKey: getPraiseAudioKey(drillIdx),
        };
      }
      return {
        title: solvedWasCheckmate ? 'كش مات رائع!' : 'أحسنت يا أنس!',
        text: solvedWasCheckmate
          ? 'ضربة قاضية! اضغط «التالي» للمتابعة.'
          : 'نقلة ذكية! اضغط «التالي» للمتابعة.',
        tone: 'success',
        replayKey: getPraiseAudioKey(drillIdx),
      };
    }
    if (suboptimalMessage) {
      return {
        title: null,
        text: suboptimalMessage,
        tone: 'warning',
        replayKey: currentAudioKey,
      };
    }
    if (!hintsDisabled && hintLevel > 0 && currentDrill.hintAr) {
      return {
        title: 'تلميح المدرب',
        text: currentDrill.hintAr,
        tone: 'hint',
        replayKey: 'hint_prompt',
      };
    }
    return {
      title: null,
      text: currentDrill.instructionAr,
      tone: 'neutral',
      replayKey: currentAudioKey,
    };
  }, [
    introDemoActive,
    lesson.introDemoCaptionAr,
    currentDrill.id,
    currentDrill.instructionAr,
    currentDrill.hintAr,
    introDemoAudioKey,
    currentAudioKey,
    drillSolvedFlash,
    solvedWasCheckmate,
    drillIdx,
    suboptimalMessage,
    hintsDisabled,
    hintLevel,
    mixRevealByDrillId,
  ]);

  // ==================== BOSS FAILED / LESSON COMPLETED VIEWS ====================
  if (bossFailed || lessonCompleted) {
    return (
      <div
        data-testid="academy-lesson-screen"
        className="h-[100dvh] overflow-y-auto overflow-x-clip flex flex-col bg-[#262421] text-white"
      >
        {/* Top Bar (fixed h-12) */}
        <header className="h-12 shrink-0 w-full max-w-[480px] mx-auto px-2.5 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              voicePlayer.stop();
              onBackToMap();
            }}
            aria-label="العودة للخريطة"
            className="w-10 h-10 rounded-xl hover:bg-white/10 text-[#C3C1BE] hover:text-white flex items-center justify-center transition-colors"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
          <span className="text-sm font-extrabold text-white truncate px-2">
            {lesson.titleAr}
          </span>
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'كتم الصوت' : 'تشغيل الصوت'}
            className="w-10 h-10 rounded-xl hover:bg-white/10 text-[#C3C1BE] hover:text-white flex items-center justify-center transition-colors"
          >
            {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
          </button>
        </header>

        <div className="flex-1 flex items-center justify-center p-4">
          {bossFailed ? (
            <motion.section
              data-testid="boss-soft-retry"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="w-full max-w-md rounded-3xl bg-[#302E2B] border border-white/10 shadow-2xl p-6 text-center space-y-5"
            >
              <div className="w-16 h-16 rounded-2xl bg-rose-500/15 border border-rose-400/30 mx-auto flex items-center justify-center">
                <Heart className="w-9 h-9 text-rose-400 fill-rose-400/30" />
              </div>

              <div className="space-y-1.5">
                <h2 className="text-2xl font-extrabold text-white">لا بأس يا بطل!</h2>
                <p className="text-sm font-bold text-[#C3C1BE]">
                  نفدت القلوب هذه المرة، وكل بطل يصبح أقوى مع كل محاولة — هيا نجرّب تحدي الزعيم من جديد!
                </p>
              </div>

              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  data-testid="boss-retry-btn"
                  onClick={handleRestartLesson}
                  className="w-full min-h-[52px] px-5 rounded-xl bg-[#81B64C] hover:bg-[#91C75C] active:translate-y-0.5 text-white font-extrabold text-base border-b-4 border-[#5D8735] flex items-center justify-center gap-2 transition-all"
                >
                  <RotateCcw className="w-5 h-5" />
                  <span>حاول مجدداً</span>
                </button>
                <button
                  type="button"
                  onClick={onBackToMap}
                  className="w-full min-h-[48px] px-5 rounded-xl bg-[#3D3B38] hover:bg-[#494643] text-white font-extrabold text-sm transition-colors"
                >
                  العودة للخريطة
                </button>
              </div>
            </motion.section>
          ) : (
            <motion.section
              data-testid="academy-lesson-complete"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="w-full max-w-md rounded-3xl bg-[#302E2B] border border-white/10 shadow-2xl p-6 text-center space-y-5"
            >
              {isBossLesson && (
                <div
                  data-testid="boss-trophy-award"
                  className="w-20 h-20 rounded-3xl bg-gradient-to-br from-amber-300 via-yellow-400 to-amber-500 border-4 border-amber-600 mx-auto flex items-center justify-center shadow-lg"
                >
                  <Trophy className="w-11 h-11 text-amber-950" />
                </div>
              )}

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
                          : 'text-[#4B4845] fill-[#3D3B38]'
                      }`}
                    />
                  </motion.div>
                ))}
              </div>

              <div className="space-y-1">
                <h2 className="text-2xl font-extrabold text-white">
                  {isBossLesson ? `مبارك يا بطل! فتحت كأس ${rankMeta?.titleAr}!` : 'أحسنت يا بطل!'}
                </h2>
                <p className="text-sm font-bold text-[#C3C1BE]">
                  {isBossLesson
                    ? 'أتممت تحدي الزعيم بنجاح وفتحت الطريق إلى الرتبة التالية!'
                    : `أكملت «${lesson.titleAr}» بنجاح!`}
                </p>
              </div>

              <div className="flex flex-col gap-2.5">
                {lesson.proceduralMode ? (
                  <button
                    type="button"
                    data-testid="procedural-new-session-btn"
                    onClick={() => handleNewProceduralSession()}
                    className="w-full min-h-[52px] px-5 rounded-xl bg-[#81B64C] hover:bg-[#91C75C] active:translate-y-0.5 text-white font-extrabold text-base border-b-4 border-[#5D8735] flex items-center justify-center gap-2 transition-all"
                  >
                    <RefreshCw className="w-5 h-5" />
                    <span>جلسة جديدة (5 تدريبات)</span>
                  </button>
                ) : (
                  hasNextLesson && (
                    <button
                      type="button"
                      data-testid="academy-next-lesson-btn"
                      onClick={() => {
                        voicePlayer.stop();
                        onNextLesson();
                      }}
                      className="w-full min-h-[52px] px-5 rounded-xl bg-[#81B64C] hover:bg-[#91C75C] active:translate-y-0.5 text-white font-extrabold text-base border-b-4 border-[#5D8735] flex items-center justify-center gap-2 transition-all"
                    >
                      <span>{isBossLesson ? 'الرتبة التالية' : 'الدرس التالي'}</span>
                      <ArrowLeft className="w-5 h-5" />
                    </button>
                  )
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleRestartLesson}
                    className="min-h-[48px] px-4 rounded-xl bg-[#3D3B38] hover:bg-[#494643] text-white font-extrabold text-sm transition-colors"
                  >
                    إعادة
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      voicePlayer.stop();
                      onBackToMap();
                    }}
                    className="min-h-[48px] px-4 rounded-xl bg-[#3D3B38] hover:bg-[#494643] text-amber-300 font-extrabold text-sm transition-colors"
                  >
                    الأكاديمية
                  </button>
                </div>
              </div>
            </motion.section>
          )}
        </div>
      </div>
    );
  }

  // ==================== STRICT ZERO-LAYOUT-SHIFT GAMEPLAY VIEWPORT ====================
  return (
    <div
      data-testid="academy-lesson-screen"
      className="h-[100dvh] overflow-hidden flex flex-col justify-between bg-[#262421] text-white"
    >
      {/* 1. TOP BAR (Strict Fixed h-12) */}
      <header className="h-12 shrink-0 w-full max-w-[480px] mx-auto px-2.5 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            voicePlayer.stop();
            onBackToMap();
          }}
          aria-label="العودة للخريطة"
          className="w-10 h-10 rounded-xl hover:bg-white/10 active:scale-95 text-[#C3C1BE] hover:text-white flex items-center justify-center shrink-0 transition-colors"
        >
          <ArrowRight className="w-5 h-5" />
        </button>

        {/* Centered Compact Lesson Title + Counter / Boss Hearts */}
        <div className="flex-1 min-w-0 flex items-center justify-center gap-2">
          {isBossLesson ? (
            <Crown className="w-4 h-4 text-amber-400 shrink-0" />
          ) : null}
          <span className="text-sm sm:text-base font-extrabold text-white truncate">
            {lesson.titleAr}
          </span>

          {isBossLesson ? (
            <div
              data-testid="boss-hearts"
              data-hearts={hearts}
              aria-label={`القلوب المتبقية ${hearts} من ${maxHearts}`}
              className={`flex items-center gap-0.5 shrink-0 transition-transform ${
                heartLostPulse ? 'scale-90' : ''
              }`}
            >
              {Array.from({ length: maxHearts }).map((_, idx) => (
                <Heart
                  key={idx}
                  className={`w-4 h-4 ${
                    idx < hearts
                      ? 'text-rose-500 fill-rose-500'
                      : 'text-[#524F4C] fill-[#3C3A37]'
                  }`}
                />
              ))}
            </div>
          ) : (
            <span
              dir="ltr"
              data-testid="drill-progress-counter"
              className="text-xs font-extrabold text-[#C3C1BE] tabular-nums shrink-0"
            >
              {`${Math.min(drillIdx + 1, totalDrills)}/${totalDrills}`}
            </span>
          )}
        </div>

        {/* Right Controls: Optional Star Hunt Piece Switcher + Sound Toggle */}
        <div className="flex items-center gap-1 shrink-0">
          {lesson.proceduralMode === 'star_hunt' && (
            <button
              type="button"
              data-testid="procedural-piece-toggle"
              onClick={() => setShowPiecePickerOverlay((v) => !v)}
              aria-label="تغيير القطعة"
              className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center shrink-0 transition-colors"
            >
              <span className="w-6 h-6 block">
                <ChessPieceSvg type={selectedProceduralPiece} color="w" />
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'كتم الصوت' : 'تشغيل الصوت'}
            className="w-10 h-10 rounded-xl hover:bg-white/10 active:scale-95 text-[#C3C1BE] hover:text-white flex items-center justify-center shrink-0 transition-colors"
          >
            {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* 2. COACH SPEECH SLOT (Strict Fixed h-[84px] shrink-0 — ZERO Layout Shift!) */}
      <CoachSpeechSlot
        title={coachDisplay.title}
        text={coachDisplay.text}
        tone={coachDisplay.tone}
        stepBadge={
          !introDemoActive && totalMultiSteps >= 2
            ? `خطوة ${stepIndex + 1} من ${totalMultiSteps}`
            : null
        }
        speakButtonTestId={introDemoActive ? 'intro-demo-speak-btn' : 'academy-speak-btn'}
        onReplayVoice={
          coachDisplay.replayKey
            ? () => voicePlayer.play(coachDisplay.replayKey!, true)
            : undefined
        }
      />

      {/* 3. CHESSBOARD ZONE (Full edge-to-edge on mobile, max-w-[480px] aspect-square shrink-0) */}
      <div className="relative w-full max-w-[min(480px,calc(100dvh-268px))] mx-auto aspect-square shrink-0">
        <ChessBoard
          fen={displayedFen}
          playerColor="w"
          className="relative select-none w-full h-full aspect-square"
          interactive={
            !introDemoActive &&
            !isBusy &&
            !drillSolvedFlash &&
            !lessonCompleted &&
            !bossFailed &&
            !pendingPromotion
          }
          showCoordinates={showCoordinates}
          visionHelperEnabled={visionHelperEnabled && showLegalDots}
          showLegalDots={showLegalDots}
          lastMove={
            introDemoActive && introDemoFen && introDemoMove
              ? { from: introDemoMove.from, to: introDemoMove.to }
              : lastMove
          }
          goalSquares={drillSolvedFlash ? [] : activeGoalSquares}
          dangerSquares={drillSolvedFlash ? [] : activeDangerSquares}
          suboptimalSquare={suboptimalSquare}
          attackArrow={attackArrow}
          demoArrow={
            introDemoActive && introDemoMove
              ? { from: introDemoMove.from, to: introDemoMove.to }
              : null
          }
          squareBadges={squareBadges}
          blunderAttackerSquares={dangerAttackers}
          hintFromSquare={
            !drillSolvedFlash && !hintsDisabled && hintLevel >= 1 ? hintMove?.from ?? null : null
          }
          hintToSquare={
            !drillSolvedFlash && !hintsDisabled && hintLevel >= 2 ? hintMove?.to ?? null : null
          }
          shakingSquare={shakingSquare}
          onPieceSelect={() => soundEngine.playSelect()}
          onMoveAttempt={handleMoveAttempt}
        />

        {/* Floating Pawn Promotion Overlay (Zero Layout Shift!) */}
        {pendingPromotion && (
          <div
            data-testid="promotion-picker"
            className="absolute inset-0 z-40 bg-black/60 flex items-center justify-center p-4"
          >
            <div className="w-full max-w-xs rounded-2xl bg-white text-[#262421] p-4 shadow-2xl text-center space-y-3">
              <p className="text-sm font-black">اختر القطعة الجديدة لترقية البيدق:</p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  data-testid="promo-pick-q"
                  onClick={() => handleSelectPromotion('q')}
                  className="min-h-[64px] rounded-xl bg-[#F4F6F8] hover:bg-[#E7F3DC] border-2 border-[#81B64C] border-b-4 flex flex-col items-center justify-center gap-1 font-extrabold text-sm active:translate-y-0.5 transition-all"
                >
                  <span className="w-10 h-10 block">
                    <ChessPieceSvg type="q" color="w" />
                  </span>
                  <span>الوزير</span>
                </button>
                <button
                  type="button"
                  data-testid="promo-pick-r"
                  onClick={() => handleSelectPromotion('r')}
                  className="min-h-[64px] rounded-xl bg-[#F4F6F8] hover:bg-[#E7F3DC] border-2 border-[#8CA2AD] border-b-4 flex flex-col items-center justify-center gap-1 font-extrabold text-sm active:translate-y-0.5 transition-all"
                >
                  <span className="w-10 h-10 block">
                    <ChessPieceSvg type="r" color="w" />
                  </span>
                  <span>القلعة</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Floating Star Hunt Piece Picker Overlay (Zero Layout Shift!) */}
        {showPiecePickerOverlay && lesson.proceduralMode === 'star_hunt' && (
          <div
            data-testid="procedural-piece-picker"
            className="absolute inset-0 z-40 bg-black/65 flex items-center justify-center p-4"
          >
            <div className="w-full max-w-xs rounded-2xl bg-[#302E2B] border border-white/15 p-4 text-center space-y-3 shadow-2xl">
              <p className="text-sm font-extrabold text-white">اختر قطعة التدريب:</p>
              <div className="grid grid-cols-3 gap-2">
                {PROCEDURAL_PIECE_CHOICES.map(({ piece, labelAr }) => {
                  const active = selectedProceduralPiece === piece;
                  return (
                    <button
                      key={piece}
                      type="button"
                      data-testid={`procedural-piece-${piece}`}
                      onClick={() => handleNewProceduralSession(piece)}
                      className={`p-2 rounded-xl border-2 flex flex-col items-center gap-1 font-extrabold text-xs transition-all ${
                        active
                          ? 'bg-[#81B64C] border-[#9CD168] text-white'
                          : 'bg-[#3D3B38] border-transparent text-[#E5E5E5] hover:bg-[#494643]'
                      }`}
                    >
                      <span className="w-8 h-8 block">
                        <ChessPieceSvg type={piece} color="w" />
                      </span>
                      <span>{labelAr}</span>
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => setShowPiecePickerOverlay(false)}
                className="w-full py-2 rounded-xl bg-[#3D3B38] text-xs font-bold text-[#C3C1BE]"
              >
                إغلاق
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 4. BOTTOM ACTION DOCK (Strict Fixed h-[124px] shrink-0) */}
      <footer className="h-[124px] shrink-0 w-full max-w-[480px] mx-auto px-3 pt-2 pb-3 flex flex-col justify-between bg-[#262421]">
        {/* Top Progress Strip */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-extrabold tabular-nums">
            <div className="flex items-center gap-2">
              <span className="text-white">
                {customIntroAudioKey === 'mix_mode_intro'
                  ? 'التحدي المختلط'
                  : customIntroAudioKey === 'srs_review_intro'
                    ? 'مراجعة متباعدة'
                    : customIntroAudioKey === 'focused_session_intro'
                      ? 'جلسة مركّزة'
                      : isBossLesson
                        ? 'تحدي الزعيم'
                        : rankMeta?.titleAr}
              </span>
              {drillSolvedFlash && (
                <span className="text-[#81B64C] font-black">+1</span>
              )}
            </div>
            <span
              dir="ltr"
              data-testid={isBossLesson ? 'drill-progress-counter' : undefined}
              className="text-[#C3C1BE]"
            >
              {`${Math.min(drillIdx + (drillSolvedFlash ? 1 : 0), totalDrills)} / ${totalDrills}`}
            </span>
          </div>

          <div
            role="progressbar"
            aria-valuenow={progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2.5 w-full rounded-full bg-[#3C3A37] overflow-hidden"
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                isBossLesson ? 'bg-amber-400' : 'bg-[#81B64C]'
              }`}
              style={{ width: `${Math.max(8, progressPercent)}%` }}
            />
          </div>
        </div>

        {/* Bottom Action Row: إعادة | تلميح | [Large Green التالي / فهمت، لنلعب!] */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid={introDemoActive ? 'intro-demo-replay-btn' : 'academy-restart-btn'}
            onClick={handleRestartCurrentDrill}
            aria-label="إعادة"
            className="w-[66px] h-[54px] rounded-xl text-[#BABABA] hover:text-white hover:bg-white/10 active:scale-95 flex flex-col items-center justify-center gap-0.5 shrink-0 transition-all"
          >
            <RotateCcw className="w-5 h-5" />
            <span className="text-[11px] font-bold leading-none">إعادة</span>
          </button>

          <button
            type="button"
            data-testid="academy-hint-btn"
            disabled={hintsDisabled || introDemoActive || drillSolvedFlash}
            onClick={handleManualHint}
            aria-label="تلميح"
            className={`w-[66px] h-[54px] rounded-xl flex flex-col items-center justify-center gap-0.5 shrink-0 transition-all ${
              hintsDisabled || introDemoActive || drillSolvedFlash
                ? 'text-[#5C5A57] cursor-not-allowed'
                : hintLevel > 0
                ? 'text-amber-300 bg-amber-400/15'
                : 'text-[#BABABA] hover:text-white hover:bg-white/10 active:scale-95'
            }`}
          >
            <Lightbulb className="w-5 h-5" />
            <span className="text-[11px] font-bold leading-none">تلميح</span>
          </button>

          {introDemoActive ? (
            <button
              type="button"
              data-testid="intro-demo-start-btn"
              onClick={handleStartFromIntroDemo}
              className="flex-1 h-[54px] rounded-xl bg-[#81B64C] hover:bg-[#91C75C] active:translate-y-0.5 text-white font-extrabold text-base sm:text-lg border-b-4 border-[#5D8735] flex items-center justify-center gap-2 transition-all shadow-[0_4px_14px_rgba(129,182,76,0.3)]"
            >
              <Play className="w-5 h-5 fill-white" />
              <span>فهمت، لنلعب!</span>
            </button>
          ) : (
            <button
              type="button"
              data-testid="dock-next-btn"
              disabled={!drillSolvedFlash}
              onClick={handleAdvanceAfterSolved}
              className={`flex-1 h-[54px] rounded-xl font-extrabold text-base sm:text-lg border-b-4 flex items-center justify-center gap-2 transition-all ${
                drillSolvedFlash
                  ? 'bg-[#81B64C] hover:bg-[#91C75C] active:translate-y-0.5 text-white border-[#5D8735] shadow-[0_4px_14px_rgba(129,182,76,0.35)]'
                  : 'bg-[#3D3B38] text-[#7D7B78] border-[#2F2D2B] cursor-not-allowed'
              }`}
            >
              <span>التالي</span>
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
        </div>
      </footer>
    </div>
  );
};
