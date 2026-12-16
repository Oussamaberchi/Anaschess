import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';
import type { BlunderCheckResult } from './chess-types';

export const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

export const PIECE_NAMES_AR: Record<PieceSymbol, string> = {
  p: 'الجندي',
  n: 'الحصان',
  b: 'الفيل',
  r: 'القلعة',
  q: 'الوزير',
  k: 'الملك',
};

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
export const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;

export const ALL_SQUARES: Square[] = RANKS.flatMap((rank) =>
  FILES.map((file) => `${file}${rank}` as Square)
);

/**
 * Returns all squares currently attacked by `byColor`.
 */
export function getAttackedSquares(chess: Chess, byColor: Color): Set<Square> {
  const attacked = new Set<Square>();
  for (const sq of ALL_SQUARES) {
    if (chess.isAttacked(sq, byColor)) {
      attacked.add(sq);
    }
  }
  return attacked;
}

/**
 * Returns all legal moves for a specific square in the current chess position.
 */
export function getLegalMovesForSquare(chess: Chess, square: Square): Move[] {
  return chess.moves({ square, verbose: true });
}

/**
 * Checks if executing `move` puts the moved piece onto an unsafe square
 * (attacked by opponent and either undefended or attacked by a strictly lower-value piece).
 */
export function evaluateBlunderGuard(
  fen: string,
  from: Square,
  to: Square,
  promotion: 'q' | 'r' | 'b' | 'n' = 'q'
): BlunderCheckResult {
  const testGame = new Chess(fen);
  const movingPiece = testGame.get(from);
  if (!movingPiece) {
    return { isBlunder: false, attackers: [], reasonAr: '' };
  }

  const playerColor = movingPiece.color;
  const enemyColor: Color = playerColor === 'w' ? 'b' : 'w';

  let moveResult: Move;
  try {
    moveResult = testGame.move({ from, to, promotion });
  } catch {
    return { isBlunder: false, attackers: [], reasonAr: '' };
  }

  // Delivering checkmate is never a blunder!
  if (testGame.isCheckmate()) {
    return { isBlunder: false, attackers: [], reasonAr: '' };
  }

  const movedPieceType = moveResult.promotion ?? moveResult.piece;
  const movedValue = PIECE_VALUES[movedPieceType];
  const capturedValue = moveResult.captured ? PIECE_VALUES[moveResult.captured] : 0;

  const enemyAttackers = testGame.attackers(to, enemyColor);
  if (enemyAttackers.length === 0) {
    return { isBlunder: false, attackers: [], reasonAr: '' };
  }

  const defenders = testGame.attackers(to, playerColor);
  const lowestEnemyAttackerValue = Math.min(
    ...enemyAttackers.map((sq) => {
      const p = testGame.get(sq);
      return p ? PIECE_VALUES[p.type] : 9999;
    })
  );

  // Undefended on attacked square & didn't capture equal/greater value
  if (defenders.length === 0 && movedValue > capturedValue) {
    return {
      isBlunder: true,
      attackers: enemyAttackers,
      reasonAr: `${PIECE_NAMES_AR[movedPieceType]} سيكون مكشوفاً للهجوم دون حماية!`,
    };
  }

  // Attacked by a cheaper piece & didn't capture enough to compensate
  if (lowestEnemyAttackerValue < movedValue && movedValue - lowestEnemyAttackerValue > capturedValue) {
    return {
      isBlunder: true,
      attackers: enemyAttackers,
      reasonAr: `انتبه! قطعة أضعف تهدد ${PIECE_NAMES_AR[movedPieceType]} في هذا المربع.`,
    };
  }

  return { isBlunder: false, attackers: [], reasonAr: '' };
}

/**
 * Checks if the player had an obvious undefended enemy piece they could safely capture
 * instead of the non-capturing move they made.
 */
export function hasMissedFreeCapture(fen: string, playedFrom: Square, playedTo: Square): boolean {
  const game = new Chess(fen);
  const turn = game.turn();
  const enemy: Color = turn === 'w' ? 'b' : 'w';
  const legalMoves = game.moves({ verbose: true });

  // If the player just made a capture, they didn't ignore captures
  const playedMove = legalMoves.find((m) => m.from === playedFrom && m.to === playedTo);
  if (!playedMove || playedMove.captured) {
    return false;
  }

  // Look for a safe free capture (capturing an undefended non-king piece safely)
  for (const m of legalMoves) {
    if (!m.captured) continue;
    const after = new Chess(fen);
    after.move(m);
    if (after.attackers(m.to, enemy).length === 0) {
      return true;
    }
  }
  return false;
}

/**
 * Checks whether a puzzle move is safe (destination is not attacked by opponent, or is checkmate).
 */
export function isMoveLandingSafe(fen: string, from: Square, to: Square, promotion?: 'q' | 'r' | 'b' | 'n'): boolean {
  const game = new Chess(fen);
  const playerColor = game.turn();
  const enemyColor: Color = playerColor === 'w' ? 'b' : 'w';
  try {
    game.move({ from, to, promotion });
  } catch {
    return false;
  }
  if (game.isCheckmate()) return true;
  return game.attackers(to, enemyColor).length === 0;
}
