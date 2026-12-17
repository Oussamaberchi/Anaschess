'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type PieceSymbol, type Square } from 'chess.js';
import {
  AlertTriangle,
  Bot,
  Flag,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Swords,
  Trophy,
  Volume2,
} from 'lucide-react';
import type { BotLevel, MatchMode, PlayerSettings } from '@/lib/chess-types';
import { BOTS, MATCH_MODES, chooseBotMove } from '@/lib/chess-bot';
import { evaluateBlunderGuard, hasMissedFreeCapture } from '@/lib/chess-helpers';
import { soundEngine } from '@/lib/sound-effects';
import type { AudioKey } from '@/src/data/audioManifest';
import { voicePlayer } from '@/src/utils/voicePlayer';
import { ChessBoard } from './ChessBoard';
import { ChessPieceSvg } from './ChessPieces';
import { PromotionModal } from './PromotionModal';

interface RealMatchArenaProps {
  settings: PlayerSettings;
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

interface PendingBlunderPrompt {
  from: Square;
  to: Square;
  promotion?: 'q' | 'r' | 'b' | 'n';
  attackers: Square[];
  reasonAr: string;
  piece: PieceSymbol;
  decisionTimeMs: number;
}

export const RealMatchArena: React.FC<RealMatchArenaProps> = ({
  settings,
  onRecordMatchMove,
  onMatchComplete,
  onSessionTime,
}) => {
  const [selectedMode, setSelectedMode] = useState<MatchMode>('full');
  const [selectedBot, setSelectedBot] = useState<BotLevel>('cat');
  const [phase, setPhase] = useState<'setup' | 'playing' | 'ended'>('setup');

  const [fen, setFen] = useState<string>(MATCH_MODES[3].fen);
  const [pgn, setPgn] = useState<string>('');
  const [lastMove, setLastMove] = useState<{ from: Square; to: Square } | null>(null);
  const [isBotThinking, setIsBotThinking] = useState(false);
  const [blundersTriggered, setBlundersTriggered] = useState(0);
  const [pendingBlunder, setPendingBlunder] = useState<PendingBlunderPrompt | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: Square; to: Square } | null>(null);
  const [matchResult, setMatchResult] = useState<{
    result: 'win' | 'loss' | 'draw';
    reasonAr: string;
    gemsEarned: number;
    totalMoves: number;
  } | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const chessRef = useRef<Chess>(new Chess(MATCH_MODES[3].fen));
  const turnStartRef = useRef<number>(0);
  const sessionStartRef = useRef<number>(0);
  const botTimerRef = useRef<number | null>(null);

  useEffect(() => {
    turnStartRef.current = Date.now();
    sessionStartRef.current = Date.now();
    return () => {
      if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
      voicePlayer.stop();
      const elapsed = (Date.now() - sessionStartRef.current) / 60000;
      onSessionTime(elapsed);
    };
  }, [onSessionTime]);

  const activeMatchIntroAudioKey: AudioKey =
    selectedMode === 'pawns' ? 'minigame_pawn_wars' : 'minigame_friendly_bot';

  const activeModeMeta = useMemo(
    () => MATCH_MODES.find((m) => m.id === selectedMode) ?? MATCH_MODES[3],
    [selectedMode]
  );
  const activeBotMeta = useMemo(
    () => BOTS.find((b) => b.id === selectedBot) ?? BOTS[0],
    [selectedBot]
  );

