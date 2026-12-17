'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type PieceSymbol, type Square } from 'chess.js';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  Eye,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Swords,
  Trophy,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { BotLevel, MatchMode, PlayerSettings } from '@/lib/chess-types';
import { MATCH_MODES } from '@/lib/chess-bot';
import {
  BOT_PROFILES,
  chooseOfflineBotMove,
  computeUndoMatchHistory,
  evaluateMatchGameOver,
  getBotProfile,
  type ActiveBotId,
  type MatchSnapshot,
} from '@/src/engine/botAI';
import { computeSolveBadges, type SquareBadgesMap } from '@/lib/board-badges';
import { evaluateBlunderGuard, hasMissedFreeCapture } from '@/lib/chess-helpers';
import { soundEngine } from '@/lib/sound-effects';
import type { AudioKey } from '@/src/data/audioManifest';
import { voicePlayer } from '@/src/utils/voicePlayer';
import { ChessBoard } from './ChessBoard';
import { ChessPieceSvg } from './ChessPieces';
import { CoachSpeechSlot, type CoachBubbleTone } from './CoachSpeechSlot';
import { BotAvatar } from './BotAvatar';

interface RealMatchArenaProps {
  settings: PlayerSettings;
  onToggleSound: () => void;
  onActiveMatchChange?: (isActive: boolean) => void;
  onRecordMatchMove: (
    piece: PieceSymbol,
    options: {
      decisionTimeMs: number;
      blunderGuardTriggered?: boolean;
      missedFreeCapture?: boolean;
      checkIgnored?: boolean;
    }
  ) => void;
  onMatchComplete: (data: {
    mode: MatchMode;
    botLevel: BotLevel;
    result: 'win' | 'loss' | 'draw';
    totalMoves: number;
    blundersTriggered: number;
    pgn: string;
    gemsEarned: number;
  }) => void;
  onSessionTime: (minutes: number) => void;
}

type MatchStatus = 'setup' | 'playing' | 'ended';

interface PendingBlunderPrompt {
  from: Square;
  to: Square;
  promotion?: 'q' | 'r' | 'b' | 'n';
  attackers: Square[];
  reasonAr: string;
  piece: PieceSymbol;
  decisionTimeMs: number;
}

const PROMOTION_CHOICES: Array<{ type: 'q' | 'r' | 'b' | 'n'; labelAr: string }> = [
  { type: 'q', labelAr: 'الوزير' },
  { type: 'r', labelAr: 'القلعة' },
  { type: 'b', labelAr: 'الفيل' },
  { type: 'n', labelAr: 'الحصان' },
];

