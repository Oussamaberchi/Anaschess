'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Lightbulb,
  RotateCcw,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { PlayerSettings, PuzzleLevel } from '@/lib/chess-types';
import { WORLDS } from '@/lib/curriculum';
import { evaluateBlunderGuard, hasMissedFreeCapture } from '@/lib/chess-helpers';
import { computeSolveBadges } from '@/lib/board-badges';
import { soundEngine } from '@/lib/sound-effects';
import { getPraiseAudioKey } from '@/src/data/audioManifest';
import { voicePlayer } from '@/src/utils/voicePlayer';
import { ChessBoard } from './ChessBoard';
import { PromotionModal } from './PromotionModal';
import { CoachSpeechSlot, type CoachBubbleTone } from './CoachSpeechSlot';

interface PuzzleArenaProps {
  puzzle: PuzzleLevel;
  settings: PlayerSettings;
  hasNextLevel: boolean;
  onToggleSound: () => void;
  onToggleVisionHelper: () => void;
  onPuzzleAttemptTelemetry: (data: {
    puzzle: PuzzleLevel;
    piece: 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
    isCorrect: boolean;
    decisionTimeMs: number;
    isHangingBlunder: boolean;
    missedFreeCapture: boolean;
    checkIgnored: boolean;
    totalAttemptsOnPuzzle: number;
    hintsUsedOnPuzzle: number;
  }) => void;
  onPuzzleSolved: (
    puzzle: PuzzleLevel,
    starsEarned: number,
    gemsEarned: number,
    attempts: number
  ) => void;
  onSessionTime: (minutes: number) => void;
  onNextLevel: () => void;
  onBackToMap: () => void;
}

