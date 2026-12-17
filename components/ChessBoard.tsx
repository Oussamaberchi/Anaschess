'use client';

import React, { useMemo, useState } from 'react';
import { Chess, type Color, type Move, type Square } from 'chess.js';
import { motion } from 'motion/react';
import { AlertTriangle, Check, Crown, Hash, ShieldAlert } from 'lucide-react';
import { ChessPieceSvg } from './ChessPieces';
import { FILES, RANKS, getAttackedSquares } from '@/lib/chess-helpers';
import type { SquareBadgesMap } from '@/lib/board-badges';

export interface ChessBoardProps {
  fen: string;
  playerColor?: Color;
  interactive?: boolean;
  showCoordinates?: boolean;
  visionHelperEnabled?: boolean;
  lastMove?: { from: Square; to: Square } | null;
  hintFromSquare?: Square | null;
  hintToSquare?: Square | null;
  shakingSquare?: Square | null;
  showLegalDots?: boolean;
  blunderTargetSquare?: Square | null;
  blunderAttackerSquares?: Square[];
  /** Teal target goal squares for Academy reach/capture drills */
  goalSquares?: Square[];
  /** Red danger squares guarded by enemy pieces (e.g. King safety drills) */
  dangerSquares?: Square[];
  /** Brief amber highlight when showing a legal-but-suboptimal move before snap-back */
  suboptimalSquare?: Square | null;
  /** Red attack arrow from a defending enemy piece to an unsafe target square */
  attackArrow?: { from: Square; to: Square } | null;
  /** Translucent emerald/gold demo arrow for the Show-Then-Do lesson intro preview */
  demoArrow?: { from: Square; to: Square } | null;
  /** Chess.com-style square corner badges after completing a drill/mate */
  squareBadges?: SquareBadgesMap;
  /** Optional wrapper size class override (defaults to edge-to-edge max-w-[480px]) */
  className?: string;
  onMoveAttempt: (from: Square, to: Square) => void;
  onPieceSelect?: (square: Square) => void;
  onIllegalCheckClick?: () => void;
}

