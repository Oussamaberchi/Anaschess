import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';
import type { BotLevel, MatchMode } from './chess-types';
import { PIECE_VALUES } from './chess-helpers';

export interface MatchModeConfig {
  id: MatchMode;
  order: number;
  titleAr: string;
  subtitleAr: string;
  fen: string;
}

export const MATCH_MODES: MatchModeConfig[] = [
  {
    id: 'pawns',
    order: 1,
    titleAr: 'المرحلة 1: حرب الجنود والملوك',
    subtitleAr: 'ملوك و8 جنود لكل لاعب — تعلّم بنية الجنود والترقية لوزيرة!',
    fen: '4k3/pppppppp/8/8/8/8/PPPPPPPP/4K3 w - - 0 1',
  },
  {
    id: 'rooks',
    order: 2,
    titleAr: 'المرحلة 2: معركة القلاع',
    subtitleAr: 'ملوك وقلاع وجنود — تعلّم السيطرة على الأعمدة والصف الأخير.',
    fen: 'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1',
  },
  {
    id: 'minors',
    order: 3,
    titleAr: 'المرحلة 3: معركة الفرسان والأفيال',
    subtitleAr: 'الجيش الكامل ما عدا الوزيرتين — تكتيكات ممتعة ومتوازنة.',
    fen: 'rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNB1KBNR w KQkq - 0 1',
  },
  {
    id: 'full',
    order: 4,
    titleAr: 'المرحلة 4: المباراة الحقيقية الكاملة',
    subtitleAr: '32 قطعة كاملة بجميع قوانين الشطرنج: التبييت، الترقية، والأخذ بالتجاوز.',
    fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  },
];

export interface BotMeta {
  id: BotLevel;
  nameAr: string;
  eloLabel: string;
  ageLabel: string;
  descriptionAr: string;
  accentColor: string;
}

export const BOTS: BotMeta[] = [
  {
    id: 'cat',
    nameAr: 'القط المشاكس',
    eloLabel: 'تصنيف ٤٠٠',
    ageLabel: 'مناسب لعمر 5 سنوات',
    descriptionAr: 'يلعب بنقلات لطيفة وأحياناً يترك قطعه دون حماية لتصطادها!',
    accentColor: '#16A34A',
  },
  {
    id: 'fox',
    nameAr: 'الثعلب الذكي',
    eloLabel: 'تصنيف ٧٠٠',
    ageLabel: 'مناسب لعمر 5–6 سنوات',
    descriptionAr: 'ينتبه للقطع المكشوفة ويتجنب الأخطاء المباشرة في نقلة واحدة.',
    accentColor: '#D97706',
  },
  {
    id: 'owl',
    nameAr: 'البومة الحكيمة',
    eloLabel: 'تصنيف ١٠٠٠',
    ageLabel: 'تحدي الأبطال (+6)',
    descriptionAr: 'يفكر لنقلتين للأمام، يسيطر على الوسط، وينفذ كش ملك إذا سنحت الفرصة!',
    accentColor: '#7C3AED',
  },
];

// Piece-square tables from White's perspective (rank 8 at index 0 -> rank 1 at index 7)
const PAWN_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [50, 50, 50, 50, 50, 50, 50, 50],
  [10, 10, 20, 30, 30, 20, 10, 10],
  [5, 5, 10, 27, 27, 10, 5, 5],
  [0, 0, 0, 24, 24, 0, 0, 0],
  [5, -5, -10, 0, 0, -10, -5, 5],
  [5, 10, 10, -20, -20, 10, 10, 5],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

const KNIGHT_PST = [
  [-50, -40, -30, -30, -30, -30, -40, -50],
  [-40, -20, 0, 0, 0, 0, -20, -40],
  [-30, 0, 12, 16, 16, 12, 0, -30],
  [-30, 5, 16, 22, 22, 16, 5, -30],
  [-30, 0, 16, 22, 22, 16, 0, -30],
  [-30, 5, 12, 16, 16, 12, 5, -30],
  [-40, -20, 0, 5, 5, 0, -20, -40],
  [-50, -40, -30, -30, -30, -30, -40, -50],
];

const BISHOP_PST = [
  [-20, -10, -10, -10, -10, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 8, 12, 12, 8, 0, -10],
  [-10, 5, 8, 12, 12, 8, 5, -10],
  [-10, 0, 12, 12, 12, 12, 0, -10],
  [-10, 10, 10, 10, 10, 10, 10, -10],
  [-10, 6, 0, 0, 0, 0, 6, -10],
  [-20, -10, -10, -10, -10, -10, -10, -20],
];

const ROOK_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [6, 12, 12, 12, 12, 12, 12, 6],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [0, 0, 0, 6, 6, 0, 0, 0],
];

const QUEEN_PST = [
  [-20, -10, -10, -5, -5, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 6, 6, 6, 6, 0, -10],
  [-5, 0, 6, 6, 6, 6, 0, -5],
  [0, 0, 6, 6, 6, 6, 0, -5],
  [-10, 5, 6, 6, 6, 6, 0, -10],
  [-10, 0, 5, 0, 0, 0, 0, -10],
  [-20, -10, -10, -5, -5, -10, -10, -20],
];

const KING_PST = [
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-20, -30, -30, -40, -40, -30, -30, -20],
  [-10, -20, -20, -20, -20, -20, -20, -10],
  [20, 20, 0, 0, 0, 0, 20, 20],
  [20, 30, 10, 0, 0, 10, 30, 20],
];

const PST_MAP: Record<PieceSymbol, number[][]> = {
  p: PAWN_PST,
  n: KNIGHT_PST,
  b: BISHOP_PST,
  r: ROOK_PST,
  q: QUEEN_PST,
  k: KING_PST,
};

