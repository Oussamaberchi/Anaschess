'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import {
  ArrowLeft,
  ArrowRight,
  Flame,
  Gem,
  Lightbulb,
  RotateCcw,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type { PlayerProgress, PlayerSettings, PuzzleLevel } from '@/lib/chess-types';
import { getDrillPool } from '@/lib/curriculum';
import { evaluateBlunderGuard, hasMissedFreeCapture } from '@/lib/chess-helpers';
import { computeSolveBadges } from '@/lib/board-badges';
import { soundEngine } from '@/lib/sound-effects';
import { getPraiseAudioKey } from '@/src/data/audioManifest';
import { voicePlayer } from '@/src/utils/voicePlayer';
import { ChessBoard } from './ChessBoard';
import { CoachSpeechSlot, type CoachBubbleTone } from './CoachSpeechSlot';

interface QuickDrillArenaProps {
  progress: PlayerProgress;
  settings: PlayerSettings;
  onToggleSound: () => void;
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
  onBackToHub?: () => void;
}

export const QuickDrillArena: React.FC<QuickDrillArenaProps> = ({
  progress,
  settings,
  onToggleSound,
  onDrillSolved,
  onDrillAttemptTelemetry,
  onSessionTime,
  onBackToHub,
}) => {
  const drillPool = useMemo(() => getDrillPool(), []);
  const [drillIdx, setDrillIdx] = useState(0);
  const currentPuzzle = drillPool[drillIdx % drillPool.length];

  const [fen, setFen] = useState(currentPuzzle.fen);
  const [attempts, setAttempts] = useState(0);
  const [solved, setSolved] = useState(false);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [lastMove, setLastMove] = useState<{ from: Square; to: Square } | null>(null);
  const [shakingSquare, setShakingSquare] = useState<Square | null>(null);
  const [previewFen, setPreviewFen] = useState<string | null>(null);
  const [attackArrow, setAttackArrow] = useState<{ from: Square; to: Square } | null>(null);
  const [dangerAttackers, setDangerAttackers] = useState<Square[]>([]);
  const [suboptimalSquare, setSuboptimalSquare] = useState<Square | null>(null);

  const attemptStartRef = useRef<number>(0);
  const sessionStartRef = useRef<number>(0);
  const snapBackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    attemptStartRef.current = Date.now();
    sessionStartRef.current = Date.now();
    return () => {
      if (snapBackTimerRef.current !== null) {
        window.clearTimeout(snapBackTimerRef.current);
      }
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

  const squareBadges = useMemo(() => {
    if (!solved) return {};
    return computeSolveBadges(fen, lastMove?.to ?? null, 'w');
  }, [solved, fen, lastMove]);

  const advanceNextDrill = () => {
    if (!solved) return;
    soundEngine.playSelect();
    voicePlayer.stop();
    const nextIdx = (drillIdx + 1) % drillPool.length;
    const nextPuzzle = drillPool[nextIdx];
    setDrillIdx(nextIdx);
    setFen(nextPuzzle.fen);
    setAttempts(0);
    setSolved(false);
    setHintLevel(0);
    setFeedback(null);
    setLastMove(null);
    attemptStartRef.current = Date.now();
  };

  const handleRestart = () => {
    soundEngine.playSelect();
    voicePlayer.stop();
    setFen(currentPuzzle.fen);
    setSolved(false);
    setHintLevel(0);
    setFeedback(null);
    setLastMove(null);
    attemptStartRef.current = Date.now();
  };

  const handleHint = () => {
    if (solved) return;
    soundEngine.playSelect();
    const next: 1 | 2 = hintLevel === 0 ? 1 : 2;
    setHintLevel(next);
    if (settings.voiceCoachEnabled) {
      voicePlayer.play('hint_prompt', true);
    }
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
      ((currentPuzzle.goalType === 'mate-in-1' ||
        currentPuzzle.goalType === 'mate-avoid-stalemate') &&
        chess.isCheckmate());

    if (!isAccepted) {
      const blunder = evaluateBlunderGuard(fen, from, to, 'q');
      const missed =
        currentPuzzle.goalType === 'safe-capture' ? hasMissedFreeCapture(fen, from, to) : false;

      onDrillAttemptTelemetry({
        puzzle: currentPuzzle,
        piece: piece.type,
        isCorrect: false,
        decisionTimeMs,
        isHangingBlunder: blunder.isBlunder,
        missedFreeCapture: missed,
        checkIgnored: false,
        totalAttemptsOnPuzzle: nextAttempts,
        hintsUsedOnPuzzle: hintLevel,
      });

      const directAttackers = chess.attackers(to, 'b');
      const resolvedAttackers =
        directAttackers.length > 0 ? directAttackers : blunder.attackers;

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
        setFeedback(blunder.isBlunder ? blunder.reasonAr : 'انتبه! هذا المربع مهدّد بقطعة الخصم.');
        attemptStartRef.current = Date.now();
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
      if (settings.voiceCoachEnabled) {
        voicePlayer.play('retry_better', true);
      }
      setShakingSquare(from);
      window.setTimeout(() => setShakingSquare(null), 320);
      setFeedback('حاول نقلة أذكى يا بطل!');
      attemptStartRef.current = Date.now();
      return;
    }

    if (played.captured) soundEngine.playCapture();
    else soundEngine.playMove();
    soundEngine.playStar();

    setFen(chess.fen());
    setLastMove({ from, to });
    setSolved(true);
    setHintLevel(0);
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
      hintsUsedOnPuzzle: hintLevel,
    });

    onDrillSolved(3);
  };

  const coachDisplay: { title: string | null; text: string; tone: CoachBubbleTone } = solved
    ? {
        title: 'أحسنت يا أنس!',
        text: feedback ?? 'إجابة سريعة وذكية (+3 جواهر)',
        tone: 'success',
      }
    : feedback
    ? {
        title: null,
        text: feedback,
        tone: 'warning',
      }
    : hintLevel > 0
    ? {
        title: 'تلميح المدرب',
        text: currentPuzzle.hintAr,
        tone: 'hint',
      }
    : {
        title: null,
        text: currentPuzzle.goalAr,
        tone: 'neutral',
      };

  const progressPercent = Math.round((((drillIdx % drillPool.length) + (solved ? 1 : 0)) / drillPool.length) * 100);

  return (
    <div
      data-testid="quick-drill-screen"
      className={`${
        onBackToHub ? 'h-[100dvh]' : 'h-[calc(100dvh-4rem)]'
      } overflow-hidden flex flex-col justify-between bg-[#262421] text-white`}
    >
      {/* 1. TOP BAR (Strict Fixed h-12) */}
      <header className="h-12 shrink-0 w-full max-w-[480px] mx-auto px-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {onBackToHub && (
            <button
              type="button"
              data-testid="quick-drill-back-btn"
              onClick={() => {
                soundEngine.playSelect();
                voicePlayer.stop();
                onBackToHub();
              }}
              aria-label="العودة لألعاب الذكاء"
              className="w-10 h-10 rounded-xl hover:bg-white/10 text-[#C3C1BE] hover:text-white flex items-center justify-center shrink-0 transition-colors"
            >
              <ArrowRight className="w-5 h-5" />
            </button>
          )}
          <Zap className="w-5 h-5 text-amber-400 fill-amber-400 shrink-0" />
          <span className="text-sm sm:text-base font-extrabold text-white">تحدي سريع</span>
        </div>

        <div className="flex items-center gap-3 text-xs sm:text-sm font-extrabold tabular-nums">
          <span className="flex items-center gap-1 text-orange-400" title="سلسلة الإنجاز">
            <Flame className="w-4 h-4 fill-orange-400" />
            <span>{progress.drillStreak}</span>
          </span>
          <span className="flex items-center gap-1 text-sky-400" title="مجموع التحديات المحلولة">
            <Gem className="w-4 h-4 fill-sky-400" />
            <span>{progress.totalDrillsSolved}</span>
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleSound}
          aria-label={settings.soundEnabled ? 'كتم الصوت' : 'تشغيل الصوت'}
          className="w-10 h-10 rounded-xl hover:bg-white/10 text-[#C3C1BE] hover:text-white flex items-center justify-center shrink-0 transition-colors"
        >
          {settings.soundEnabled ? (
            <Volume2 className="w-5 h-5" />
          ) : (
            <VolumeX className="w-5 h-5" />
          )}
        </button>
      </header>

      {/* 2. COACH SPEECH SLOT (Strict Fixed h-[84px] shrink-0) */}
      <CoachSpeechSlot
        title={coachDisplay.title}
        text={coachDisplay.text}
        tone={coachDisplay.tone}
        speakButtonTestId="quick-drill-replay-audio-btn"
        onReplayVoice={() =>
          voicePlayer.play(solved ? getPraiseAudioKey(drillIdx) : 'minigame_capture_all', true)
        }
      />

      {/* 3. CHESSBOARD ZONE */}
      <div
        className={`relative w-full ${
          onBackToHub
            ? 'max-w-[min(480px,calc(100dvh-268px))]'
            : 'max-w-[min(460px,calc(100dvh-332px))]'
        } mx-auto aspect-square shrink-0`}
      >
        <ChessBoard
          fen={previewFen ?? fen}
          playerColor="w"
          className="relative select-none w-full h-full aspect-square"
          interactive={!solved && !previewFen}
          showCoordinates={settings.showCoordinates}
          visionHelperEnabled={settings.visionHelperEnabled}
          showLegalDots={!solved && !previewFen && hintLevel >= 1}
          shakingSquare={shakingSquare}
          lastMove={lastMove}
          suboptimalSquare={suboptimalSquare}
          attackArrow={attackArrow}
          blunderAttackerSquares={dangerAttackers}
          hintFromSquare={!solved && hintLevel >= 1 ? currentPuzzle.acceptedMoves[0]?.from ?? null : null}
          hintToSquare={!solved && hintLevel >= 2 ? currentPuzzle.acceptedMoves[0]?.to ?? null : null}
          squareBadges={squareBadges}
          onPieceSelect={() => soundEngine.playSelect()}
          onMoveAttempt={handleMoveAttempt}
        />
      </div>

      {/* 4. BOTTOM ACTION DOCK (Strict Fixed h-[124px] shrink-0) */}
      <footer className="h-[124px] shrink-0 w-full max-w-[480px] mx-auto px-3 pt-2 pb-3 flex flex-col justify-between bg-[#262421]">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-extrabold tabular-nums">
            <span className="text-white">
              {currentPuzzle.goalType === 'safe-capture' ? 'صيد قطعة مجانية' : 'تكتيك سريع'}
            </span>
            <span dir="ltr" className="text-[#C3C1BE]">
              {`${(drillIdx % drillPool.length) + 1} / ${drillPool.length}`}
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-[#3C3A37] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#81B64C] transition-all duration-300"
              style={{ width: `${Math.max(8, progressPercent)}%` }}
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRestart}
            aria-label="إعادة"
            className="w-[66px] h-[54px] rounded-xl text-[#BABABA] hover:text-white hover:bg-white/10 active:scale-95 flex flex-col items-center justify-center gap-0.5 shrink-0 transition-all"
          >
            <RotateCcw className="w-5 h-5" />
            <span className="text-[11px] font-bold leading-none">إعادة</span>
          </button>

          <button
            type="button"
            disabled={solved}
            onClick={handleHint}
            aria-label="تلميح"
            className={`w-[66px] h-[54px] rounded-xl flex flex-col items-center justify-center gap-0.5 shrink-0 transition-all ${
              solved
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
            data-testid="quick-drill-next-btn"
            disabled={!solved}
            onClick={advanceNextDrill}
            className={`flex-1 h-[54px] rounded-xl font-extrabold text-base sm:text-lg border-b-4 flex items-center justify-center gap-2 transition-all ${
              solved
                ? 'bg-[#81B64C] hover:bg-[#91C75C] active:translate-y-0.5 text-white border-[#5D8735] shadow-[0_4px_14px_rgba(129,182,76,0.35)]'
                : 'bg-[#3D3B38] text-[#7D7B78] border-[#2F2D2B] cursor-not-allowed'
            }`}
          >
            <span>التالي</span>
            <ArrowLeft className="w-5 h-5" />
          </button>
        </div>
      </footer>
    </div>
  );
};