export const ChessBoard: React.FC<ChessBoardProps> = ({
  fen,
  playerColor = 'w',
  interactive = true,
  showCoordinates = true,
  visionHelperEnabled = true,
  lastMove = null,
  hintFromSquare = null,
  hintToSquare = null,
  shakingSquare = null,
  showLegalDots = true,
  blunderTargetSquare = null,
  blunderAttackerSquares = [],
  goalSquares = [],
  dangerSquares = [],
  suboptimalSquare = null,
  attackArrow = null,
  demoArrow = null,
  squareBadges = {},
  className,
  onMoveAttempt,
  onPieceSelect,
  onIllegalCheckClick,
}) => {
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [draggedSquare, setDraggedSquare] = useState<Square | null>(null);

  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);

  // Clear selection if fen changes or piece disappeared
  const activeSelected = useMemo(() => {
    if (!selectedSquare) return null;
    const p = chess.get(selectedSquare);
    if (!p || p.color !== chess.turn() || p.color !== playerColor) return null;
    return selectedSquare;
  }, [selectedSquare, chess, playerColor]);

  const legalMovesForSelected = useMemo(() => {
    const map = new Map<Square, Move>();
    if (!activeSelected) return map;
    const moves = chess.moves({ square: activeSelected, verbose: true });
    for (const m of moves) {
      map.set(m.to, m);
    }
    return map;
  }, [activeSelected, chess]);

  const enemyColor: Color = playerColor === 'w' ? 'b' : 'w';

  const enemyAttackedSquares = useMemo(() => {
    if (!visionHelperEnabled) return new Set<Square>();
    return getAttackedSquares(chess, enemyColor);
  }, [chess, enemyColor, visionHelperEnabled]);

  const kingInCheckSquare = useMemo(() => {
    if (!chess.isCheck()) return null;
    const turn = chess.turn();
    const board = chess.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = board[r][c];
        if (piece && piece.type === 'k' && piece.color === turn) {
          return `${FILES[c]}${RANKS[r]}` as Square;
        }
      }
    }
    return null;
  }, [chess]);

  const handleSquareClick = (sq: Square) => {
    if (!interactive) return;
    if (chess.turn() !== playerColor) return;

    // If a piece is already selected and sq is a legal destination -> move!
    if (activeSelected && legalMovesForSelected.has(sq)) {
      setSelectedSquare(null);
      onMoveAttempt(activeSelected, sq);
      return;
    }

    const clickedPiece = chess.get(sq);

    // If clicking own piece -> select it
    if (clickedPiece && clickedPiece.color === playerColor) {
      if (activeSelected === sq) {
        setSelectedSquare(null);
      } else {
        setSelectedSquare(sq);
        onPieceSelect?.(sq);
      }
      return;
    }

    // If King is in check and child tries to click an illegal target while another piece is selected
    if (activeSelected && chess.isCheck() && !legalMovesForSelected.has(sq)) {
      onIllegalCheckClick?.();
    }

    setSelectedSquare(null);
  };

  const handleDragStart = (sq: Square, e: React.DragEvent<HTMLButtonElement>) => {
    if (!interactive || chess.turn() !== playerColor) {
      e.preventDefault();
      return;
    }
    const piece = chess.get(sq);
    if (!piece || piece.color !== playerColor) {
      e.preventDefault();
      return;
    }
    setDraggedSquare(sq);
    setSelectedSquare(sq);
    onPieceSelect?.(sq);
    e.dataTransfer.setData('text/plain', sq);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent<HTMLButtonElement>) => {
    if (!interactive) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (targetSq: Square, e: React.DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    const fromSq = (draggedSquare || e.dataTransfer.getData('text/plain')) as Square;
    setDraggedSquare(null);
    if (!fromSq || fromSq === targetSq) return;

    const moves = chess.moves({ square: fromSq, verbose: true });
    const isLegal = moves.some((m) => m.to === targetSq);
    if (isLegal) {
      setSelectedSquare(null);
      onMoveAttempt(fromSq, targetSq);
    } else if (chess.isCheck()) {
      onIllegalCheckClick?.();
    }
  };

  return (
    <div
      dir="ltr"
      data-testid="chessboard-8x8"
      className={
        className ??
        'relative select-none w-full max-w-[min(480px,calc(100dvh-268px))] mx-auto aspect-square shrink-0'
      }
    >
      <div
        data-testid="chessboard-grid"
        className="grid grid-cols-8 grid-rows-8 w-full h-full overflow-hidden touch-none sm:rounded-[3px] shadow-[0_8px_28px_rgba(0,0,0,0.45)]"
      >
        {RANKS.map((rank, rIdx) =>
          FILES.map((file, cIdx) => {
            const sq = `${file}${rank}` as Square;
            const isLight = (rIdx + cIdx) % 2 === 0;
            const piece = chess.get(sq);
            const isSelected = activeSelected === sq;
            const isLegalTarget = legalMovesForSelected.has(sq);
            const isAttackedByEnemy = enemyAttackedSquares.has(sq);
            const isLastMove = lastMove?.from === sq || lastMove?.to === sq;
            const isHintFrom = hintFromSquare === sq;
            const isHintTo = hintToSquare === sq;
            const isKingInCheck = kingInCheckSquare === sq;
            const isBlunderTarget = blunderTargetSquare === sq;
            const isBlunderAttacker = blunderAttackerSquares.includes(sq);
            const isShaking = shakingSquare === sq;
            const isGoalSquare = goalSquares.includes(sq);
            const isDangerSquare = dangerSquares.includes(sq);
            const isSuboptimalSquare = suboptimalSquare === sq;
            const cornerBadge = squareBadges[sq];

            // Classic Chess.com high-contrast Ice-White (#DEE3E6) & Slate-Blue (#8CA2AD) palette
            let squareBg = isLight ? 'bg-[#DEE3E6]' : 'bg-[#8CA2AD]';
            if (isLastMove) {
              squareBg = isLight ? 'bg-[#C9DD87]' : 'bg-[#89B06A]';
            }
            if (isDangerSquare && !isSelected) {
              squareBg = isLight ? 'bg-rose-200/95' : 'bg-rose-500/80';
            }
            if (isGoalSquare && !isSelected) {
              squareBg = isLight ? 'bg-teal-200/95' : 'bg-teal-600/85';
            }
            if (isSelected) {
              squareBg = isLight ? 'bg-[#D7E479]' : 'bg-[#A1BC58]';
            }
            if (isSuboptimalSquare) {
              squareBg = 'bg-amber-300';
            }
            if (isKingInCheck && cornerBadge !== 'mate') {
              squareBg = 'bg-rose-500/90';
            }
            if (isBlunderTarget) {
              squareBg = 'bg-amber-400';
            }
            if (isBlunderAttacker) {
              squareBg = 'bg-orange-500';
            }

            const coordColor = isLight ? 'text-[#738A96]' : 'text-[#EEF3F6]';
            const showShieldWarning =
              showLegalDots &&
              visionHelperEnabled &&
              activeSelected !== null &&
              isLegalTarget &&
              isAttackedByEnemy;

            const pieceLabel = piece
              ? `${piece.color === 'w' ? 'أبيض' : 'أسود'} ${piece.type} ${sq}`
              : `مربع ${sq}`;

            return (
              <button
                key={sq}
                type="button"
                data-square={sq}
                aria-label={pieceLabel}
                onClick={() => handleSquareClick(sq)}
                onDragStart={(e) => handleDragStart(sq, e)}
                onDragOver={handleDragOver}
                onDrop={(e) => handleDrop(sq, e)}
                draggable={Boolean(
                  interactive && piece && piece.color === playerColor && chess.turn() === playerColor
                )}
                className={`relative flex items-center justify-center w-full h-full transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#81B64C] focus-visible:z-10 ${squareBg}`}
              >
                {/* Crisp inset rank coordinate on leftmost column (file a) */}
                {showCoordinates && cIdx === 0 && (
                  <span
                    className={`absolute top-0.5 left-1 text-[10px] sm:text-[11px] font-extrabold leading-none pointer-events-none select-none ${coordColor}`}
                  >
                    {rank}
                  </span>
                )}

                {/* Crisp inset file coordinate on bottom rank (rank 1) */}
                {showCoordinates && rIdx === 7 && (
                  <span
                    className={`absolute bottom-0.5 right-1 text-[10px] sm:text-[11px] font-extrabold leading-none pointer-events-none select-none ${coordColor}`}
                  >
                    {file}
                  </span>
                )}

                {/* Smart Hint pulsing ring (Hint 1 = source piece, Hint 2 = target square) */}
                {(isHintFrom || isHintTo) && (
                  <span
                    className={`absolute inset-1 rounded-md border-[3px] pointer-events-none animate-pulse z-20 ${
                      isHintFrom
                        ? 'border-amber-400 bg-amber-300/25'
                        : 'border-[#81B64C] bg-[#81B64C]/25'
                    }`}
                  />
                )}

                {/* Red Danger Square Warning Overlay (guarded by enemy pieces) */}
                {isDangerSquare && (
                  <span
                    data-danger-square="true"
                    className="absolute inset-0.5 rounded-md border-2 border-rose-600/90 bg-rose-500/20 pointer-events-none z-10 flex items-start justify-end p-0.5"
                  >
                    <ShieldAlert className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-700 fill-rose-100 drop-shadow" />
                  </span>
                )}

                {/* Teal Goal Square Highlight Ring (Academy drills) */}
                {isGoalSquare && (
                  <span
                    data-goal-square="true"
                    className="absolute inset-0.5 rounded-md border-[3px] border-teal-500 bg-teal-400/20 pointer-events-none z-10 flex items-center justify-center"
                  >
                    {!piece && (
                      <span className="w-4 h-4 sm:w-5 sm:h-5 rounded-full border-[3px] border-teal-700/80 bg-teal-300/60" />
                    )}
                  </span>
                )}

                {/* Legal move indicator */}
                {showLegalDots && isLegalTarget && !showShieldWarning && (
                  <span
                    data-legal-dot="true"
                    className={`pointer-events-none z-10 ${
                      piece
                        ? 'absolute inset-[5%] rounded-full border-[4px] border-black/25'
                        : 'w-[30%] h-[30%] rounded-full bg-black/22'
                    }`}
                  />
                )}

                {/* Visual Threat Overlay: attacked legal move square gets a red warning shield */}
                {showShieldWarning && (
                  <span
                    className="absolute inset-0.5 rounded-md border-2 border-rose-600 bg-rose-500/25 pointer-events-none z-20 flex items-start justify-end p-0.5"
                    title="مربع مهدد!"
                  >
                    <ShieldAlert className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-700 fill-rose-100 drop-shadow" />
                  </span>
                )}

                {/* Blunder attacker badge */}
                {isBlunderAttacker && (
                  <span className="absolute top-0.5 right-0.5 z-20 pointer-events-none">
                    <AlertTriangle className="w-4 h-4 text-white fill-rose-600 drop-shadow" />
                  </span>
                )}

                {/* Large Crisp Classic Staunton Chess Piece (~88% of square) */}
                {piece && (
                  <motion.div
                    layoutId={`piece-${sq}-${piece.color}-${piece.type}`}
                    initial={{ scale: 0.92, opacity: 0.95 }}
                    animate={{
                      scale: isSelected ? 1.07 : 1,
                      y: isSelected ? -1.5 : 0,
                      opacity: 1,
                    }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    className={`w-[88%] h-[88%] z-10 pointer-events-none drop-shadow-[0_2px_2px_rgba(0,0,0,0.22)] ${
                      isShaking ? 'animate-piece-shake' : ''
                    }`}
                  >
                    <ChessPieceSvg type={piece.type} color={piece.color} />
                  </motion.div>
                )}

                {/* Chess.com-Style Square Corner Badges (✓ winning piece, Crown winning King, Red Mate icon) */}
                {cornerBadge && (
                  <motion.span
                    data-testid={`square-badge-${sq}`}
                    data-badge-kind={cornerBadge}
                    initial={{ scale: 0.4, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                    className={`absolute top-[2%] right-[2%] z-30 pointer-events-none w-[36%] h-[36%] min-w-[18px] min-h-[18px] max-w-[24px] max-h-[24px] rounded-full flex items-center justify-center shadow-[0_2px_5px_rgba(0,0,0,0.35)] ring-[1.5px] ring-white ${
                      cornerBadge === 'mate'
                        ? 'bg-[#E02828] text-white'
                        : 'bg-[#81B64C] text-white'
                    }`}
                  >
                    {cornerBadge === 'check' && (
                      <Check className="w-[68%] h-[68%]" strokeWidth={3.5} />
                    )}
                    {cornerBadge === 'crown' && (
                      <Crown className="w-[64%] h-[64%] fill-white" strokeWidth={2.2} />
                    )}
                    {cornerBadge === 'mate' && (
                      <Hash className="w-[64%] h-[64%]" strokeWidth={3.2} />
                    )}
                  </motion.span>
                )}
              </button>
            );
          })
        )}
      </div>

      {/* Red Attack Arrow Overlay (shows defending enemy piece striking a guarded capture) */}
      {attackArrow && (() => {
        const fromCol = FILES.indexOf(attackArrow.from[0] as (typeof FILES)[number]);
        const fromRow = RANKS.indexOf(attackArrow.from[1] as (typeof RANKS)[number]);
        const toCol = FILES.indexOf(attackArrow.to[0] as (typeof FILES)[number]);
        const toRow = RANKS.indexOf(attackArrow.to[1] as (typeof RANKS)[number]);
        if (fromCol < 0 || fromRow < 0 || toCol < 0 || toRow < 0) return null;

        const x1 = (fromCol + 0.5) * 100;
        const y1 = (fromRow + 0.5) * 100;
        const x2 = (toCol + 0.5) * 100;
        const y2 = (toRow + 0.5) * 100;
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len;
        const uy = dy / len;
        const startX = x1 + ux * 18;
        const startY = y1 + uy * 18;
        const tipX = x2 - ux * 10;
        const tipY = y2 - uy * 10;
        const shaftEndX = tipX - ux * 28;
        const shaftEndY = tipY - uy * 28;
        const px = -uy;
        const py = ux;
        const headLeftX = shaftEndX + px * 22;
        const headLeftY = shaftEndY + py * 22;
        const headRightX = shaftEndX - px * 22;
        const headRightY = shaftEndY - py * 22;

        return (
          <svg
            key={`attack-${attackArrow.from}-${attackArrow.to}`}
            data-testid="red-attack-arrow"
            data-from={attackArrow.from}
            data-to={attackArrow.to}
            viewBox="0 0 800 800"
            className="absolute inset-0 w-full h-full pointer-events-none z-30"
          >
            {/* Attacker origin ring */}
            <motion.circle
              cx={x1}
              cy={y1}
              r="40"
              fill="#EF4444"
              fillOpacity="0.18"
              stroke="#DC2626"
              strokeWidth="7"
              initial={{ scale: 0.75, opacity: 0 }}
              animate={{ scale: 1, opacity: 0.95 }}
              transition={{ duration: 0.22 }}
              style={{ transformOrigin: `${x1}px ${y1}px` }}
            />
            {/* Endangered target pulse ring */}
            <motion.circle
              cx={x2}
              cy={y2}
              r="42"
              fill="#DC2626"
              fillOpacity="0.22"
              stroke="#FEE2E2"
              strokeWidth="6"
              strokeDasharray="14 10"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: [0.95, 1.06, 0.98], opacity: 0.98 }}
              transition={{ duration: 0.55, delay: 0.16 }}
              style={{ transformOrigin: `${x2}px ${y2}px` }}
            />
            {/* Outer white outline for sharp contrast on dark or green squares */}
            <motion.line
              x1={startX}
              y1={startY}
              x2={shaftEndX}
              y2={shaftEndY}
              stroke="#FEF2F2"
              strokeWidth="30"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 0.88 }}
              transition={{ duration: 0.34, ease: 'easeOut' }}
            />
            {/* Main vibrant red arrow shaft */}
            <motion.line
              x1={startX}
              y1={startY}
              x2={shaftEndX}
              y2={shaftEndY}
              stroke="#DC2626"
              strokeWidth="22"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 0.96 }}
              transition={{ duration: 0.34, ease: 'easeOut' }}
            />
            {/* Arrowhead */}
            <motion.polygon
              points={`${tipX},${tipY} ${headLeftX},${headLeftY} ${headRightX},${headRightY}`}
              fill="#DC2626"
              stroke="#FEF2F2"
              strokeWidth="5"
              strokeLinejoin="round"
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.98 }}
              transition={{ duration: 0.18, delay: 0.18 }}
            />
          </svg>
        );
      })()}

      {/* Translucent Emerald/Gold Demo Arrow Overlay (Show-Then-Do Intro Preview) */}
      {demoArrow && (() => {
        const fromCol = FILES.indexOf(demoArrow.from[0] as (typeof FILES)[number]);
        const fromRow = RANKS.indexOf(demoArrow.from[1] as (typeof RANKS)[number]);
        const toCol = FILES.indexOf(demoArrow.to[0] as (typeof FILES)[number]);
        const toRow = RANKS.indexOf(demoArrow.to[1] as (typeof RANKS)[number]);
        if (fromCol < 0 || fromRow < 0 || toCol < 0 || toRow < 0) return null;

        const x1 = (fromCol + 0.5) * 100;
        const y1 = (fromRow + 0.5) * 100;
        const x2 = (toCol + 0.5) * 100;
        const y2 = (toRow + 0.5) * 100;
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len;
        const uy = dy / len;
        const startX = x1 + ux * 16;
        const startY = y1 + uy * 16;
        const tipX = x2 - ux * 8;
        const tipY = y2 - uy * 8;
        const shaftEndX = tipX - ux * 30;
        const shaftEndY = tipY - uy * 30;
        const px = -uy;
        const py = ux;
        const headLeftX = shaftEndX + px * 24;
        const headLeftY = shaftEndY + py * 24;
        const headRightX = shaftEndX - px * 24;
        const headRightY = shaftEndY - py * 24;

        return (
          <svg
            data-testid="demo-intro-arrow"
            data-from={demoArrow.from}
            data-to={demoArrow.to}
            viewBox="0 0 800 800"
            className="absolute inset-0 w-full h-full pointer-events-none z-30"
          >
            <circle
              cx={x1}
              cy={y1}
              r="34"
              fill="#F59E0B"
              fillOpacity="0.28"
              stroke="#F59E0B"
              strokeWidth="6"
              strokeOpacity="0.85"
            />
            <circle
              cx={x2}
              cy={y2}
              r="38"
              fill="#81B64C"
              fillOpacity="0.24"
              stroke="#81B64C"
              strokeWidth="7"
              strokeDasharray="14 10"
              strokeOpacity="0.92"
            />
            <line
              x1={startX}
              y1={startY}
              x2={shaftEndX}
              y2={shaftEndY}
              stroke="#81B64C"
              strokeWidth="24"
              strokeLinecap="round"
              opacity="0.82"
            />
            <line
              x1={startX}
              y1={startY}
              x2={shaftEndX}
              y2={shaftEndY}
              stroke="#FEF08A"
              strokeWidth="8"
              strokeLinecap="round"
              opacity="0.78"
            />
            <polygon
              points={`${tipX},${tipY} ${headLeftX},${headLeftY} ${headRightX},${headRightY}`}
              fill="#81B64C"
              stroke="#FEF3C7"
              strokeWidth="5"
              strokeLinejoin="round"
              opacity="0.94"
            />
          </svg>
        );
      })()}
    </div>
  );
};