export const RealMatchArena: React.FC<RealMatchArenaProps> = ({
  settings,
  onToggleSound,
  onActiveMatchChange,
  onRecordMatchMove,
  onMatchComplete,
  onSessionTime,
}) => {
  const [selectedMode, setSelectedMode] = useState<MatchMode>('full');
  const [selectedBot, setSelectedBot] = useState<ActiveBotId>('cat');
  const [gameStatus, setGameStatus] = useState<MatchStatus>('setup');

  const initialFen = MATCH_MODES[3].fen;
  const [fen, setFen] = useState<string>(initialFen);
  const [historySnapshots, setHistorySnapshots] = useState<MatchSnapshot[]>([
    { fen: initialFen, pgn: '', lastMove: null },
  ]);
  const [lastMove, setLastMove] = useState<{ from: Square; to: Square } | null>(null);
  const [blundersTriggered, setBlundersTriggered] = useState(0);
  const [pendingBlunder, setPendingBlunder] = useState<PendingBlunderPrompt | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: Square; to: Square } | null>(
    null
  );
  const [coachNotice, setCoachNotice] = useState<string | null>(null);
  const [squareBadges, setSquareBadges] = useState<SquareBadgesMap>({});
  const [viewingFinalBoard, setViewingFinalBoard] = useState(false);
  const [matchResult, setMatchResult] = useState<{
    result: 'win' | 'loss' | 'draw';
    reasonAr: string;
    gemsEarned: number;
    totalMoves: number;
  } | null>(null);

  // Live chess.js instance preserves full PGN move history for threefold repetition & 50-move draws
  const chessRef = useRef<Chess>(new Chess(initialFen));
  const turnStartRef = useRef<number>(0);
  const sessionStartRef = useRef<number>(0);
  const blundersCountRef = useRef<number>(0);
  const selectedModeRef = useRef<MatchMode>(selectedMode);
  const selectedBotRef = useRef<ActiveBotId>(selectedBot);

  // Stabilize parent callback refs so parent re-renders NEVER cancel in-flight effects or timers
  const onSessionTimeRef = useRef(onSessionTime);
  const onMatchCompleteRef = useRef(onMatchComplete);
  const onActiveMatchChangeRef = useRef(onActiveMatchChange);

  useEffect(() => {
    onSessionTimeRef.current = onSessionTime;
  }, [onSessionTime]);

  useEffect(() => {
    onMatchCompleteRef.current = onMatchComplete;
  }, [onMatchComplete]);

  useEffect(() => {
    onActiveMatchChangeRef.current = onActiveMatchChange;
  }, [onActiveMatchChange]);

  useEffect(() => {
    selectedModeRef.current = selectedMode;
  }, [selectedMode]);

  useEffect(() => {
    selectedBotRef.current = selectedBot;
  }, [selectedBot]);

  useEffect(() => {
    blundersCountRef.current = blundersTriggered;
  }, [blundersTriggered]);

  // Notify app shell when active full-screen match mode toggles
  useEffect(() => {
    onActiveMatchChangeRef.current?.(gameStatus !== 'setup');
  }, [gameStatus]);

  // Mount/unmount session timer ONLY — never re-runs on parent re-renders
  useEffect(() => {
    turnStartRef.current = Date.now();
    sessionStartRef.current = Date.now();
    return () => {
      voicePlayer.stop();
      onActiveMatchChangeRef.current?.(false);
      const elapsed = (Date.now() - sessionStartRef.current) / 60000;
      onSessionTimeRef.current(elapsed);
    };
  }, []);

  const activeMatchIntroAudioKey: AudioKey =
    selectedMode === 'pawns' ? 'minigame_pawn_wars' : 'minigame_friendly_bot';

  const activeModeMeta = useMemo(
    () => MATCH_MODES.find((m) => m.id === selectedMode) ?? MATCH_MODES[3],
    [selectedMode]
  );
  const activeBotMeta = useMemo(() => getBotProfile(selectedBot), [selectedBot]);

  const currentTurn = useMemo(() => {
    try {
      return new Chess(fen).turn();
    } catch {
      return 'w';
    }
  }, [fen]);

  const isBotThinking = gameStatus === 'playing' && currentTurn === 'b';

  const isPlayerInCheck = useMemo(() => {
    try {
      const c = new Chess(fen);
      return c.turn() === 'w' && c.isCheck();
    } catch {
      return false;
    }
  }, [fen]);

  const totalPliesPlayed = Math.max(0, historySnapshots.length - 1);
  const canUndo = gameStatus === 'playing' && historySnapshots.length > 1;

  // Captured pieces relative to starting mode FEN
  const capturedSummary = useMemo(() => {
    const startCounts: Record<'w' | 'b', PieceSymbol[]> = { w: [], b: [] };
    const currentCounts: Record<'w' | 'b', PieceSymbol[]> = { w: [], b: [] };

    try {
      const startBoard = new Chess(activeModeMeta.fen).board().flat().filter(Boolean);
      const curBoard = new Chess(fen).board().flat().filter(Boolean);

      for (const p of startBoard) {
        if (p && p.type !== 'k') startCounts[p.color].push(p.type);
      }
      for (const p of curBoard) {
        if (p && p.type !== 'k') currentCounts[p.color].push(p.type);
      }
    } catch {
      return { capturedByWhite: [] as PieceSymbol[], capturedByBlack: [] as PieceSymbol[] };
    }

    const diff = (startList: PieceSymbol[], curList: PieceSymbol[]) => {
      const rem = [...curList];
      const lost: PieceSymbol[] = [];
      for (const item of startList) {
        const idx = rem.indexOf(item);
        if (idx >= 0) rem.splice(idx, 1);
        else lost.push(item);
      }
      return lost;
    };

    return {
      capturedByWhite: diff(startCounts.b, currentCounts.b),
      capturedByBlack: diff(startCounts.w, currentCounts.w),
    };
  }, [activeModeMeta.fen, fen]);

  const finishGame = useCallback(
    (
      result: 'win' | 'loss' | 'draw',
      reasonAr: string,
      game: Chess,
      finalMoveTo?: Square | null
    ) => {
      const gemsEarned = result === 'win' ? 15 : result === 'draw' ? 8 : 3;
      if (result === 'win') soundEngine.playVictory();
      else if (result === 'draw') soundEngine.playStar();
      else soundEngine.playError();

      if (game.isCheckmate() && finalMoveTo) {
        const winnerColor = game.turn() === 'b' ? 'w' : 'b';
        setSquareBadges(computeSolveBadges(game.fen(), finalMoveTo, winnerColor));
      } else {
        setSquareBadges({});
      }

      const totalMoves = game.history().length;
      setMatchResult({ result, reasonAr, gemsEarned, totalMoves });
      setViewingFinalBoard(false);
      setPendingBlunder(null);
      setPendingPromotion(null);
      setGameStatus('ended');
      onMatchCompleteRef.current({
        mode: selectedModeRef.current,
        botLevel: selectedBotRef.current,
        result,
        totalMoves,
        blundersTriggered: blundersCountRef.current,
        pgn: game.pgn(),
        gemsEarned,
      });
    },
    []
  );

  const checkGameOverAndNotify = useCallback(
    (game: Chess, finalMoveTo?: Square | null): boolean => {
      const evalOver = evaluateMatchGameOver(game, 'w');
      if (!evalOver.isOver || !evalOver.result || !evalOver.reasonAr) return false;
      finishGame(evalOver.result, evalOver.reasonAr, game, finalMoveTo);
      return true;
    },
    [finishGame]
  );

  /**
   * Bulletproof React Turn Loop for Bot Reply:
   * Strictly depends on [fen, gameStatus, selectedBot] with a `let cancelled = false` cleanup guard
   * and natural 500ms thinking delay (100% immune to React 18/19 StrictMode double-fire).
   */
  useEffect(() => {
    if (gameStatus !== 'playing') return;

    let probe: Chess;
    try {
      probe = new Chess(fen);
    } catch {
      return;
    }

    if (probe.turn() !== 'b' || probe.isGameOver()) {
      return;
    }

    let cancelled = false;

    const timerId = window.setTimeout(() => {
      if (cancelled) return;

      try {
        const chosenMove = chooseOfflineBotMove(fen, selectedBot);
        if (cancelled) return;

        // Sync live chessRef to current FEN if needed while preserving PGN history
        const liveGame = chessRef.current;
        if (liveGame.fen() !== fen) {
          liveGame.load(fen);
        }

        if (!chosenMove) {
          checkGameOverAndNotify(liveGame, null);
          return;
        }

        const executed = liveGame.move({
          from: chosenMove.from,
          to: chosenMove.to,
          promotion: chosenMove.promotion,
        });

        if (!executed) {
          // Absolute last-resort fallback: play first legal move directly on liveGame
          const fallbackMoves = liveGame.moves({ verbose: true });
          if (fallbackMoves.length === 0) {
            checkGameOverAndNotify(liveGame, null);
            return;
          }
          const fb = liveGame.move(fallbackMoves[0]);
          const fbFen = liveGame.fen();
          const fbPgn = liveGame.pgn();
          const fbLast = { from: fb.from, to: fb.to };
          setHistorySnapshots((prev) => [...prev, { fen: fbFen, pgn: fbPgn, lastMove: fbLast }]);
          setFen(fbFen);
          setLastMove(fbLast);
          turnStartRef.current = Date.now();
          soundEngine.playMove();
          checkGameOverAndNotify(liveGame, fb.to);
          return;
        }

        const nextFen = liveGame.fen();
        const nextPgn = liveGame.pgn();
        const nextLastMove = { from: executed.from, to: executed.to };

        setHistorySnapshots((prev) => [
          ...prev,
          { fen: nextFen, pgn: nextPgn, lastMove: nextLastMove },
        ]);
        setFen(nextFen);
        setLastMove(nextLastMove);
        turnStartRef.current = Date.now();

        if (liveGame.isCheck()) {
          soundEngine.playCheck();
          setCoachNotice('انتبه يا أنس! ملكك في حالة كش!');
        } else if (executed.captured) {
          soundEngine.playCapture();
          setCoachNotice(null);
        } else {
          soundEngine.playMove();
          setCoachNotice(null);
        }

        checkGameOverAndNotify(liveGame, executed.to);
      } catch {
        // Fallback safety: attempt first legal move so turn never stalls
        if (!cancelled) {
          try {
            const liveGame = chessRef.current;
            if (liveGame.fen() !== fen) liveGame.load(fen);
            const fallbackMoves = liveGame.moves({ verbose: true });
            if (fallbackMoves.length > 0) {
              const fb = liveGame.move(fallbackMoves[0]);
              const fbFen = liveGame.fen();
              const fbPgn = liveGame.pgn();
              const fbLast = { from: fb.from, to: fb.to };
              setHistorySnapshots((prev) => [...prev, { fen: fbFen, pgn: fbPgn, lastMove: fbLast }]);
              setFen(fbFen);
              setLastMove(fbLast);
              turnStartRef.current = Date.now();
            } else {
              checkGameOverAndNotify(liveGame, null);
            }
          } catch {
            // Unrecoverable invalid FEN
          }
        }
      }
    }, 500);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
    // Strictly depend on [fen, gameStatus, selectedBot] per architecture guard
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fen, gameStatus, selectedBot]);

  const startMatch = (mode: MatchMode = selectedMode, bot: ActiveBotId = selectedBot) => {
    const modeCfg = MATCH_MODES.find((m) => m.id === mode) ?? MATCH_MODES[3];
    const fresh = new Chess(modeCfg.fen);
    chessRef.current = fresh;
    const startFen = fresh.fen();

    setSelectedMode(mode);
    setSelectedBot(bot);
    setFen(startFen);
    setHistorySnapshots([{ fen: startFen, pgn: '', lastMove: null }]);
    setLastMove(null);
    setBlundersTriggered(0);
    setPendingBlunder(null);
    setPendingPromotion(null);
    setMatchResult(null);
    setCoachNotice(null);
    setSquareBadges({});
    setViewingFinalBoard(false);
    setGameStatus('playing');
    turnStartRef.current = Date.now();
    soundEngine.playSelect();

    if (settings.voiceCoachEnabled) {
      const introKey: AudioKey = mode === 'pawns' ? 'minigame_pawn_wars' : 'minigame_friendly_bot';
      voicePlayer.play(introKey);
    }
  };

  const handleUndoMove = () => {
    if (!canUndo) return;
    const undoResult = computeUndoMatchHistory(historySnapshots, currentTurn);
    if (!undoResult) return;

    const { nextSnapshots, restored } = undoResult;
    const rebuilt = new Chess(activeModeMeta.fen);
    if (restored.pgn.trim().length > 0) {
      try {
        rebuilt.loadPgn(restored.pgn);
      } catch {
        rebuilt.load(restored.fen);
      }
    } else {
      rebuilt.load(restored.fen);
    }

    chessRef.current = rebuilt;
    setHistorySnapshots(nextSnapshots);
    setFen(restored.fen);
    setLastMove(restored.lastMove);
    setPendingBlunder(null);
    setPendingPromotion(null);
    setCoachNotice('تم التراجع عن النقلة — جرّب خطة جديدة يا بطل!');
    setSquareBadges({});
    turnStartRef.current = Date.now();
    soundEngine.playSelect();
  };

  const commitPlayerMove = (
    from: Square,
    to: Square,
    promotion: 'q' | 'r' | 'b' | 'n' | undefined,
    piece: PieceSymbol,
    decisionTimeMs: number,
    blunderTriggeredHere: boolean
  ) => {
    const game = chessRef.current;
    if (game.fen() !== fen) {
      game.load(fen);
    }
    const prevFen = game.fen();
    const missedCapture = hasMissedFreeCapture(prevFen, from, to);

    let played;
    try {
      played = game.move({ from, to, promotion });
    } catch {
      soundEngine.playError();
      return;
    }

    if (!played) {
      soundEngine.playError();
      return;
    }

    onRecordMatchMove(piece, {
      decisionTimeMs,
      blunderGuardTriggered: blunderTriggeredHere,
      missedFreeCapture: missedCapture,
      checkIgnored: false,
    });

    if (game.isCheck()) {
      soundEngine.playCheck();
    } else if (played.captured) {
      soundEngine.playCapture();
    } else {
      soundEngine.playMove();
    }

    const nextFen = game.fen();
    const nextPgn = game.pgn();
    const nextLastMove = { from: played.from, to: played.to };

    setHistorySnapshots((prev) => [
      ...prev,
      { fen: nextFen, pgn: nextPgn, lastMove: nextLastMove },
    ]);
    setFen(nextFen);
    setLastMove(nextLastMove);
    setCoachNotice(null);

    // If not game over, the [fen, gameStatus, selectedBot] useEffect automatically runs Black's reply!
    checkGameOverAndNotify(game, played.to);
  };

  const handleMoveAttempt = (from: Square, to: Square, promotion?: 'q' | 'r' | 'b' | 'n') => {
    if (gameStatus !== 'playing' || isBotThinking || pendingBlunder || currentTurn !== 'w') return;

    const game = chessRef.current;
    if (game.fen() !== fen) {
      game.load(fen);
    }
    const movingPiece = game.get(from);
    if (!movingPiece || movingPiece.color !== 'w') return;

    // Promotion check (White pawn reaching 8th rank)
    if (movingPiece.type === 'p' && to[1] === '8' && !promotion) {
      const legalPromos = game
        .moves({ square: from, verbose: true })
        .filter((m) => m.to === to && Boolean(m.promotion));
      if (legalPromos.length > 0) {
        soundEngine.playSelect();
        setPendingPromotion({ from, to });
        return;
      }
    }

    const decisionTimeMs = Date.now() - turnStartRef.current;

    // Blunder Guard ("حارس التسرع")
    if (settings.blunderGuardEnabled) {
      const blunder = evaluateBlunderGuard(game.fen(), from, to, promotion ?? 'q');
      if (blunder.isBlunder) {
        setBlundersTriggered((prev) => prev + 1);
        soundEngine.playBlunderAlert();
        setPendingBlunder({
          from,
          to,
          promotion,
          attackers: blunder.attackers,
          reasonAr: blunder.reasonAr,
          piece: movingPiece.type,
          decisionTimeMs,
        });
        return;
      }
    }

    commitPlayerMove(from, to, promotion, movingPiece.type, decisionTimeMs, false);
  };

  const handleIllegalCheckClick = () => {
    soundEngine.playError();
    setCoachNotice('الملك في كش! احمِ ملكك أو أبعِده أولاً.');
    onRecordMatchMove('k', {
      decisionTimeMs: Date.now() - turnStartRef.current,
      checkIgnored: true,
    });
  };

  // Fixed-height Coach Speech Slot state (0px layout shift across every match state)
  const coachDisplay = useMemo((): {
    title: string | null;
    text: string;
    tone: CoachBubbleTone;
    isThinking: boolean;
  } => {
    if (gameStatus === 'ended' && matchResult) {
      return {
        title:
          matchResult.result === 'win'
            ? 'فوز رائع يا أنس!'
            : matchResult.result === 'draw'
            ? 'تعادل مشرف!'
            : 'أحسنت المحاولة!',
        text: matchResult.reasonAr,
        tone: matchResult.result === 'win' ? 'success' : matchResult.result === 'draw' ? 'demo' : 'neutral',
        isThinking: false,
      };
    }
    if (pendingPromotion) {
      return {
        title: 'ترقية البيدق!',
        text: 'وصل جنديك للصف الأخير — اختر قطعة قوية!',
        tone: 'demo',
        isThinking: false,
      };
    }
    if (pendingBlunder) {
      return {
        title: 'تنبيه حارس التسرع',
        text: pendingBlunder.reasonAr,
        tone: 'warning',
        isThinking: false,
      };
    }
    if (isBotThinking || currentTurn === 'b') {
      return {
        title: `${activeBotMeta.nameAr} يفكر...`,
        text: 'انتظر لحظة بينما يختار الخصم نقلته القادمة.',
        tone: 'neutral',
        isThinking: true,
      };
    }
    if (isPlayerInCheck) {
      return {
        title: 'ملكك في كش!',
        text: coachNotice ?? 'انتبه يا أنس! احمِ ملكك أو حرّكه لمربع آمن.',
        tone: 'warning',
        isThinking: false,
      };
    }
    if (coachNotice) {
      return {
        title: null,
        text: coachNotice,
        tone: 'hint',
        isThinking: false,
      };
    }
    return {
      title: 'دورك يا أنس!',
      text: `أنت تلعب بالأبيض ضد ${activeBotMeta.nameAr} — اختر نقلة ذكية.`,
      tone: 'neutral',
      isThinking: false,
    };
  }, [
    gameStatus,
    matchResult,
    pendingPromotion,
    pendingBlunder,
    isBotThinking,
    currentTurn,
    activeBotMeta.nameAr,
    isPlayerInCheck,
    coachNotice,
  ]);

  // ==================== SETUP LOBBY SCREEN ====================
  if (gameStatus === 'setup') {
    return (
      <div
        data-testid="bot-match-setup"
        className="min-h-[calc(100dvh-3.5rem)] pb-28 pt-4 px-3 sm:px-6 bg-gradient-to-b from-emerald-50 to-sky-50/40"
      >
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="rounded-3xl bg-white border-2 border-emerald-200 p-5 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <Swords className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                  مباراة ضد البوتات 8×8
                </h1>
                <p className="text-xs sm:text-sm font-medium text-slate-600">
                  العب مباراة شطرنج كاملة بدون إنترنت ضد 4 مستويات ممتعة ومناسبة للأطفال!
                </p>
              </div>
            </div>
          </div>

          {/* Step 1: 4 Progressive Match Modes */}
          <section aria-label="اختر نوع المباراة" className="space-y-3">
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 px-1">
              1. اختر مرحلة المباراة:
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {MATCH_MODES.map((mode) => {
                const active = selectedMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    data-testid={`match-mode-${mode.id}`}
                    onClick={() => {
                      soundEngine.playSelect();
                      setSelectedMode(mode.id);
                    }}
                    className={`text-right rounded-2xl p-4 border-2 transition-all ${
                      active
                        ? 'bg-emerald-50 border-emerald-600 shadow-sm'
                        : 'bg-white border-slate-200 hover:border-emerald-300'
                    }`}
                  >
                    <div className="font-extrabold text-base text-slate-900 mb-1">
                      {mode.titleAr}
                    </div>
                    <p className="text-xs sm:text-sm font-medium text-slate-600">
                      {mode.subtitleAr}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Step 2: 4 Calibrated Offline Bots */}
          <section aria-label="اختر الخصم" className="space-y-3">
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 px-1">
              2. اختر المنافس الذكي:
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {BOT_PROFILES.map((bot) => {
                const active = selectedBot === bot.id;
                return (
                  <button
                    key={bot.id}
                    type="button"
                    data-testid={`bot-card-${bot.id}`}
                    onClick={() => {
                      soundEngine.playSelect();
                      setSelectedBot(bot.id);
                    }}
                    className={`text-right rounded-2xl p-4 border-2 transition-all flex flex-col justify-between ${
                      active
                        ? 'bg-amber-50 border-amber-500 shadow-sm'
                        : 'bg-white border-slate-200 hover:border-amber-300'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <BotAvatar
                        botId={bot.id}
                        className="w-14 h-14 rounded-2xl border border-slate-200/80"
                        testId={`bot-lobby-avatar-${bot.id}`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-extrabold text-base text-slate-900 truncate">
                            {bot.nameAr}
                          </span>
                          <span className="text-xs font-mono font-extrabold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md shrink-0">
                            {bot.eloLabel}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                          <span
                            className="text-[11px] font-extrabold px-2 py-0.5 rounded-md text-white"
                            style={{ backgroundColor: bot.accentColor }}
                          >
                            {bot.tierAr}
                          </span>
                          <span className="text-xs font-bold text-emerald-700">{bot.ageLabel}</span>
                        </div>
                        <p className="text-xs font-medium text-slate-600 leading-relaxed">
                          {bot.descriptionAr}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <button
            type="button"
            data-testid="start-bot-match-btn"
            onClick={() => startMatch(selectedMode, selectedBot)}
            className="w-full min-h-[56px] rounded-2xl bg-[#81B64C] hover:bg-[#91C75C] text-white text-lg font-extrabold flex items-center justify-center gap-2 border-b-4 border-[#5D8735] active:translate-y-0.5 transition-all"
          >
            <Play className="w-5 h-5 fill-white" />
            <span>ابدأ المباراة ضد {activeBotMeta.nameAr}!</span>
          </button>
        </div>
      </div>
    );
  }

  // ==================== IMMERSIVE FIXED-VIEWPORT ACTIVE MATCH SCREEN ====================
  return (
    <div
      data-testid="bot-match-active"
      data-bot-id={selectedBot}
      data-turn={currentTurn}
      data-thinking={isBotThinking ? 'true' : 'false'}
      className="h-[100dvh] overflow-hidden flex flex-col justify-between bg-[#262421] text-white"
    >
      {/* 1. Top Bar (fixed h-12) */}
      <header className="h-12 shrink-0 w-full max-w-[480px] mx-auto px-2.5 flex items-center justify-between">
        <button
          type="button"
          data-testid="match-back-to-lobby-btn"
          onClick={() => {
            voicePlayer.stop();
            soundEngine.playSelect();
            setGameStatus('setup');
          }}
          aria-label="العودة لاختيار الخصم"
          className="w-10 h-10 rounded-xl hover:bg-white/10 text-[#C3C1BE] hover:text-white flex items-center justify-center transition-colors shrink-0"
        >
          <ArrowRight className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 min-w-0 px-2">
          <BotAvatar
            botId={selectedBot}
            className="w-8 h-8 rounded-lg border border-white/15"
            testId="active-match-bot-avatar"
          />
          <span className="text-sm sm:text-base font-extrabold text-white truncate">
            {activeBotMeta.nameAr}
          </span>
          <span
            dir="ltr"
            className="text-[11px] font-mono font-bold text-[#BAB8B5] bg-[#302E2B] px-1.5 py-0.5 rounded shrink-0"
          >
            {activeBotMeta.eloLabel}
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleSound}
          aria-label={settings.soundEnabled ? 'كتم الصوت' : 'تشغيل الصوت'}
          className="w-10 h-10 rounded-xl hover:bg-white/10 text-[#C3C1BE] hover:text-white flex items-center justify-center transition-colors shrink-0"
        >
          {settings.soundEnabled ? (
            <Volume2 className="w-5 h-5" />
          ) : (
            <VolumeX className="w-5 h-5" />
          )}
        </button>
      </header>

      {/* 2. Strict Fixed-Height Coach Speech Slot (h-[84px] shrink-0 => 0px layout shift) */}
      <CoachSpeechSlot
        title={coachDisplay.title}
        text={coachDisplay.text}
        tone={coachDisplay.tone}
        isThinking={coachDisplay.isThinking}
        stepBadge={
          settings.blunderGuardEnabled && gameStatus === 'playing' && !isBotThinking
            ? 'حارس التسرع'
            : null
        }
        onReplayVoice={() => voicePlayer.play(activeMatchIntroAudioKey, true)}
        speakButtonTestId="match-replay-audio-btn"
      />

      {/* 3. Chessboard Zone (edge-to-edge on mobile, 0px shift, inline overlays) */}
      <div className="relative w-full max-w-[min(480px,calc(100dvh-268px))] mx-auto aspect-square shrink-0">
        <ChessBoard
          fen={fen}
          playerColor="w"
          interactive={
            gameStatus === 'playing' &&
            currentTurn === 'w' &&
            !isBotThinking &&
            !pendingBlunder &&
            !pendingPromotion
          }
          showCoordinates={settings.showCoordinates}
          visionHelperEnabled={settings.visionHelperEnabled}
          lastMove={lastMove}
          blunderTargetSquare={pendingBlunder?.to ?? null}
          blunderAttackerSquares={pendingBlunder?.attackers ?? []}
          squareBadges={squareBadges}
          className="relative select-none w-full h-full"
          onPieceSelect={() => soundEngine.playSelect()}
          onMoveAttempt={(from, to) => handleMoveAttempt(from, to)}
          onIllegalCheckClick={handleIllegalCheckClick}
        />

        {/* Inline Pawn Promotion Picker Overlay (0px board shift) */}
        {pendingPromotion && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="اختر قطعة الترقية"
            data-testid="match-promotion-picker"
            className="absolute inset-0 z-40 bg-black/60 backdrop-blur-[1px] flex items-center justify-center p-3"
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="w-full max-w-[330px] rounded-2xl bg-[#302E2B] border border-white/15 shadow-2xl p-4 text-center space-y-3"
            >
              <div className="space-y-0.5">
                <h3 className="text-base font-extrabold text-white">اختر قطعة الترقية!</h3>
                <p className="text-xs font-bold text-[#BAB8B5]">
                  اختر الوزير لقوة أكبر أو أي قطعة تحبها
                </p>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {PROMOTION_CHOICES.map((opt, idx) => (
                  <button
                    key={opt.type}
                    type="button"
                    data-testid={`promote-${opt.type}`}
                    onClick={() => {
                      const p = pendingPromotion;
                      setPendingPromotion(null);
                      handleMoveAttempt(p.from, p.to, opt.type);
                    }}
                    className={`flex flex-col items-center justify-center gap-1 p-2 rounded-xl border-b-4 transition-all active:translate-y-0.5 ${
                      idx === 0
                        ? 'bg-[#81B64C] hover:bg-[#91C75C] border-[#5D8735] text-white'
                        : 'bg-[#3D3B38] hover:bg-[#4A4744] border-[#262421] text-white'
                    }`}
                  >
                    <div className="w-11 h-11">
                      <ChessPieceSvg type={opt.type} color="w" />
                    </div>
                    <span className="text-[11px] font-extrabold">{opt.labelAr}</span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setPendingPromotion(null)}
                className="w-full py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-[#C3C1BE]"
              >
                إلغاء
              </button>
            </motion.div>
          </div>
        )}

        {/* Inline Blunder Guard Overlay (0px board shift) */}
        {pendingBlunder && (
          <div
            role="alertdialog"
            aria-label="تنبيه حارس التسرع"
            data-testid="match-blunder-guard"
            className="absolute inset-x-2 bottom-2 z-40 rounded-2xl bg-[#302E2B]/98 border-2 border-amber-400 p-3 shadow-2xl space-y-2.5"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="text-right min-w-0">
                <h3 className="text-sm font-extrabold text-amber-200">
                  انتبه! هذه القطعة مهددة!
                </h3>
                <p className="text-xs font-bold text-white/90 leading-snug">
                  {pendingBlunder.reasonAr}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="blunder-undo-btn"
                onClick={() => {
                  soundEngine.playSelect();
                  setPendingBlunder(null);
                }}
                className="min-h-[42px] rounded-xl bg-[#81B64C] hover:bg-[#91C75C] border-b-4 border-[#5D8735] text-white font-extrabold text-xs sm:text-sm"
              >
                تراجع (فكّر مجدداً)
              </button>
              <button
                type="button"
                data-testid="blunder-proceed-btn"
                onClick={() => {
                  const b = pendingBlunder;
                  setPendingBlunder(null);
                  commitPlayerMove(b.from, b.to, b.promotion, b.piece, b.decisionTimeMs, true);
                }}
                className="min-h-[42px] rounded-xl bg-[#3D3B38] hover:bg-[#4A4744] border-b-4 border-[#262421] text-white font-bold text-xs sm:text-sm"
              >
                أكمل النقلة
              </button>
            </div>
          </div>
        )}

        {/* Clean Win / Draw / Loss End-State Overlay */}
        {gameStatus === 'ended' && matchResult && !viewingFinalBoard && (
          <div
            role="dialog"
            aria-modal="true"
            data-testid="match-end-overlay"
            className="absolute inset-0 z-40 bg-black/65 backdrop-blur-[1px] flex items-center justify-center p-3"
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="w-full max-w-[330px] rounded-3xl bg-[#302E2B] border-2 border-[#81B64C]/70 p-5 text-center shadow-2xl space-y-3.5"
            >
              <div
                className={`mx-auto w-14 h-14 rounded-2xl flex items-center justify-center ${
                  matchResult.result === 'win'
                    ? 'bg-[#81B64C]/20 text-[#9AD165]'
                    : matchResult.result === 'draw'
                    ? 'bg-sky-500/20 text-sky-300'
                    : 'bg-amber-500/20 text-amber-300'
                }`}
              >
                {matchResult.result === 'win' ? (
                  <Trophy className="w-8 h-8" />
                ) : (
                  <Sparkles className="w-8 h-8" />
                )}
              </div>

              <div className="space-y-1">
                <h2 className="text-xl font-black text-white">
                  {matchResult.result === 'win'
                    ? 'فوز رائع يا أنس!'
                    : matchResult.result === 'draw'
                    ? 'تعادل مشرف!'
                    : 'مباراة تدريبية رائعة!'}
                </h2>
                <p className="text-xs sm:text-sm font-bold text-[#C3C1BE]">
                  {matchResult.reasonAr}
                </p>
              </div>

              <div className="rounded-xl bg-[#262421] px-3 py-2 text-xs sm:text-sm font-extrabold text-amber-300 tabular-nums">
                +{matchResult.gemsEarned} جوهرة · إجمالي النقلات: {matchResult.totalMoves}
              </div>

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  data-testid="match-rematch-btn"
                  onClick={() => startMatch(selectedMode, selectedBot)}
                  className="w-full min-h-[48px] rounded-xl bg-[#81B64C] hover:bg-[#91C75C] border-b-4 border-[#5D8735] text-white font-extrabold text-base flex items-center justify-center gap-2 transition-all active:translate-y-0.5"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>مباراة جديدة</span>
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setViewingFinalBoard(true)}
                    className="min-h-[42px] rounded-xl bg-[#3D3B38] hover:bg-[#4A4744] text-white font-bold text-xs flex items-center justify-center gap-1"
                  >
                    <Eye className="w-4 h-4" />
                    <span>شاهد الرقعة</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setGameStatus('setup')}
                    className="min-h-[42px] rounded-xl bg-[#3D3B38] hover:bg-[#4A4744] text-[#C3C1BE] font-bold text-xs"
                  >
                    تغيير الخصم
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </div>

      {/* 4. Bottom Action Dock (strict fixed h-[124px] shrink-0) */}
      <footer className="h-[124px] shrink-0 w-full max-w-[480px] mx-auto px-3 pb-3 pt-2 flex flex-col justify-between">
        {/* Top Row: Captured Pieces & Turn / Move Counter (fixed h-7) */}
        <div className="h-7 flex items-center justify-between gap-2 overflow-hidden">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-xs font-extrabold text-[#C3C1BE] shrink-0">
              {activeModeMeta.titleAr.split(':')[0]}
            </span>
            {settings.blunderGuardEnabled && (
              <ShieldCheck
                aria-label="حارس التسرع مفعّل"
                className="w-4 h-4 text-[#81B64C] shrink-0"
              />
            )}
            <div className="flex items-center -space-x-1 space-x-reverse overflow-hidden">
              {capturedSummary.capturedByWhite.slice(0, 8).map((t, i) => (
                <div key={`w-${i}`} className="w-4 h-4 shrink-0">
                  <ChessPieceSvg type={t} color="b" />
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center -space-x-1 space-x-reverse overflow-hidden">
              {capturedSummary.capturedByBlack.slice(0, 6).map((t, i) => (
                <div key={`b-${i}`} className="w-4 h-4 shrink-0">
                  <ChessPieceSvg type={t} color="w" />
                </div>
              ))}
            </div>
            <span
              data-testid="match-move-counter"
              className="text-xs font-extrabold text-[#BAB8B5] tabular-nums"
            >
              النقلات: {totalPliesPlayed}
            </span>
          </div>
        </div>

        {/* Bottom Tactile Control Row: Undo (تراجع), Restart (مباراة جديدة), and Primary Action */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            data-testid="match-undo-btn"
            disabled={!canUndo}
            onClick={handleUndoMove}
            aria-label="تراجع عن النقلة"
            className={`w-[78px] h-[54px] rounded-xl border-b-4 flex flex-col items-center justify-center gap-0.5 transition-all shrink-0 ${
              canUndo
                ? 'bg-[#383633] hover:bg-[#45423E] active:translate-y-0.5 text-white border-[#24221F]'
                : 'bg-[#2E2C29] text-[#666460] border-[#24221F] cursor-not-allowed'
            }`}
          >
            <Undo2 className="w-5 h-5" />
            <span className="text-[11px] font-extrabold leading-none">تراجع</span>
          </button>

          <button
            type="button"
            data-testid="match-restart-btn"
            onClick={() => startMatch(selectedMode, selectedBot)}
            aria-label="بدء مباراة جديدة"
            className={`flex-1 h-[54px] rounded-xl font-extrabold text-sm sm:text-base border-b-4 flex items-center justify-center gap-2 transition-all active:translate-y-0.5 ${
              gameStatus === 'ended'
                ? 'bg-[#81B64C] hover:bg-[#91C75C] text-white border-[#5D8735] shadow-[0_4px_14px_rgba(129,182,76,0.35)]'
                : 'bg-[#383633] hover:bg-[#45423E] text-white border-[#24221F]'
            }`}
          >
            <RotateCcw className="w-5 h-5" />
            <span>مباراة جديدة</span>
          </button>

          <button
            type="button"
            data-testid="match-change-bot-btn"
            onClick={() => {
              voicePlayer.stop();
              soundEngine.playSelect();
              setGameStatus('setup');
            }}
            aria-label="تغيير الخصم"
            className="w-[78px] h-[54px] rounded-xl bg-[#383633] hover:bg-[#45423E] active:translate-y-0.5 text-[#C3C1BE] hover:text-white border-b-4 border-[#24221F] flex flex-col items-center justify-center gap-0.5 transition-all shrink-0"
          >
            <Bot className="w-5 h-5" />
            <span className="text-[11px] font-extrabold leading-none">الخصوم</span>
          </button>
        </div>
      </footer>
    </div>
  );
};
