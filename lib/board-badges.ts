import { Chess, type Color, type Square } from 'chess.js';
import { FILES, RANKS } from './chess-helpers';

export type SquareBadgeKind = 'check' | 'crown' | 'mate';

export type SquareBadgesMap = Partial<Record<Square, SquareBadgeKind>>;

/**
 * Computes Chess.com-style square corner badges after a drill or puzzle move completes:
 * - Green checkmark (`check`) on the winning moved piece
 * - Green crown (`crown`) on the winning side's King (if present on a different square)
 * - Red mate icon (`mate`) on a checkmated enemy King
 */
export function computeSolveBadges(
  fen: string,
  winningMoveTo: Square | null,
  playerColor: Color = 'w'
): SquareBadgesMap {
  const badges: SquareBadgesMap = {};

  if (winningMoveTo) {
    badges[winningMoveTo] = 'check';
  }

  let chess: Chess;
  try {
    chess = new Chess(fen);
  } catch {
    return badges;
  }

  const enemyColor: Color = playerColor === 'w' ? 'b' : 'w';
  const board = chess.board();
  let playerKingSq: Square | null = null;
  let enemyKingSq: Square | null = null;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece || piece.type !== 'k') continue;
      const sq = `${FILES[c]}${RANKS[r]}` as Square;
      if (piece.color === playerColor) {
        playerKingSq = sq;
      } else if (piece.color === enemyColor) {
        enemyKingSq = sq;
      }
    }
  }

  if (playerKingSq && playerKingSq !== winningMoveTo) {
    badges[playerKingSq] = 'crown';
  }

  if (chess.isCheckmate() && enemyKingSq) {
    badges[enemyKingSq] = 'mate';
  }

  return badges;
}