export const PuzzleArena: React.FC<PuzzleArenaProps> = ({
  puzzle,
  settings,
  hasNextLevel,
  onToggleSound,
  onToggleVisionHelper,
  onPuzzleAttemptTelemetry,
  onPuzzleSolved,
  onSessionTime,
  onNextLevel,
  onBackToMap,
}) => {
  const [fen, setFen] = useState(puzzle.fen);
  const [stepIndex, setStepIndex] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [wrongAttempts, setWrongAttempts] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [feedbackTone, setFeedbackTone] = useState<'error' | 'info' | 'success'>('info');
  const [lastMove, setLastMove] = useState<{ from: Square; to: Square } | null>(null);
  const [shakingSquare, setShakingSquare] = useState<Square | null>(null);
  const [isWaitingBot, setIsWaitingBot] = useState(false);
  const [solvedStars, setSolvedStars] = useState<number | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: Square; to: Square } | null>(
    null
  );
  const [previewFen, setPreviewFen] = useState<string | null>(null);
  const [attackArrow, setAttackArrow] = useState<{ from: Square; to: Square } | null>(null);
  const [dangerAttackers, setDangerAttackers] = useState<Square[]>([]);
  const [suboptimalSquare, setSuboptimalSquare] = useState<Square | null>(null);

  const attemptStartRef = useRef<number>(0);
  const sessionStartRef = useRef<number>(0);
  const idleSecondsRef = useRef<number>(0);
  const snapBackTimerRef = useRef<number | null>(null);

  const worldMeta = useMemo(() => WORLDS.find((w) => w.id === puzzle.world)!, [puzzle.world]);

  useEffect(() => {
    attemptStartRef.current = Date.now();
    sessionStartRef.current = Date.now();
    idleSecondsRef.current = 0;
    return () => {
      if (snapBackTimerRef.current !== null) {
        window.clearTimeout(snapBackTimerRef.current);
      }
      voicePlayer.stop();
      const elapsedMin = (Date.now() - sessionStartRef.current) / 60000;
      onSessionTime(elapsedMin);
    };
  }, [puzzle.id, onSessionTime]);

  useEffect(() => {
    if (solvedStars !== null) return;
    const timer = window.setInterval(() => {
      idleSecondsRef.current += 1;
      if (idleSecondsRef.current === 12) {
        setHintLevel((prev) => (prev < 1 ? 1 : prev));
        setHintsUsed((h) => Math.max(h, 1));
      } else if (idleSecondsRef.current === 24) {
        setHintLevel(2);
        setHintsUsed((h) => Math.max(h, 2));
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [solvedStars, puzzle.id]);

  const currentAcceptedMoves = useMemo(() => {
    if (puzzle.steps && puzzle.steps[stepIndex]) {
      return puzzle.steps[stepIndex].acceptedMoves;
    }
    return puzzle.acceptedMoves;
  }, [puzzle, stepIndex]);

  const hintFromSquare = hintLevel >= 1 ? currentAcceptedMoves[0]?.from ?? null : null;
  const hintToSquare = hintLevel >= 2 ? currentAcceptedMoves[0]?.to ?? null : null;

  const isSolved = solvedStars !== null;

  const squareBadges = useMemo(() => {
    if (!isSolved) return {};
    return computeSolveBadges(fen, lastMove?.to ?? null, 'w');
  }, [isSolved, fen, lastMove]);

  const handlePieceSelect = () => {
    soundEngine.playSelect();
    idleSecondsRef.current = 0;
  };

  const handleIllegalCheckClick = () => {
    soundEngine.playError();
    setFeedbackTone('error');
    setFeedbackMsg('انتبه! الملك في خطر (كش) — يجب إنقاذ الملك أولاً!');
    const chess = new Chess(fen);
    const kingPiece = chess.board().flat().find((p) => p?.type === 'k' && p.color === 'w');
    onPuzzleAttemptTelemetry({
      puzzle,
      piece: kingPiece ? 'k' : 'p',
      isCorrect: false,
      decisionTimeMs: Date.now() - attemptStartRef.current,
      isHangingBlunder: false,
      missedFreeCapture: false,
      checkIgnored: true,
      totalAttemptsOnPuzzle: attempts + 1,
      hintsUsedOnPuzzle: hintsUsed,
    });
  };

  const executeMove = (from: Square, to: Square, promotion?: 'q' | 'r' | 'b' | 'n') => {
    const chess = new Chess(fen);
    const movingPiece = chess.get(from);
    if (!movingPiece) return;

    const decisionTimeMs = Date.now() - attemptStartRef.current;
    idleSecondsRef.current = 0;

    if (
      movingPiece.type === 'p' &&
      ((movingPiece.color === 'w' && to[1] === '8') ||
        (movingPiece.color === 'b' && to[1] === '1')) &&
      !promotion
    ) {
      setPendingPromotion({ from, to });
      return;
    }

    let played;
    try {
      played = chess.move({ from, to, promotion });
    } catch {
      soundEngine.playError();
      return;
    }

    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);

    const matchesAccepted = currentAcceptedMoves.some(
      (m) => m.from === from && m.to === to && (!m.promotion || m.promotion === promotion)
    );
    const isMateGoalSatisfied =
      (puzzle.goalType === 'mate-in-1' ||
        puzzle.goalType === 'mate-avoid-stalemate' ||
        puzzle.goalType === 'ladder-mate') &&
      chess.isCheckmate();

    const isCorrect = matchesAccepted || isMateGoalSatisfied;

    if (!isCorrect) {
      const blunderCheck = evaluateBlunderGuard(fen, from, to, promotion ?? 'q');
      const missedCapture =
        puzzle.goalType === 'safe-capture' ? hasMissedFreeCapture(fen, from, to) : false;

      onPuzzleAttemptTelemetry({
        puzzle,
        piece: movingPiece.type,
        isCorrect: false,
        decisionTimeMs,
        isHangingBlunder: blunderCheck.isBlunder,
        missedFreeCapture: missedCapture,
        checkIgnored: false,
        totalAttemptsOnPuzzle: nextAttempts,
        hintsUsedOnPuzzle: hintsUsed,
      });

      const nextWrong = wrongAttempts + 1;
      setWrongAttempts(nextWrong);
      attemptStartRef.current = Date.now();

      // Active Recall: show Cause-and-Effect Red Attack Arrow from attacking enemy piece (~1400ms)
      // WITHOUT revealing the solution, then smoothly snap piece back!
      const directAttackers = chess.attackers(to, 'b');
      const resolvedAttackers =
        directAttackers.length > 0 ? directAttackers : blunderCheck.attackers;

      if (resolvedAttackers.length > 0) {
        if (snapBackTimerRef.current !== null) {
          window.clearTimeout(snapBackTimerRef.current);
        }
        soundEngine.playHmm();
        if (settings.voiceCoachEnabled) {
          voicePlayer.play('retry_danger', true);
        }
        setPreviewFen(chess.fen());
        setSuboptimalSquare(to);
        setAttackArrow({ from: resolvedAttackers[0], to });
        setDangerAttackers(resolvedAttackers);
        setFeedbackTone('error');
        setFeedbackMsg(
          blunderCheck.isBlunder
            ? blunderCheck.reasonAr
            : 'انتبه! هذا المربع مهدّد بقطعة الخصم — جرّب نقلة آمنة!'
        );
        snapBackTimerRef.current = window.setTimeout(() => {
          setPreviewFen(null);
          setSuboptimalSquare(null);
          setAttackArrow(null);
          setDangerAttackers([]);
          snapBackTimerRef.current = null;
        }, 1400);
        return;
      }

      soundEngine.playError();
      setShakingSquare(from);
      window.setTimeout(() => setShakingSquare(null), 320);

      if (chess.isStalemate()) {
        if (settings.voiceCoachEnabled) {
          voicePlayer.play('retry_stalemate', true);
        }
        setFeedbackTone('error');
        setFeedbackMsg('هذه النقلة تعطي تعادلاً — اختر نقلة تعطي كش ملك.');
      } else {
        if (settings.voiceCoachEnabled) {
          voicePlayer.play('retry_better', true);
        }
        setFeedbackTone('error');
        setFeedbackMsg('جرّب نقلة أقوى يا بطل!');
      }
      return;
    }

    // Correct move!
    if (played.captured) {
      soundEngine.playCapture();
    } else if (chess.isCheck()) {
      soundEngine.playCheck();
    } else {
      soundEngine.playMove();
    }

    setFen(chess.fen());
    setLastMove({ from, to });
    setFeedbackMsg(null);
    attemptStartRef.current = Date.now();

    onPuzzleAttemptTelemetry({
      puzzle,
      piece: movingPiece.type,
      isCorrect: true,
      decisionTimeMs,
      isHangingBlunder: false,
      missedFreeCapture: false,
      checkIgnored: false,
      totalAttemptsOnPuzzle: nextAttempts,
      hintsUsedOnPuzzle: hintsUsed,
    });

    const currentStep = puzzle.steps?.[stepIndex];
    if (currentStep?.botReply && !chess.isCheckmate()) {
      setIsWaitingBot(true);
      setFeedbackTone('info');
      setFeedbackMsg('ممتاز! الآن الملك الأسود يهرب... استعد للضربة القاضية!');
      window.setTimeout(() => {
        const afterBot = new Chess(chess.fen());
        const botReply = afterBot.move({
          from: currentStep.botReply!.from,
          to: currentStep.botReply!.to,
        });
        setFen(afterBot.fen());
        setLastMove({ from: botReply.from, to: botReply.to });
        setStepIndex((s) => s + 1);
        setHintLevel(0);
        setIsWaitingBot(false);
        attemptStartRef.current = Date.now();
        soundEngine.playMove();
      }, 550);
      return;
    }

    // Puzzle Complete!
    const stars = wrongAttempts === 0 && hintsUsed === 0 ? 3 : wrongAttempts <= 1 ? 2 : 1;
    const gemsEarned = stars === 3 ? 10 : stars === 2 ? 7 : 5;
    soundEngine.playVictory();
    setSolvedStars(stars);
    if (settings.voiceCoachEnabled) {
      voicePlayer.play(getPraiseAudioKey(puzzle.order));
    }
    onPuzzleSolved(puzzle, stars, gemsEarned, nextAttempts);
  };

  const handleManualHint = () => {
    if (isSolved) return;
    soundEngine.playSelect();
    if (hintLevel === 0) {
      setHintLevel(1);
      setHintsUsed((h) => Math.max(h, 1));
      setFeedbackTone('info');
      setFeedbackMsg('انظر إلى القطعة المضيئة باللون الذهبي!');
    } else {
      setHintLevel(2);
      setHintsUsed((h) => Math.max(h, 2));
      setFeedbackTone('info');
      setFeedbackMsg(puzzle.hintAr);
    }
    if (settings.voiceCoachEnabled) {
      voicePlayer.play('hint_prompt', true);
    }
  };

  const handleReplay = () => {
    soundEngine.playSelect();
    voicePlayer.stop();
    setFen(puzzle.fen);
    setStepIndex(0);
    setAttempts(0);
    setWrongAttempts(0);
    setHintsUsed(0);
    setHintLevel(0);
    setFeedbackMsg(null);
    setLastMove(null);
    setIsWaitingBot(false);
    setSolvedStars(null);
    attemptStartRef.current = Date.now();
    idleSecondsRef.current = 0;
  };

  const handleNextClick = () => {
    if (!isSolved) return;
    soundEngine.playSelect();
    voicePlayer.stop();
    if (hasNextLevel) {
      onNextLevel();
    } else {
      onBackToMap();
    }
  };

  const coachDisplay: { title: string | null; text: string; tone: CoachBubbleTone } = isSolved
    ? {
        title: 'تم حل اللغز بنجاح!',
        text: 'ممتاز يا أنس! اضغط «التالي» للمرحلة القادمة.',
        tone: 'success',
      }
    : feedbackMsg
    ? {
        title: null,
        text: feedbackMsg,
        tone: feedbackTone === 'error' ? 'warning' : 'hint',
      }
    : hintLevel === 2
    ? {
        title: 'تلميح المدرب',
        text: puzzle.hintAr,
        tone: 'hint',
      }
    : {
        title: null,
        text: puzzle.goalAr,
        tone: 'neutral',
      };

  const progressPercent = isSolved ? 100 : Math.round((puzzle.order / 6) * 100);

  return (
    <div
      data-testid="puzzle-arena-screen"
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
          aria-label="العودة للمسار"
          className="w-10 h-10 rounded-xl hover:bg-white/10 active:scale-95 text-[#C3C1BE] hover:text-white flex items-center justify-center shrink-0 transition-colors"
        >
          <ArrowRight className="w-5 h-5" />
        </button>

        <div className="flex-1 min-w-0 flex items-center justify-center gap-2">
          <span className="text-sm sm:text-base font-extrabold text-white truncate">
            {puzzle.titleAr}
          </span>
          <span dir="ltr" className="text-xs font-extrabold text-[#C3C1BE] tabular-nums shrink-0">
            {puzzle.order}/6
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleVisionHelper}
            aria-label="تبديل مساعد الرؤية"
            className={`w-10 h-10 rounded-xl hover:bg-white/10 flex items-center justify-center transition-colors ${
              settings.visionHelperEnabled ? 'text-sky-400' : 'text-[#7D7B78]'
            }`}
          >
            {settings.visionHelperEnabled ? (
              <Eye className="w-5 h-5" />
            ) : (
              <EyeOff className="w-5 h-5" />
            )}
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={settings.soundEnabled ? 'كتم الصوت' : 'تشغيل الصوت'}
            className="w-10 h-10 rounded-xl hover:bg-white/10 text-[#C3C1BE] hover:text-white flex items-center justify-center transition-colors"
          >
            {settings.soundEnabled ? (
              <Volume2 className="w-5 h-5" />
            ) : (
              <VolumeX className="w-5 h-5" />
            )}
          </button>
        </div>
      </header>

      {/* 2. COACH SPEECH SLOT (Strict Fixed h-[84px] shrink-0) */}
      <CoachSpeechSlot
        title={coachDisplay.title}
        text={coachDisplay.text}
        tone={coachDisplay.tone}
        speakButtonTestId="puzzle-speak-btn"
        onReplayVoice={() =>
          voicePlayer.play(isSolved ? getPraiseAudioKey(puzzle.order) : 'hint_prompt', true)
        }
      />

      {/* 3. CHESSBOARD ZONE */}
      <div className="relative w-full max-w-[min(480px,calc(100dvh-268px))] mx-auto aspect-square shrink-0">
        <ChessBoard
          fen={previewFen ?? fen}
          playerColor="w"
          className="relative select-none w-full h-full aspect-square"
          interactive={!isWaitingBot && !isSolved && !previewFen}
          showCoordinates={settings.showCoordinates}
          visionHelperEnabled={settings.visionHelperEnabled}
          showLegalDots={!isSolved && !previewFen && (puzzle.order === 1 || hintLevel >= 1)}
          shakingSquare={shakingSquare}
          lastMove={lastMove}
          suboptimalSquare={suboptimalSquare}
          attackArrow={attackArrow}
          blunderAttackerSquares={dangerAttackers}
          hintFromSquare={!isSolved ? hintFromSquare : null}
          hintToSquare={!isSolved ? hintToSquare : null}
          squareBadges={squareBadges}
          onPieceSelect={handlePieceSelect}
          onMoveAttempt={(from, to) => executeMove(from, to)}
          onIllegalCheckClick={handleIllegalCheckClick}
        />
      </div>

      {/* 4. BOTTOM ACTION DOCK (Strict Fixed h-[124px] shrink-0) */}
      <footer className="h-[124px] shrink-0 w-full max-w-[480px] mx-auto px-3 pt-2 pb-3 flex flex-col justify-between bg-[#262421]">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-extrabold tabular-nums">
            <span className="text-white truncate">
              العالم {puzzle.world}: {worldMeta.titleAr}
            </span>
            {solvedStars !== null ? (
              <div className="flex items-center gap-0.5 shrink-0" aria-label={`${solvedStars} نجوم`}>
                {[1, 2, 3].map((i) => (
                  <Star
                    key={i}
                    className={`w-4 h-4 ${
                      i <= solvedStars ? 'text-amber-400 fill-amber-400' : 'text-[#4B4845]'
                    }`}
                  />
                ))}
              </div>
            ) : (
              <span dir="ltr" className="text-[#C3C1BE]">
                {puzzle.order} / 6
              </span>
            )}
          </div>

          <div className="h-2.5 w-full rounded-full bg-[#3C3A37] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#81B64C] transition-all duration-300"
              style={{ width: `${Math.max(12, progressPercent)}%` }}
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleReplay}
            aria-label="إعادة"
            className="w-[66px] h-[54px] rounded-xl text-[#BABABA] hover:text-white hover:bg-white/10 active:scale-95 flex flex-col items-center justify-center gap-0.5 shrink-0 transition-all"
          >
            <RotateCcw className="w-5 h-5" />
            <span className="text-[11px] font-bold leading-none">إعادة</span>
          </button>

          <button
            type="button"
            disabled={isSolved}
            onClick={handleManualHint}
            aria-label="تلميح"
            className={`w-[66px] h-[54px] rounded-xl flex flex-col items-center justify-center gap-0.5 shrink-0 transition-all ${
              isSolved
                ? 'text-[#5C5A57] cursor-not-allowed'
                : hintLevel > 0
                ? 'text-amber-300 bg-amber-400/15'
                : 'text-[#BABABA] hover:text-white hover:bg-white/10 active:scale-95'
            }`}
          >
            <Lightbulb className="w-5 h-5" />
            <span className="text-[11px] font-bold leading-none">تلميح</span>
          </button>

          <button
            type="button"
            data-testid="puzzle-next-btn"
            disabled={!isSolved}
            onClick={handleNextClick}
            className={`flex-1 h-[54px] rounded-xl font-extrabold text-base sm:text-lg border-b-4 flex items-center justify-center gap-2 transition-all ${
              isSolved
                ? 'bg-[#81B64C] hover:bg-[#91C75C] active:translate-y-0.5 text-white border-[#5D8735] shadow-[0_4px_14px_rgba(129,182,76,0.35)]'
                : 'bg-[#3D3B38] text-[#7D7B78] border-[#2F2D2B] cursor-not-allowed'
            }`}
          >
            <span>{hasNextLevel ? 'التالي' : 'المسار'}</span>
            <ArrowLeft className="w-5 h-5" />
          </button>
        </div>
      </footer>

      {pendingPromotion && (
        <PromotionModal
          color="w"
          onSelect={(piece) => {
            const p = pendingPromotion;
            setPendingPromotion(null);
            executeMove(p.from, p.to, piece);
          }}
          onCancel={() => setPendingPromotion(null)}
        />
      )}
    </div>
  );
};
