'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import { ArrowLeft, Flame, Gem, RotateCcw, Volume2, Zap } from 'lucide-react';
import type { PlayerProgress, PlayerSettings, PuzzleLevel } from '@/lib/chess-types';
import { getDrillPool } from '@/lib/curriculum';
import { evaluateBlunderGuard, hasMissedFreeCapture } from '@/lib/chess-helpers';
import { soundEngine } from '@/lib/sound-effects';
import { getPraiseAudioKey } from '@/src/data/audioManifest';
import { voicePlayer } from '@/src/utils/voicePlayer';
import { ChessBoard } from './ChessBoard';

interface QuickDrillArenaProps {
  progress: PlayerProgress;
  settings: PlayerSettings;
  onDrillSolved: (gemsEarned: number) => void;
  onDrillAttemptTelemetry: (data: {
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
  onSessionTime: (minutes: number) => void;
}

export const QuickDrillArena: React.FC<QuickDrillArenaProps> = ({
  progress,
  settings,
  onDrillSolved,
  onDrillAttemptTelemetry,
  onSessionTime,
}) => {
  const drillPool = useMemo(() => getDrillPool(), []);
  const [drillIdx, setDrillIdx] = useState(0);
  const currentPuzzle = drillPool[drillIdx % drillPool.length];

  const [fen, setFen] = useState(currentPuzzle.fen);
  const [attempts, setAttempts] = useState(0);
  const [solved, setSolved] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [lastMove, setLastMove] = useState<{ from: Square; to: Square } | null>(null);
  const [shakingSquare, setShakingSquare] = useState<Square | null>(null);

  const attemptStartRef = useRef<number>(0);
  const sessionStartRef = useRef<number>(0);

  useEffect(() => {
    attemptStartRef.current = Date.now();
    sessionStartRef.current = Date.now();
    return () => {
      voicePlayer.stop();
      const elapsed = (Date.now() - sessionStartRef.current) / 60000;
      onSessionTime(elapsed);
    };
  }, [onSessionTime]);

  useEffect(() => {
    if (!settings.voiceCoachEnabled) return;
    const t = window.setTimeout(() => {
      voicePlayer.play('minigame_capture_all');
    }, 180);
    return () => window.clearTimeout(t);
  }, [settings.voiceCoachEnabled]);

  const advanceNextDrill = () => {
    voicePlayer.stop();
    const nextIdx = (drillIdx + 1) % drillPool.length;
    const nextPuzzle = drillPool[nextIdx];
    setDrillIdx(nextIdx);
    setFen(nextPuzzle.fen);
    setAttempts(0);
    setSolved(false);
    setFeedback(null);
    setLastMove(null);
    attemptStartRef.current = Date.now();
  };

  const handleMoveAttempt = (from: Square, to: Square) => {
    if (solved) return;
    const chess = new Chess(fen);
    const piece = chess.get(from);
    if (!piece) return;

    const decisionTimeMs = Date.now() - attemptStartRef.current;
    let played;
    try {
      played = chess.move({ from, to, promotion: 'q' });
    } catch {
      soundEngine.playError();
      return;
    }

    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);

    const isAccepted =
      currentPuzzle.acceptedMoves.some((m) => m.from === from && m.to === to) ||
      ((currentPuzzle.goalType === 'mate-in-1' || currentPuzzle.goalType === 'mate-avoid-stalemate') &&
        chess.isCheckmate());

    if (!isAccepted) {
      const blunder = evaluateBlunderGuard(fen, from, to, 'q');
      const missed = currentPuzzle.goalType === 'safe-capture' ? hasMissedFreeCapture(fen, from, to) : false;

      onDrillAttemptTelemetry({
        puzzle: currentPuzzle,
        piece: piece.type,
        isCorrect: false,
        decisionTimeMs,
        isHangingBlunder: blunder.isBlunder,
        missedFreeCapture: missed,
        checkIgnored: false,
        totalAttemptsOnPuzzle: nextAttempts,
        hintsUsedOnPuzzle: 0,
      });

      soundEngine.playError();
      setShakingSquare(from);
      window.setTimeout(() => setShakingSquare(null), 320);
      setFeedback(blunder.isBlunder ? blunder.reasonAr : null);
      attemptStartRef.current = Date.now();
      return;
    }

    // Correct!
    if (played.captured) soundEngine.playCapture();
    else soundEngine.playMove();
    soundEngine.playStar();

    setFen(chess.fen());
    setLastMove({ from, to });
    setSolved(true);
    setFeedback('ممتاز! إجابة سريعة وذكية (+3 جواهر)');
    if (settings.voiceCoachEnabled) {
      voicePlayer.play(getPraiseAudioKey(drillIdx));
    }

    onDrillAttemptTelemetry({
      puzzle: currentPuzzle,
      piece: piece.type,
      isCorrect: true,
      decisionTimeMs,
      isHangingBlunder: false,
      missedFreeCapture: false,
      checkIgnored: false,
      totalAttemptsOnPuzzle: nextAttempts,
      hintsUsedOnPuzzle: 0,
    });

    onDrillSolved(3);
  };

  return (
    <div className="min-h-[calc(100dvh-3.5rem)] pb-28 pt-3 px-3 sm:px-6 bg-gradient-to-b from-amber-50 to-emerald-50">
      <div className="max-w-4xl mx-auto space-y-3">
        {/* Drill Header */}
        <div className="rounded-2xl bg-white border-2 border-amber-300 px-4 py-3 flex items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
              <Zap className="w-6 h-6 fill-amber-500" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-extrabold text-slate-900">تحدي سريع 8×8</h1>
              <p className="text-xs font-bold text-slate-600">
                {currentPuzzle.goalType === 'safe-capture' ? 'صيد قطعة مجانية بأمان' : 'ضربة قاضية / تكتيك سريع'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-sm font-extrabold tabular-nums">
            <div className="flex items-center gap-1 text-orange-600" title="سلسلة الإنجاز">
              <Flame className="w-5 h-5 fill-orange-500" />
              <span>{progress.drillStreak}</span>
            </div>
            <div className="flex items-center gap-1 text-sky-600" title="مجموع التحديات المحلولة">
              <Gem className="w-4 h-4 fill-sky-400" />
              <span>{progress.totalDrillsSolved}</span>
            </div>
          </div>
        </div>

        {/* Prompt */}
        <div className="rounded-2xl bg-white border border-emerald-200 px-3.5 py-2.5 flex items-center justify-between gap-2.5">
          <button
            type="button"
            data-testid="quick-drill-replay-audio-btn"
            onClick={() => voicePlayer.play('minigame_capture_all', true)}
            aria-label="اسمع شرح التحدي مرة أخرى"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0 transition-colors"
          >
            <Volume2 className="w-5 h-5" />
          </button>
          <p className="flex-1 text-sm sm:text-base font-extrabold text-slate-900">{currentPuzzle.goalAr}</p>
          <button
            type="button"
            onClick={() => {
              setFen(currentPuzzle.fen);
              setFeedback(null);
            }}
            aria-label="إعادة اللغز"
            className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center shrink-0"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        {feedback && (
          <div
            role="status"
            className={`rounded-xl px-4 py-2 text-sm font-extrabold border flex items-center justify-between gap-3 ${
              solved
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            <span>{feedback}</span>
            {solved && (
              <button
                type="button"
                onClick={advanceNextDrill}
                className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm flex items-center gap-1.5 shrink-0"
              >
                <span>التحدي التالي</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        <ChessBoard
          fen={fen}
          playerColor="w"
          interactive={!solved}
          showCoordinates={settings.showCoordinates}
          visionHelperEnabled={settings.visionHelperEnabled}
          showLegalDots={false}
          shakingSquare={shakingSquare}
          lastMove={lastMove}
          onPieceSelect={() => soundEngine.playSelect()}
          onMoveAttempt={handleMoveAttempt}
        />
      </div>
    </div>
  );
};
