'use client';

import React, { useMemo, useState } from 'react';
import type { PieceSymbol } from 'chess.js';
import { motion } from 'motion/react';
import { Star, Volume2, X } from 'lucide-react';
import {
  type GridPos,
  type LearnRuntimeState,
  type LearnStage,
  getLegalLearnMoves,
  samePos,
} from '@/lib/learn-engine';
import { PIECE_ORDER, PIECE_STORIES } from '@/lib/piece-stories';
import { soundEngine } from '@/lib/sound-effects';
import { getPieceInstructionAudioKey } from '@/src/data/audioManifest';
import { voicePlayer } from '@/src/utils/voicePlayer';
import { ChessPieceSvg } from './ChessPieces';
import { LearnBoard } from './LearnBoard';

interface PiecePlaygroundModalProps {
  showCoordinates: boolean;
  onClose: () => void;
}

const DEFAULT_START: Record<PieceSymbol, GridPos> = {
  r: { row: 2, col: 2 },
  b: { row: 2, col: 2 },
  q: { row: 2, col: 2 },
  k: { row: 2, col: 2 },
  p: { row: 3, col: 2 },
  n: { row: 2, col: 2 },
};

function pickNextPlaygroundStar(piece: PieceSymbol, currentPos: GridPos): GridPos {
  const tempStage: LearnStage = {
    id: 'playground',
    piece,
    chapterOrder: 1,
    stageNumber: 1,
    gridSize: 5,
    titleAr: '',
    instructionAr: '',
    hintAr: '',
    startPos: currentPos,
    obstacles: [],
    stars: [],
    enemies: [],
    goalMode: 'collect-stars',
    parMoves: 1,
    showLegalDotsByDefault: true,
  };
  const tempState: LearnRuntimeState = {
    playerPos: currentPos,
    remainingStars: [],
    remainingEnemies: [],
    movesUsed: 0,
    promoted: false,
    completed: false,
  };
  const legal = getLegalLearnMoves(tempStage, tempState);
  if (legal.length === 0) {
    return { row: 1, col: 2 };
  }
  // Pick a deterministic-feeling varied legal destination so the child can always catch the next star in 1 move!
  const index = (currentPos.row * 3 + currentPos.col * 5 + 1) % legal.length;
  return legal[index];
}