/**
 * Evaluates board position from `perspectiveColor`'s point of view (positive = good for perspectiveColor).
 */
export function evaluateBoard(chess: Chess, perspectiveColor: Color): number {
  if (chess.isCheckmate()) {
    return chess.turn() === perspectiveColor ? -99999 : 99999;
  }
  if (chess.isDraw() || chess.isStalemate()) {
    return 0;
  }

  const board = chess.board();
  let score = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;
      const pstRow = piece.color === 'w' ? r : 7 - r;
      const pieceScore = PIECE_VALUES[piece.type] + PST_MAP[piece.type][pstRow][c];
      if (piece.color === perspectiveColor) {
        score += pieceScore;
      } else {
        score -= pieceScore;
      }
    }
  }

  return score;
}

function orderMoves(moves: Move[]): Move[] {
  return [...moves].sort((a, b) => {
    const scoreA = (a.captured ? PIECE_VALUES[a.captured] : 0) + (a.promotion ? 800 : 0);
    const scoreB = (b.captured ? PIECE_VALUES[b.captured] : 0) + (b.promotion ? 800 : 0);
    return scoreB - scoreA;
  });
}

function minimax(
  chess: Chess,
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  botColor: Color
): number {
  if (depth === 0 || chess.isGameOver()) {
    return evaluateBoard(chess, botColor);
  }

  const moves = orderMoves(chess.moves({ verbose: true }));

  if (maximizing) {
    let maxEval = -Infinity;
    for (const move of moves) {
      chess.move(move);
      const ev = minimax(chess, depth - 1, alpha, beta, false, botColor);
      chess.undo();
      if (ev > maxEval) maxEval = ev;
      if (ev > alpha) alpha = ev;
      if (beta <= alpha) break;
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    for (const move of moves) {
      chess.move(move);
      const ev = minimax(chess, depth - 1, alpha, beta, true, botColor);
      chess.undo();
      if (ev < minEval) minEval = ev;
      if (ev < beta) beta = ev;
      if (beta <= alpha) break;
    }
    return minEval;
  }
}

/**
 * Picks a legal move for the selected Kid-Adaptive Bot.
 * Returns null if no legal moves exist.
 */
export function chooseBotMove(fen: string, botLevel: BotLevel, rng: () => number = Math.random): Move | null {
  const chess = new Chess(fen);
  const botColor = chess.turn();
  const enemyColor: Color = botColor === 'w' ? 'b' : 'w';
  const legalMoves = chess.moves({ verbose: true });

  if (legalMoves.length === 0) return null;

  // Cat (400 Elo): Plays legal moves, takes simple captures ~40% of the time, leaves opportunities for the child
  if (botLevel === 'cat') {
    const captures = legalMoves.filter((m) => Boolean(m.captured));
    if (captures.length > 0 && rng() < 0.4) {
      return captures[Math.floor(rng() * captures.length)];
    }
    // Prefer non-checking quiet moves often so the 5-year-old isn't overwhelmed
    const nonChecks = legalMoves.filter((m) => !m.san.includes('+'));
    const pool = nonChecks.length > 0 && rng() < 0.75 ? nonChecks : legalMoves;
    return pool[Math.floor(rng() * pool.length)];
  }

  // Fox (700 Elo): 1-ply material & safety check — takes hanging pieces and avoids 1-move blunders
  if (botLevel === 'fox') {
    // Immediate mate-in-1 check
    for (const m of legalMoves) {
      chess.move(m);
      if (chess.isCheckmate()) {
        chess.undo();
        return m;
      }
      chess.undo();
    }

    let bestScore = -Infinity;
    let bestMoves: Move[] = [];

    for (const m of legalMoves) {
      chess.move(m);
      let score = evaluateBoard(chess, botColor);
      // Penalize moving onto a square attacked by enemy where our piece is worth more than what we took or undefended
      const to = m.to as Square;
      const enemyAttackers = chess.attackers(to, enemyColor);
      if (enemyAttackers.length > 0) {
        const myDefenders = chess.attackers(to, botColor);
        const pieceVal = PIECE_VALUES[m.promotion ?? m.piece];
        const minEnemy = Math.min(
          ...enemyAttackers.map((sq) => {
            const p = chess.get(sq);
            return p ? PIECE_VALUES[p.type] : 9999;
          })
        );
        if (myDefenders.length === 0) {
          score -= pieceVal * 0.9;
        } else if (minEnemy < pieceVal) {
          score -= (pieceVal - minEnemy) * 0.85;
        }
      }
      chess.undo();

      // Add tiny jitter so Fox doesn't play identical openings every game
      const jitter = (rng() - 0.5) * 12;
      const total = score + jitter;
      if (total > bestScore) {
        bestScore = total;
        bestMoves = [m];
      }
    }

    return bestMoves[0] ?? legalMoves[0];
  }

  // Owl (1000 Elo): 2-ply Minimax with Alpha-Beta & Piece-Square Tables
  const ordered = orderMoves(legalMoves);
  let bestEval = -Infinity;
  let bestMove = ordered[0];

  for (const m of ordered) {
    chess.move(m);
    if (chess.isCheckmate()) {
      chess.undo();
      return m;
    }
    const ev = minimax(chess, 1, -Infinity, Infinity, false, botColor);
    chess.undo();

    // Small center/variety tiebreaker
    const tiebreak = (rng() - 0.5) * 4;
    if (ev + tiebreak > bestEval) {
      bestEval = ev + tiebreak;
      bestMove = m;
    }
  }

  return bestMove;
}
