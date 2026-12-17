'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import { ArrowRight, Eye, EyeOff, Lightbulb, RotateCcw, ShieldAlert } from 'lucide-react';
import type { PlayerSettings, PuzzleLevel } from '@/lib/chess-types';
import { WORLDS } from '@/lib/curriculum';
import { evaluateBlunderGuard, hasMissedFreeCapture } from '@/lib/chess-helpers';
import { soundEngine } from '@/lib/sound-effects';
import { ChessBoard } from './ChessBoard';
import { CelebrationModal } from './CelebrationModal';
import { PromotionModal } from './PromotionModal';

interface PuzzleArenaProps {
  puzzle: PuzzleLevel;
  settings: PlayerSettings;
  hasNextLevel: boolean;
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
  onPuzzleSolved: (puzzle: PuzzleLevel, starsEarned: number, gemsEarned: number, attempts: number) => void;
  onSessionTime: (minutes: number) => void;
  onNextLevel: () => void;
  onBackToMap: () => void;
}

export const PuzzleArena: React.FC<PuzzleArenaProps> = ({
  puzzle,
  settings,
  hasNextLevel,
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
  const [pendingPromotion, setPendingPromotion] = useState<{ from: Square; to: Square } | null>(null);

  const attemptStartRef = useRef<number>(0);
  const sessionStartRef = useRef<number>(0);
  const idleSecondsRef = useRef<number>(0);

  const worldMeta = useMemo(() => WORLDS.find((w) => w.id === puzzle.world)!, [puzzle.world]);

  // Record session playtime and initialize timers
  useEffect(() => {
    attemptStartRef.current = Date.now();
    sessionStartRef.current = Date.now();
    idleSecondsRef.current = 0;
    return () => {
      const elapsedMin = (Date.now() - sessionStartRef.current) / 60000;
      onSessionTime(elapsedMin);
    };
  }, [puzzle.id, onSessionTime]);

  // Smart Hint Idle Timer: after 12s idle -> Hint 1 (pulse piece), after 24s -> Hint 2 (pulse target)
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

    // Check if promotion picker is needed
    if (
      movingPiece.type === 'p' &&
      ((movingPiece.color === 'w' && to[1] === '8') || (movingPiece.color === 'b' && to[1] === '1')) &&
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

    // Check if this move matches acceptedMoves OR achieves immediate checkmate on mate puzzles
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
      soundEngine.playError();
      attemptStartRef.current = Date.now();

      // Subtle horizontal shake on the moved piece instead of loud error text
      setShakingSquare(from);
      window.setTimeout(() => setShakingSquare(null), 320);

      // Smart Hint System: pulse source piece after 2 wrong attempts, target after 3+
      if (nextWrong === 2 && hintLevel < 1) {
        setHintLevel(1);
        setHintsUsed((h) => Math.max(h, 1));
      } else if (nextWrong >= 3 && hintLevel < 2) {
        setHintLevel(2);
        setHintsUsed((h) => Math.max(h, 2));
      }

      if (chess.isStalemate()) {
        setFeedbackTone('info');
        setFeedbackMsg('هذه النقلة تعطي تعادلاً — اختر نقلة تعطي كش ملك.');
      } else {
        setFeedbackMsg(null);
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

    // Check if there is a next step in a multi-move Ladder Mate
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

    // Puzzle Complete! Calculate 1-3 stars based on wrong attempts & hints
    const stars = wrongAttempts === 0 && hintsUsed === 0 ? 3 : wrongAttempts <= 1 ? 2 : 1;
    const gemsEarned = stars === 3 ? 10 : stars === 2 ? 7 : 5;
    soundEngine.playVictory();
    setSolvedStars(stars);
    onPuzzleSolved(puzzle, stars, gemsEarned, nextAttempts);
  };

  const handleManualHint = () => {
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
  };

  const handleReplay = () => {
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

  return (
    <div className="min-h-[calc(100dvh-3.5rem)] pb-28 pt-2 sm:pt-3 px-3 sm:px-6 bg-gradient-to-b from-emerald-50 to-amber-50/40">
      <div className="max-w-4xl mx-auto flex flex-col gap-2.5 sm:gap-3">
        {/* Compact Top Action Bar */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBackToMap}
            className="min-h-[44px] px-3 rounded-xl bg-white border border-emerald-200 hover:bg-emerald-50 text-emerald-900 font-bold text-sm flex items-center gap-1.5 shadow-xs whitespace-nowrap"
          >
            <ArrowRight className="w-4 h-4" />
            <span>المسار</span>
          </button>

          <div className="hidden sm:block text-center min-w-0">
            <div className="text-xs font-bold text-emerald-700 truncate">
              العالم {puzzle.world}: {worldMeta.titleAr} · المرحلة {puzzle.order}
            </div>
            <h1 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
              {puzzle.titleAr}
            </h1>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleVisionHelper}
              aria-label="تبديل مساعد الرؤية"
              className={`min-h-[44px] px-2.5 rounded-xl border text-xs font-bold flex items-center gap-1 whitespace-nowrap transition-colors ${
                settings.visionHelperEnabled
                  ? 'bg-sky-50 border-sky-300 text-sky-900'
                  : 'bg-white border-slate-200 text-slate-600'
              }`}
            >
              {settings.visionHelperEnabled ? <Eye className="w-4 h-4 text-sky-600" /> : <EyeOff className="w-4 h-4" />}
              <span className="hidden sm:inline">مساعد الرؤية</span>
            </button>

            <button
              type="button"
              onClick={handleManualHint}
              aria-label="تلميح"
              className="min-h-[44px] px-3 rounded-xl bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-950 font-bold text-xs sm:text-sm flex items-center gap-1 whitespace-nowrap"
            >
              <Lightbulb className="w-4 h-4 text-amber-600" />
              <span>تلميح</span>
            </button>

            <button
              type="button"
              onClick={handleReplay}
              aria-label="إعادة ضبط اللغز"
              className="min-h-[44px] min-w-[44px] rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Kid-Friendly Goal Instruction */}
        <div className="rounded-2xl bg-white border-2 border-emerald-200 px-3.5 py-2.5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-3">
          <div>
            <div className="sm:hidden text-[11px] font-bold text-emerald-700 mb-0.5">
              العالم {puzzle.world}: {worldMeta.titleAr} · {puzzle.order}. {puzzle.titleAr}
            </div>
            <p className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug">
              {puzzle.goalAr}
            </p>
          </div>
          {settings.visionHelperEnabled && (
            <span className="hidden md:inline-flex items-center gap-1 text-xs font-bold text-rose-700 whitespace-nowrap shrink-0">
              <ShieldAlert className="w-4 h-4" />
              <span>الدرع الأحمر = مربع مهدد</span>
            </span>
          )}
        </div>

        {/* Feedback / Hint Banner */}
        {(feedbackMsg || hintLevel === 2) && (
          <div
            role="status"
            className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-bold border ${
              feedbackTone === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            {feedbackMsg ?? puzzle.hintAr}
          </div>
        )}

        {/* 8x8 Interactive ChessBoard */}
        <div className="py-1">
          <ChessBoard
            fen={fen}
            playerColor="w"
            interactive={!isWaitingBot && solvedStars === null}
            showCoordinates={settings.showCoordinates}
            visionHelperEnabled={settings.visionHelperEnabled}
            showLegalDots={puzzle.order === 1 || hintLevel >= 1}
            shakingSquare={shakingSquare}
            lastMove={lastMove}
            hintFromSquare={hintFromSquare}
            hintToSquare={hintToSquare}
            onPieceSelect={handlePieceSelect}
            onMoveAttempt={(from, to) => executeMove(from, to)}
            onIllegalCheckClick={handleIllegalCheckClick}
          />
        </div>
      </div>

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

      {solvedStars !== null && (
        <CelebrationModal
          titleAr={puzzle.titleAr}
          starsEarned={solvedStars}
          gemsEarned={solvedStars === 3 ? 10 : solvedStars === 2 ? 7 : 5}
          hasNextLevel={hasNextLevel}
          onNextLevel={onNextLevel}
          onReplay={handleReplay}
          onBackToMap={onBackToMap}
        />
      )}
    </div>
  );
};