export const PiecePlaygroundModal: React.FC<PiecePlaygroundModalProps> = ({
  showCoordinates,
  onClose,
}) => {
  const [selectedPiece, setSelectedPiece] = useState<PieceSymbol>('r');
  const [playerPos, setPlayerPos] = useState<GridPos>(DEFAULT_START.r);
  const [starPos, setStarPos] = useState<GridPos>(() =>
    pickNextPlaygroundStar('r', DEFAULT_START.r)
  );
  const [starsCaught, setStarsCaught] = useState(0);
  const [lastMoveFrom, setLastMoveFrom] = useState<GridPos | null>(null);
  const [shaking, setShaking] = useState(false);

  const story = PIECE_STORIES[selectedPiece];

  const stage: LearnStage = useMemo(
    () => ({
      id: `playground-${selectedPiece}`,
      piece: selectedPiece,
      chapterOrder: 1,
      stageNumber: 1,
      gridSize: 5,
      titleAr: story.nameAr,
      instructionAr: story.shortRuleAr,
      hintAr: '',
      startPos: DEFAULT_START[selectedPiece],
      obstacles: [],
      stars: [{ id: 'pg-star', row: starPos.row, col: starPos.col }],
      enemies: [],
      goalMode: 'collect-stars',
      parMoves: 1,
      showLegalDotsByDefault: true,
      showIntroArrows: false,
    }),
    [selectedPiece, story.nameAr, story.shortRuleAr, starPos]
  );

  const runtimeState: LearnRuntimeState = useMemo(
    () => ({
      playerPos,
      remainingStars: [{ id: 'pg-star', row: starPos.row, col: starPos.col }],
      remainingEnemies: [],
      movesUsed: starsCaught,
      promoted: false,
      completed: false,
    }),
    [playerPos, starPos, starsCaught]
  );

  const handleSelectPiece = (piece: PieceSymbol) => {
    soundEngine.playSelect();
    const start = DEFAULT_START[piece];
    setSelectedPiece(piece);
    setPlayerPos(start);
    setStarPos(pickNextPlaygroundStar(piece, start));
    setLastMoveFrom(null);
    voicePlayer.play(getPieceInstructionAudioKey(piece));
  };

  const handleAttemptMove = (target: GridPos) => {
    const legal = getLegalLearnMoves(stage, runtimeState);
    const isLegal = legal.some((m) => samePos(m, target));
    if (!isLegal) {
      soundEngine.playError();
      setShaking(true);
      window.setTimeout(() => setShaking(false), 300);
      return;
    }

    setLastMoveFrom(playerPos);
    const caughtStar = samePos(target, starPos);

    // If Pawn reaches top row (row 0), let it celebrate and gently return to row 3 so the child can keep exploring!
    if (selectedPiece === 'p' && target.row === 0) {
      soundEngine.playStar();
      setPlayerPos(target);
      setStarsCaught((c) => c + 1);
      window.setTimeout(() => {
        const resetStart = DEFAULT_START.p;
        setPlayerPos(resetStart);
        setStarPos(pickNextPlaygroundStar('p', resetStart));
        setLastMoveFrom(null);
      }, 450);
      return;
    }

    setPlayerPos(target);
    if (caughtStar) {
      soundEngine.playStar();
      setStarsCaught((c) => c + 1);
      setStarPos(pickNextPlaygroundStar(selectedPiece, target));
    } else {
      soundEngine.playMove();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="ملعب القطع الحر"
      data-testid="piece-playground-modal"
      className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
    >
      <motion.div
        initial={{ scale: 0.94, opacity: 0, y: 12 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="w-full max-w-2xl rounded-3xl bg-[#F8FAFC] border-4 border-emerald-400 shadow-2xl p-3.5 sm:p-5 space-y-3 my-auto"
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-emerald-950">
              ملعب القطع الحر
            </h2>
            <p className="text-xs sm:text-sm font-bold text-slate-600">
              اختر أي قطعة وجرّب كيف تتحرك بحرية بلا أخطاء!
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-amber-100 border border-amber-300 text-amber-950 font-extrabold text-sm tabular-nums"
              aria-label={`النجوم الملتقطة: ${starsCaught}`}
            >
              <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
              <span data-testid="playground-stars-count">{starsCaught}</span>
            </div>

            <button
              type="button"
              data-testid="close-playground-btn"
              onClick={() => {
                voicePlayer.stop();
                onClose();
              }}
              aria-label="إغلاق ملعب القطع"
              className="min-h-[44px] min-w-[44px] rounded-2xl bg-white hover:bg-slate-100 border-2 border-slate-200 text-slate-700 flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 6 Piece Selector Buttons */}
        <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
          {PIECE_ORDER.map((piece) => {
            const info = PIECE_STORIES[piece];
            const active = selectedPiece === piece;
            return (
              <button
                key={piece}
                type="button"
                data-testid={`playground-piece-${piece}`}
                onClick={() => handleSelectPiece(piece)}
                className={`min-h-[62px] rounded-2xl border-2 border-b-4 p-1.5 flex flex-col items-center justify-center gap-0.5 transition-all active:translate-y-0.5 ${
                  active
                    ? 'bg-emerald-600 border-emerald-800 text-white shadow-sm'
                    : 'bg-white border-slate-200 hover:border-emerald-300 text-slate-800'
                }`}
              >
                <div className="w-8 h-8 sm:w-9 sm:h-9">
                  <ChessPieceSvg type={piece} color="w" />
                </div>
                <span className="text-[10px] sm:text-xs font-extrabold leading-none">
                  {info.nameAr}
                </span>
              </button>
            );
          })}
        </div>

        {/* Story & Voice Strip */}
        <div
          className={`rounded-2xl border-2 ${story.accentBorder} ${story.accentBg} px-3.5 py-2.5 flex items-center justify-between gap-3`}
        >
          <div className="min-w-0">
            <div className={`text-xs sm:text-sm font-extrabold ${story.accentText}`}>
              {story.nameAr} — {story.nicknameAr}
            </div>
            <p className="text-xs sm:text-sm font-bold text-slate-800 leading-snug mt-0.5">
              {story.shortRuleAr}
            </p>
          </div>

          <button
            type="button"
            data-testid="playground-speak-btn"
            onClick={() => voicePlayer.play(getPieceInstructionAudioKey(selectedPiece), true)}
            aria-label={`استمع لقصة ${story.nameAr}`}
            className="min-h-[44px] px-3 rounded-2xl bg-white hover:bg-emerald-50 border-2 border-emerald-300 border-b-4 active:translate-y-0.5 text-emerald-900 font-extrabold text-xs sm:text-sm flex items-center gap-1.5 shrink-0 transition-all"
          >
            <Volume2 className="w-4 h-4 text-emerald-600" />
            <span>اسمع</span>
          </button>
        </div>

        {/* Interactive 5x5 Sandbox Board */}
        <div className="py-0.5">
          <LearnBoard
            stage={stage}
            state={runtimeState}
            hintActive={false}
            shaking={shaking}
            lastMoveFrom={lastMoveFrom}
            showCoordinates={showCoordinates}
            interactive
            onPieceSelect={() => soundEngine.playSelect()}
            onAttemptMove={handleAttemptMove}
          />
        </div>
      </motion.div>
    </div>
  );
};