  // Captured pieces calculation relative to starting mode FEN
  const capturedSummary = useMemo(() => {
    const startCounts: Record<'w' | 'b', PieceSymbol[]> = { w: [], b: [] };
    const currentCounts: Record<'w' | 'b', PieceSymbol[]> = { w: [], b: [] };

    const startBoard = new Chess(activeModeMeta.fen).board().flat().filter(Boolean);
    const curBoard = new Chess(fen).board().flat().filter(Boolean);

    for (const p of startBoard) {
      if (p && p.type !== 'k') startCounts[p.color].push(p.type);
    }
    for (const p of curBoard) {
      if (p && p.type !== 'k') currentCounts[p.color].push(p.type);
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

  const startMatch = (mode: MatchMode = selectedMode, bot: BotLevel = selectedBot) => {
    if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
    const modeCfg = MATCH_MODES.find((m) => m.id === mode) ?? MATCH_MODES[3];
    const fresh = new Chess(modeCfg.fen);
    chessRef.current = fresh;
    setSelectedMode(mode);
    setSelectedBot(bot);
    setFen(fresh.fen());
    setPgn('');
    setLastMove(null);
    setIsBotThinking(false);
    setBlundersTriggered(0);
    setPendingBlunder(null);
    setPendingPromotion(null);
    setMatchResult(null);
    setStatusBanner(null);
    setPhase('playing');
    turnStartRef.current = Date.now();
    soundEngine.playSelect();
    if (settings.voiceCoachEnabled) {
      const introKey: AudioKey = mode === 'pawns' ? 'minigame_pawn_wars' : 'minigame_friendly_bot';
      voicePlayer.play(introKey);
    }
  };

  const finishGame = (
    result: 'win' | 'loss' | 'draw',
    reasonAr: string,
    game: Chess,
    blundersCount: number
  ) => {
    const gemsEarned = result === 'win' ? 15 : result === 'draw' ? 8 : 3;
    if (result === 'win') soundEngine.playVictory();
    else if (result === 'draw') soundEngine.playStar();
    else soundEngine.playError();

    const totalMoves = game.history().length;
    setMatchResult({ result, reasonAr, gemsEarned, totalMoves });
    setPhase('ended');
    onMatchComplete({
      mode: selectedMode,
      botLevel: selectedBot,
      result,
      totalMoves,
      blundersTriggered: blundersCount,
      pgn: game.pgn(),
      gemsEarned,
    });
  };

  const checkGameOverAndNotify = (game: Chess, blundersCount: number): boolean => {
    if (!game.isGameOver()) return false;

    if (game.isCheckmate()) {
      // Turn is the side that got checkmated
      const playerWon = game.turn() === 'b';
      finishGame(
        playerWon ? 'win' : 'loss',
        playerWon ? 'كش ملك! لقد فزت في المباراة!' : 'كش ملك للخصم — أحسنت المحاولة!',
        game,
        blundersCount
      );
      return true;
    }

    if (game.isStalemate()) {
      finishGame('draw', 'تعادل (خنق الملك - لا توجد نقلات قانونية)!', game, blundersCount);
      return true;
    }

    if (game.isInsufficientMaterial()) {
      finishGame('draw', 'تعادل لعدم كفاية القطع لكش ملك!', game, blundersCount);
      return true;
    }

    finishGame('draw', 'انتهت المباراة بالتعادل!', game, blundersCount);
    return true;
  };

  const triggerBotTurn = (currentBlunders: number) => {
    setIsBotThinking(true);
    botTimerRef.current = window.setTimeout(() => {
      const game = chessRef.current;
      if (game.isGameOver() || game.turn() !== 'b') {
        setIsBotThinking(false);
        return;
      }

      const botMove = chooseBotMove(game.fen(), selectedBot);
      if (!botMove) {
        setIsBotThinking(false);
        checkGameOverAndNotify(game, currentBlunders);
        return;
      }

      const executed = game.move(botMove);
      setFen(game.fen());
      setPgn(game.pgn());
      setLastMove({ from: executed.from, to: executed.to });
      setIsBotThinking(false);
      turnStartRef.current = Date.now();

      if (game.isCheck()) {
        soundEngine.playCheck();
        setStatusBanner('انتبه! ملكك في حالة كش!');
      } else if (executed.captured) {
        soundEngine.playCapture();
        setStatusBanner(null);
      } else {
        soundEngine.playMove();
        setStatusBanner(null);
      }

      checkGameOverAndNotify(game, currentBlunders);
    }, 520);
  };

  const commitPlayerMove = (
    from: Square,
    to: Square,
    promotion: 'q' | 'r' | 'b' | 'n' | undefined,
    piece: PieceSymbol,
    decisionTimeMs: number,
    blunderTriggeredHere: boolean,
    nextBlunderCount: number
  ) => {
    const game = chessRef.current;
    const prevFen = game.fen();
    const missedCapture = hasMissedFreeCapture(prevFen, from, to);

    let played;
    try {
      played = game.move({ from, to, promotion });
    } catch {
      soundEngine.playError();
      return;
    }

    onRecordMatchMove(piece, {
      decisionTimeMs,
      blunderGuardTriggered: blunderTriggeredHere,
      missedFreeCapture: missedCapture,
      checkIgnored: false,
    });

    if (played.captured) {
      soundEngine.playCapture();
    } else if (game.isCheck()) {
      soundEngine.playCheck();
    } else {
      soundEngine.playMove();
    }

    setFen(game.fen());
    setPgn(game.pgn());
    setLastMove({ from, to });
    setStatusBanner(null);

    if (!checkGameOverAndNotify(game, nextBlunderCount)) {
      triggerBotTurn(nextBlunderCount);
    }
  };

  const handleMoveAttempt = (from: Square, to: Square, promotion?: 'q' | 'r' | 'b' | 'n') => {
    if (phase !== 'playing' || isBotThinking || pendingBlunder) return;
    const game = chessRef.current;
    const movingPiece = game.get(from);
    if (!movingPiece || movingPiece.color !== 'w') return;

    // Promotion check
    if (movingPiece.type === 'p' && to[1] === '8' && !promotion) {
      setPendingPromotion({ from, to });
      return;
    }

    const decisionTimeMs = Date.now() - turnStartRef.current;

    // Blunder Guard ("حارس التسرع")
    if (settings.blunderGuardEnabled) {
      const blunder = evaluateBlunderGuard(game.fen(), from, to, promotion ?? 'q');
      if (blunder.isBlunder) {
        const nextCount = blundersTriggered + 1;
        setBlundersTriggered(nextCount);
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

    commitPlayerMove(from, to, promotion, movingPiece.type, decisionTimeMs, false, blundersTriggered);
  };

  const handleIllegalCheckClick = () => {
    soundEngine.playError();
    setStatusBanner('الملك في كش! يجب حماية الملك أو إبعاده أولاً.');
    onRecordMatchMove('k', {
      decisionTimeMs: Date.now() - turnStartRef.current,
      checkIgnored: true,
    });
  };

  // ==================== SETUP SCREEN ====================
  if (phase === 'setup') {
    return (
      <div className="min-h-[calc(100dvh-3.5rem)] pb-28 pt-4 px-3 sm:px-6 bg-gradient-to-b from-emerald-50 to-sky-50/40">
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="rounded-3xl bg-white border-2 border-emerald-200 p-5 shadow-xs">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <Swords className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">مباراة حقيقية 8×8</h1>
                <p className="text-xs sm:text-sm font-medium text-slate-600">
                  اختر مستوى الجيش والخصم المناسب لتطبيق ما تعلمته!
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
                    <div className="font-extrabold text-base text-slate-900 mb-1">{mode.titleAr}</div>
                    <p className="text-xs sm:text-sm font-medium text-slate-600">{mode.subtitleAr}</p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Step 2: 3 Kid-Adaptive Bots */}
          <section aria-label="اختر الخصم" className="space-y-3">
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 px-1">
              2. اختر المنافس الذكي:
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {BOTS.map((bot) => {
                const active = selectedBot === bot.id;
                return (
                  <button
                    key={bot.id}
                    type="button"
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
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="font-extrabold text-base text-slate-900 flex items-center gap-1.5">
                          <Bot className="w-5 h-5" style={{ color: bot.accentColor }} />
                          <span>{bot.nameAr}</span>
                        </span>
                        <span className="text-xs font-mono font-bold text-slate-500">{bot.eloLabel}</span>
                      </div>
                      <p className="text-xs font-bold text-emerald-700 mb-1">{bot.ageLabel}</p>
                      <p className="text-xs font-medium text-slate-600">{bot.descriptionAr}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <button
            type="button"
            onClick={() => startMatch(selectedMode, selectedBot)}
            className="w-full min-h-[56px] rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-lg font-extrabold flex items-center justify-center gap-2 shadow-[0_4px_0_#15803D] active:translate-y-0.5 transition-all"
          >
            <Play className="w-5 h-5 fill-white" />
            <span>ابدأ المباراة الآن!</span>
          </button>
        </div>
      </div>
    );
  }

  // ==================== ACTIVE MATCH SCREEN ====================
  return (
    <div className="min-h-[calc(100dvh-3.5rem)] pb-28 pt-2 sm:pt-3 px-3 sm:px-6 bg-gradient-to-b from-emerald-50 to-slate-50">
      <div className="max-w-4xl mx-auto flex flex-col gap-2">
        {/* Opponent Info Strip */}
        <div className="rounded-2xl bg-white border border-slate-200 px-3 py-2 flex items-center justify-between gap-2 shadow-xs">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center">
              <Bot className="w-5 h-5" style={{ color: activeBotMeta.accentColor }} />
            </div>
            <div>
              <div className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <span>{activeBotMeta.nameAr}</span>
                <span className="text-xs font-mono text-slate-500">{activeBotMeta.eloLabel}</span>
              </div>
              <div className="text-[11px] font-bold text-slate-500">
                {isBotThinking ? 'يفكر في نقلته...' : activeModeMeta.titleAr}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Captured White pieces (by Black) */}
            <div className="flex items-center gap-0.5 flex-wrap max-w-[140px]">
              {capturedSummary.capturedByBlack.map((t, i) => (
                <div key={i} className="w-5 h-5">
                  <ChessPieceSvg type={t} color="w" />
                </div>
              ))}
            </div>
            <button
              type="button"
              data-testid="match-replay-audio-btn"
              onClick={() => voicePlayer.play(activeMatchIntroAudioKey, true)}
              aria-label="اسمع شرح المباراة مرة أخرى"
              className="min-h-[40px] px-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-extrabold text-xs flex items-center gap-1 shrink-0 transition-colors"
            >
              <Volume2 className="w-4 h-4 text-emerald-700" />
              <span className="hidden sm:inline">اسمع الشرح</span>
            </button>
          </div>
        </div>

        {/* Blunder Guard Prompt ("حارس التسرع") */}
        {pendingBlunder && (
          <div
            role="alertdialog"
            aria-label="تنبيه حارس التسرع"
            className="rounded-2xl bg-amber-50 border-2 border-amber-500 p-3 sm:p-4 shadow-md space-y-2.5"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-base font-extrabold text-amber-950">انتبه! هذه القطعة مهددة!</h3>
                <p className="text-xs sm:text-sm font-bold text-amber-900">{pendingBlunder.reasonAr}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSelect();
                  setPendingBlunder(null);
                }}
                className="min-h-[46px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm shadow-xs"
              >
                تراجع (فكر مجدداً)
              </button>
              <button
                type="button"
                onClick={() => {
                  const b = pendingBlunder;
                  setPendingBlunder(null);
                  commitPlayerMove(
                    b.from,
                    b.to,
                    b.promotion,
                    b.piece,
                    b.decisionTimeMs,
                    true,
                    blundersTriggered
                  );
                }}
                className="min-h-[46px] rounded-xl bg-white hover:bg-amber-100 border border-amber-300 text-amber-950 font-bold text-sm"
              >
                أكمل النقلة
              </button>
            </div>
          </div>
        )}

        {statusBanner && !pendingBlunder && (
          <div role="status" className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-1.5 text-xs sm:text-sm font-extrabold text-rose-800 text-center">
            {statusBanner}
          </div>
        )}

        {/* 8x8 ChessBoard */}
        <ChessBoard
          fen={fen}
          playerColor="w"
          interactive={phase === 'playing' && !isBotThinking && !pendingBlunder}
          showCoordinates={settings.showCoordinates}
          visionHelperEnabled={settings.visionHelperEnabled}
          lastMove={lastMove}
          blunderTargetSquare={pendingBlunder?.to ?? null}
          blunderAttackerSquares={pendingBlunder?.attackers ?? []}
          onPieceSelect={() => soundEngine.playSelect()}
          onMoveAttempt={(from, to) => handleMoveAttempt(from, to)}
          onIllegalCheckClick={handleIllegalCheckClick}
        />

        {/* Player Controls & Captured Pieces Strip */}
        <div className="rounded-2xl bg-white border border-slate-200 px-3 py-2 flex items-center justify-between gap-2 shadow-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs sm:text-sm font-extrabold text-emerald-800 whitespace-nowrap">
              دورك (الأبيض)
            </span>
            {settings.blunderGuardEnabled && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 whitespace-nowrap">
                <ShieldCheck className="w-4 h-4" />
                <span className="hidden sm:inline">حارس التسرع مفعّل</span>
              </span>
            )}
            <div className="flex items-center gap-0.5 flex-wrap">
              {capturedSummary.capturedByWhite.map((t, i) => (
                <div key={i} className="w-5 h-5">
                  <ChessPieceSvg type={t} color="b" />
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => startMatch(selectedMode, selectedBot)}
              className="min-h-[44px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs flex items-center gap-1"
            >
              <RotateCcw className="w-4 h-4" />
              <span>إعادة</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (phase === 'playing') {
                  finishGame('loss', 'تم إنهاء المباراة — أحسنت التدريب!', chessRef.current, blundersTriggered);
                } else {
                  setPhase('setup');
                }
              }}
              className="min-h-[44px] px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs flex items-center gap-1"
            >
              <Flag className="w-4 h-4" />
              <span>إنهاء</span>
            </button>
          </div>
        </div>
      </div>

      {pendingPromotion && (
        <PromotionModal
          color="w"
          onSelect={(piece) => {
            const p = pendingPromotion;
            setPendingPromotion(null);
            handleMoveAttempt(p.from, p.to, piece);
          }}
          onCancel={() => setPendingPromotion(null)}
        />
      )}

      {phase === 'ended' && matchResult && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
        >
          <div className="w-full max-w-md rounded-3xl bg-white border-4 border-emerald-400 p-6 text-center shadow-2xl space-y-4">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center">
              {matchResult.result === 'win' ? <Trophy className="w-8 h-8" /> : <Sparkles className="w-8 h-8" />}
            </div>
            <h2 className="text-2xl font-extrabold text-slate-900">
              {matchResult.result === 'win'
                ? 'فوز رائع يا بطل!'
                : matchResult.result === 'draw'
                ? 'تعادل مشرف!'
                : 'مباراة تدريبية رائعة!'}
            </h2>
            <p className="text-sm font-bold text-slate-600">{matchResult.reasonAr}</p>
            <div className="text-base font-extrabold text-sky-700 tabular-nums">
              +{matchResult.gemsEarned} جوهرة 💎 · إجمالي النقلات: {matchResult.totalMoves}
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => startMatch(selectedMode, selectedBot)}
                className="min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm"
              >
                مباراة جديدة
              </button>
              <button
                type="button"
                onClick={() => setPhase('setup')}
                className="min-h-[48px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-sm"
              >
                تغيير الوضع
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
