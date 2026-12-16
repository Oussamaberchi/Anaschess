'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpLeft,
  ArrowUpRight,
  Hand,
  Mountain,
  ShieldAlert,
  ShieldCheck,
  Star,
} from 'lucide-react';
import {
  type GridPos,
  type LearnRuntimeState,
  type LearnStage,
  getEnemyAttackedSet,
  getLegalLearnMoves,
  posKey,
  samePos,
} from '@/lib/learn-engine';
import { ChessPieceSvg } from './ChessPieces';

interface LearnBoardProps {
  stage: LearnStage;
  state: LearnRuntimeState;
  hintActive: boolean;
  shaking: boolean;
  lastMoveFrom?: GridPos | null;
  collectedPos?: GridPos | null;
  showCoordinates?: boolean;
  interactive?: boolean;
  onAttemptMove: (target: GridPos) => void;
  onPieceSelect?: () => void;
}

const FILES_8 = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

export const LearnBoard: React.FC<LearnBoardProps> = ({
  stage,
  state,
  hintActive,
  shaking,
  lastMoveFrom = null,
  collectedPos = null,
  showCoordinates = true,
  interactive = true,
  onAttemptMove,
  onPieceSelect,
}) => {
  const [selected, setSelected] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const size = stage.gridSize;

  const legalMoves = useMemo(() => getLegalLearnMoves(stage, state), [stage, state]);
  const legalKeySet = useMemo(() => new Set(legalMoves.map(posKey)), [legalMoves]);

  const obstacleSet = useMemo(() => new Set(stage.obstacles.map(posKey)), [stage.obstacles]);
  const starMap = useMemo(
    () => new Map(state.remainingStars.map((s) => [posKey(s), s])),
    [state.remainingStars]
  );
  const enemyMap = useMemo(
    () => new Map(state.remainingEnemies.map((e) => [posKey(e), e])),
    [state.remainingEnemies]
  );

  const dangerSquares = useMemo(() => {
    if (!stage.showDangerSquares) return new Set<string>();
    return getEnemyAttackedSet(size, state.remainingEnemies, stage.obstacles);
  }, [stage.showDangerSquares, size, state.remainingEnemies, stage.obstacles]);

  // Progressive Independence:
  // Legal dots appear ONLY in Stage 1 (showLegalDotsByDefault === true) OR when hintActive is true (and hints aren't disabled).
  const showLegalDots =
    !stage.hintsDisabled && (stage.showLegalDotsByDefault || hintActive);

  // Stage 1 Intro first target guide hand (only before first move in Stage 1)
  const firstGuideTarget =
    stage.showIntroArrows && state.movesUsed === 0 ? state.remainingStars[0] ?? null : null;

  const displayedPieceType = state.promoted ? 'q' : stage.piece;

  const handleSquareClick = (pos: GridPos) => {
    if (!interactive || state.completed) return;

    if (samePos(pos, state.playerPos)) {
      const nextSel = !selected;
      setSelected(nextSel);
      if (nextSel) onPieceSelect?.();
      return;
    }

    setSelected(false);
    onAttemptMove(pos);
  };

  const handleDragStart = (pos: GridPos, e: React.DragEvent<HTMLButtonElement>) => {
    if (!interactive || state.completed || !samePos(pos, state.playerPos)) {
      e.preventDefault();
      return;
    }
    setIsDragging(true);
    setSelected(true);
    onPieceSelect?.();
    e.dataTransfer.setData('text/plain', posKey(pos));
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragEnd = () => {
    setIsDragging(false);
  };

  const handleDrop = (pos: GridPos, e: React.DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (!interactive || state.completed || samePos(pos, state.playerPos)) return;
    setSelected(false);
    onAttemptMove(pos);
  };

  // Clean corner direction indicator for Stage 1 before first move (never clips or overlaps the piece center)
  const renderIntroArrow = () => {
    if (!stage.showIntroArrows || state.movesUsed > 0) return null;
    const badgeClass =
      'absolute top-1 right-1 z-30 pointer-events-none w-5 h-5 rounded-full bg-white/90 shadow-xs flex items-center justify-center text-emerald-700';
    if (stage.piece === 'r') {
      return (
        <span className={badgeClass}>
          <ArrowRight className="w-3.5 h-3.5" />
        </span>
      );
    }
    if (stage.piece === 'b') {
      return (
        <span className={badgeClass}>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </span>
      );
    }
    if (stage.piece === 'q' || stage.piece === 'p' || stage.piece === 'k') {
      return (
        <span className={badgeClass}>
          <ArrowUp className="w-3.5 h-3.5" />
        </span>
      );
    }
    if (stage.piece === 'n') {
      return (
        <span className={badgeClass}>
          <ArrowUpRight className="w-3.5 h-3.5 text-rose-700" />
        </span>
      );
    }
    void ArrowDown;
    void ArrowLeft;
    void ArrowUpLeft;
    return null;
  };

  return (
    <div
      dir="ltr"
      data-testid="learn-board"
      data-grid-size={size}
      className="relative select-none touch-none rounded-2xl p-1.5 sm:p-2.5 bg-[#3B281A] shadow-[0_12px_30px_rgba(20,40,20,0.26)] border-4 border-[#5A3F2B] w-full max-w-[min(92vw,50dvh)] sm:max-w-[min(84vw,56dvh)] lg:max-w-[min(50vw,60dvh)] aspect-square mx-auto"
    >
      <div className="relative w-full h-full rounded-xl overflow-hidden border-2 border-[#2A1C14] touch-none">
        {/* Static NxN Grid */}
        <div
          className="grid w-full h-full"
          style={{
            gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
          }}
        >
          {Array.from({ length: size }).map((_, row) =>
            Array.from({ length: size }).map((__, col) => {
              const pos: GridPos = { row, col };
              const key = posKey(pos);
              const isLight = (row + col) % 2 === 0;
              const isPlayerHere = samePos(pos, state.playerPos);
              const isLastFrom = lastMoveFrom ? samePos(pos, lastMoveFrom) : false;
              const isObstacle = obstacleSet.has(key);
              const star = starMap.get(key);
              const enemy = enemyMap.get(key);
              const isSafeGoal = stage.safeGoal ? samePos(pos, stage.safeGoal) : false;
              const isLegal = legalKeySet.has(key);
              const isDanger = dangerSquares.has(key);

              // Classic Tournament Chess Palette (#EEEED2 / #769656 / #F6F669)
              let bgClass = isLight ? 'bg-[#EEEED2]' : 'bg-[#769656]';
              if (isLastFrom) {
                bgClass = isLight ? 'bg-[#F6F669]/80' : 'bg-[#BACA44]';
              }
              if (isPlayerHere && selected) {
                bgClass = 'bg-[#F6F669]';
              }
              if (isDanger) {
                bgClass = isLight ? 'bg-[#F5C6CB]' : 'bg-[#C95E68]';
              }

              const coordColor = isLight ? 'text-[#5A7542]' : 'text-[#EEEED2]';
              const rankLabel = String(size - row);
              const fileLabel = FILES_8[col] ?? '';
              const isGuideSquare = firstGuideTarget ? samePos(pos, firstGuideTarget) : false;

              return (
                <button
                  key={key}
                  type="button"
                  data-pos={key}
                  aria-label={`مربع ${fileLabel}${rankLabel}`}
                  onClick={() => handleSquareClick(pos)}
                  onDragStart={(e) => handleDragStart(pos, e)}
                  onDragEnd={handleDragEnd}
                  onDragOver={(e) => {
                    if (!interactive) return;
                    e.preventDefault();
                  }}
                  onDrop={(e) => handleDrop(pos, e)}
                  draggable={Boolean(interactive && !state.completed && isPlayerHere)}
                  className={`relative flex items-center justify-center w-full h-full touch-none transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:z-20 ${bgClass}`}
                >
                  {/* Coordinates on outer edge */}
                  {showCoordinates && col === 0 && (
                    <span
                      className={`absolute top-0.5 left-1 text-[9px] sm:text-[11px] font-bold leading-none pointer-events-none ${coordColor}`}
                    >
                      {rankLabel}
                    </span>
                  )}
                  {showCoordinates && row === size - 1 && (
                    <span
                      className={`absolute bottom-0.5 right-1 text-[9px] sm:text-[11px] font-bold leading-none pointer-events-none ${coordColor}`}
                    >
                      {fileLabel}
                    </span>
                  )}

                  {/* Danger Shield (King Stage 6 & 7) */}
                  {isDanger && !enemy && !isObstacle && (
                    <span className="absolute top-0.5 right-0.5 pointer-events-none opacity-85">
                      <ShieldAlert className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-900 fill-rose-200" />
                    </span>
                  )}

                  {/* Safe Goal Shield (King Escape) */}
                  {isSafeGoal && (
                    <span className="absolute inset-1 rounded-xl border-2 border-emerald-600 bg-emerald-400/30 flex items-center justify-center pointer-events-none">
                      <ShieldCheck className="w-6 h-6 sm:w-7 sm:h-7 text-emerald-700 fill-emerald-100 drop-shadow" />
                    </span>
                  )}

                  {/* Rock Obstacle */}
                  {isObstacle && (
                    <div className="w-[74%] h-[74%] rounded-xl bg-stone-600 border-b-4 border-stone-800 shadow-inner flex items-center justify-center pointer-events-none">
                      <Mountain className="w-3/5 h-3/5 text-stone-200" />
                    </div>
                  )}

                  {/* Subtle Star/Target Pickup Ring */}
                  {collectedPos && samePos(pos, collectedPos) && (
                    <span className="absolute inset-1 rounded-full border-4 border-amber-400 animate-ping pointer-events-none z-30" />
                  )}

                  {/* Collectible Star */}
                  {star && !isPlayerHere && (
                    <div className="relative z-10 pointer-events-none flex items-center justify-center w-[62%] h-[62%]">
                      <Star className="w-full h-full text-amber-500 fill-amber-400 drop-shadow-[0_2px_3px_rgba(0,0,0,0.25)]" />
                    </div>
                  )}

                  {/* Enemy Piece */}
                  {enemy && (
                    <div className="relative z-10 w-[80%] h-[80%] pointer-events-none drop-shadow-[0_2px_3px_rgba(0,0,0,0.3)]">
                      <ChessPieceSvg type={enemy.type} color="b" />
                    </div>
                  )}

                  {/* Legal Move Dots: ONLY on Stage 1 OR when hintActive is triggered */}
                  {showLegalDots && isLegal && (
                    <span
                      data-testid="legal-dot"
                      className={`pointer-events-none z-20 ${
                        enemy || star
                          ? hintActive && !stage.showLegalDotsByDefault
                            ? 'absolute inset-1 rounded-full border-4 border-amber-500/90 animate-pulse'
                            : 'absolute inset-1 rounded-full border-4 border-emerald-500/85'
                          : hintActive && !stage.showLegalDotsByDefault
                          ? 'absolute w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-amber-500/85 ring-4 ring-amber-200 animate-pulse'
                          : 'absolute w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-emerald-600/75 ring-4 ring-emerald-200/75'
                      }`}
                    />
                  )}

                  {/* Stage 1 Intro Guide Hand on first target before first move */}
                  {isGuideSquare && (
                    <span
                      data-testid="intro-guide-hand"
                      className="absolute -bottom-1 -right-1 z-30 pointer-events-none animate-bounce bg-white rounded-full p-1 shadow-md border border-amber-300"
                    >
                      <Hand className="w-4 h-4 sm:w-5 sm:h-5 text-amber-600" />
                    </span>
                  )}

                  {/* Intro direction arrows on player square in Stage 1 */}
                  {isPlayerHere && renderIntroArrow()}
                </button>
              );
            })
          )}
        </div>

        {/* Smooth Gliding Player Piece Layer (220ms GPU translate3d) */}
        <div
          aria-hidden="true"
          data-testid="player-piece-sprite"
          style={{
            width: `${100 / size}%`,
            height: `${100 / size}%`,
            transform: `translate3d(${state.playerPos.col * 100}%, ${state.playerPos.row * 100}%, 0)`,
            transition: isDragging
              ? 'none'
              : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
          className="absolute top-0 left-0 pointer-events-none z-20 flex items-center justify-center"
        >
          <div
            className={`w-[84%] h-[84%] transition-transform duration-150 drop-shadow-[0_3px_4px_rgba(0,0,0,0.3)] ${
              shaking ? 'animate-piece-shake' : ''
            } ${selected ? 'scale-110 -translate-y-0.5' : 'scale-100'}`}
          >
            <ChessPieceSvg type={displayedPieceType} color="w" />
          </div>
        </div>
      </div>
    </div>
  );
};
