import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';
import type { BotLevel } from '@/lib/chess-types';

export type ActiveBotId = 'cat' | 'robot' | 'knight' | 'champion';

export interface BotProfile {
  id: ActiveBotId;
  nameAr: string;
  tierAr: string;
  eloLabel: string;
  ageLabel: string;
  descriptionAr: string;
  accentColor: string;
  /** Static artwork slot under public/images/characters/ */
  avatarSrc: string;
}

export const BOT_PROFILES: BotProfile[] = [
  {
    id: 'cat',
    nameAr: 'القط المشاكس',
    tierAr: 'مبتدئ جداً',
    eloLabel: '~250 ELO',
    ageLabel: 'مناسب لعمر 5 سنوات',
    descriptionAr: 'يلعب بنقلات مرحة وعشوائية ويترك قطعه أحياناً لتستمتع بالفوز!',
    accentColor: '#16A34A',
    avatarSrc: '/images/characters/bot_cat.webp',
  },
  {
    id: 'robot',
    nameAr: 'الروبوت اللطيف',
    tierAr: 'سهل',
    eloLabel: '~500 ELO',
    ageLabel: 'مناسب لعمر 5–6 سنوات',
    descriptionAr: 'يصطاد القطع غير المحمية أحياناً ويلعب نقلات آمنة وبسيطة.',
    accentColor: '#0284C7',
    avatarSrc: '/images/characters/bot_robot.webp',
  },
  {
    id: 'knight',
    nameAr: 'الفارس الشجاع',
    tierAr: 'متوسط',
    eloLabel: '~800 ELO',
    ageLabel: 'مناسب لعمر 6–7 سنوات',
    descriptionAr: 'يفكّر لخطوتين للأمام، يحب وسط الرقعة، ويدافع عن قطعه بذكاء.',
    accentColor: '#D97706',
    avatarSrc: '/images/characters/bot_knight.webp',
  },
  {
    id: 'champion',
    nameAr: 'البطل الحكيم',
    tierAr: 'تحدي',
    eloLabel: '~1100 ELO',
    ageLabel: 'تحدي الأبطال (+7)',
    descriptionAr: 'يفكّر لثلاث خطوات للأمام بخطط متقدمة ويبحث عن الكش مات!',
    accentColor: '#7C3AED',
    avatarSrc: '/images/characters/bot_sage.webp',
  },
];

export const BOT_PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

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

// Center preference bonus for Depth-2 Knight bot
const CENTER_BONUS: number[][] = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [0, 2, 2, 2, 2, 2, 2, 0],
  [0, 2, 6, 8, 8, 6, 2, 0],
  [0, 2, 8, 16, 16, 8, 2, 0],
  [0, 2, 8, 16, 16, 8, 2, 0],
  [0, 2, 6, 8, 8, 6, 2, 0],
  [0, 2, 2, 2, 2, 2, 2, 0],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

const MATE_SCORE = 90000;
const MAX_SEARCH_NODES = 4500;
const MAX_SEARCH_TIME_MS = 220;

/** Maps legacy bot IDs ('fox' | 'owl') cleanly onto the 4 active calibrated tiers. */
export function normalizeBotTier(botLevel: BotLevel): ActiveBotId {
  if (botLevel === 'fox') return 'knight';
  if (botLevel === 'owl') return 'champion';
  if (botLevel === 'cat' || botLevel === 'robot' || botLevel === 'knight' || botLevel === 'champion') {
    return botLevel;
  }
  return 'cat';
}

export function getBotProfile(botLevel: BotLevel): BotProfile {
  const tier = normalizeBotTier(botLevel);
  return BOT_PROFILES.find((b) => b.id === tier) ?? BOT_PROFILES[0];
}

/**
 * Fast static board evaluation from `perspectiveColor`'s POV (no expensive move generation).
 * `useFullPst = true` uses full piece-square tables (Champion);
 * `useFullPst = false` uses material + basic center preference (Knight).
 */
export function evaluateBoardStatic(
  chess: Chess,
  perspectiveColor: Color,
  useFullPst = true
): number {
  const board = chess.board();
  let score = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;
      const pstRow = piece.color === 'w' ? r : 7 - r;
      const positional = useFullPst
        ? PST_MAP[piece.type][pstRow][c]
        : piece.type === 'k'
        ? 0
        : CENTER_BONUS[r][c];
      const pieceScore = BOT_PIECE_VALUES[piece.type] + positional;
      if (piece.color === perspectiveColor) {
        score += pieceScore;
      } else {
        score -= pieceScore;
      }
    }
  }

  return score;
}

/**
 * Evaluates board position including terminal checkmate/draw check.
 */
export function evaluateBoardPosition(
  chess: Chess,
  perspectiveColor: Color,
  useFullPst = true,
  depthRemaining = 0
): number {
  if (chess.isCheckmate()) {
    const mateVal = MATE_SCORE + depthRemaining * 100;
    return chess.turn() === perspectiveColor ? -mateVal : mateVal;
  }
  if (chess.isStalemate() || chess.isDraw()) {
    return 0;
  }
  return evaluateBoardStatic(chess, perspectiveColor, useFullPst);
}

function orderMovesForSearch(moves: Move[]): Move[] {
  return [...moves].sort((a, b) => {
    const captureA = a.captured
      ? BOT_PIECE_VALUES[a.captured] * 10 - BOT_PIECE_VALUES[a.piece]
      : 0;
    const captureB = b.captured
      ? BOT_PIECE_VALUES[b.captured] * 10 - BOT_PIECE_VALUES[b.piece]
      : 0;
    const promoA = a.promotion ? 8000 : 0;
    const promoB = b.promotion ? 8000 : 0;
    const checkA = a.san.includes('+') || a.san.includes('#') ? 250 : 0;
    const checkB = b.san.includes('+') || b.san.includes('#') ? 250 : 0;
    return captureB + promoB + checkB - (captureA + promoA + checkA);
  });
}

function alphaBeta(
  chess: Chess,
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  botColor: Color,
  useFullPst: boolean,
  budget: { nodes: number; deadline: number }
): number {
  budget.nodes += 1;

  if (depth === 0 || budget.nodes >= MAX_SEARCH_NODES || Date.now() >= budget.deadline) {
    return evaluateBoardStatic(chess, botColor, useFullPst);
  }

  const rawMoves = chess.moves({ verbose: true });
  if (rawMoves.length === 0) {
    if (chess.inCheck()) {
      const mateVal = MATE_SCORE + depth * 100;
      return chess.turn() === botColor ? -mateVal : mateVal;
    }
    return 0; // Stalemate
  }

  const moves = depth >= 2 ? orderMovesForSearch(rawMoves) : rawMoves;

  if (maximizing) {
    let best = -Infinity;
    for (const move of moves) {
      chess.move(move);
      const score = alphaBeta(chess, depth - 1, alpha, beta, false, botColor, useFullPst, budget);
      chess.undo();
      if (score > best) best = score;
      if (score > alpha) alpha = score;
      if (beta <= alpha || budget.nodes >= MAX_SEARCH_NODES || Date.now() >= budget.deadline) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const move of moves) {
      chess.move(move);
      const score = alphaBeta(chess, depth - 1, alpha, beta, true, botColor, useFullPst, budget);
      chess.undo();
      if (score < best) best = score;
      if (score < beta) beta = score;
      if (beta <= alpha || budget.nodes >= MAX_SEARCH_NODES || Date.now() >= budget.deadline) break;
    }
    return best;
  }
}

function pickRandom<T>(arr: T[], rng: () => number): T {
  const idx = Math.max(0, Math.min(arr.length - 1, Math.floor(rng() * arr.length)));
  return arr[idx];
}

/**
 * Tier 1 — القط المشاكس (~250 ELO):
 * 80% playful random legal moves, 20% simple captures.
 * Frequently leaves pieces undefended so a 5-year-old experiences real, fun victories.
 */
function pickCatMove(legalMoves: Move[], rng: () => number): Move {
  const captures = legalMoves.filter((m) => Boolean(m.captured));
  if (captures.length > 0 && rng() < 0.2) {
    return pickRandom(captures, rng);
  }
  const quietMoves = legalMoves.filter((m) => !m.san.includes('+') && !m.san.includes('#'));
  const pool = quietMoves.length > 0 && rng() < 0.8 ? quietMoves : legalMoves;
  return pickRandom(pool, rng);
}

/**
 * Tier 2 — الروبوت اللطيف (~500 ELO):
 * Captures obvious undefended pieces ~50% of the time; otherwise makes safe random moves.
 */
function pickRobotMove(chess: Chess, legalMoves: Move[], botColor: Color, rng: () => number): Move {
  const enemyColor: Color = botColor === 'w' ? 'b' : 'w';

  const undefendedCaptures: Move[] = [];
  const safeMoves: Move[] = [];

  for (const m of legalMoves) {
    chess.move(m);
    const to = m.to as Square;
    const enemyAttackers = chess.attackers(to, enemyColor);
    const isLandingSafe = enemyAttackers.length === 0;
    chess.undo();

    if (m.captured && isLandingSafe) {
      undefendedCaptures.push(m);
    }
    if (isLandingSafe) {
      safeMoves.push(m);
    }
  }

  if (undefendedCaptures.length > 0 && rng() < 0.5) {
    // Prefer higher-value undefended capture
    undefendedCaptures.sort(
      (a, b) =>
        (b.captured ? BOT_PIECE_VALUES[b.captured] : 0) -
        (a.captured ? BOT_PIECE_VALUES[a.captured] : 0)
    );
    return undefendedCaptures[0];
  }

  if (safeMoves.length > 0) {
    return pickRandom(safeMoves, rng);
  }

  return pickRandom(legalMoves, rng);
}

/**
 * Tier 3 (Depth-2 Minimax + material + center preference) &
 * Tier 4 (Depth-3 Alpha-Beta + PST + checkmate preference).
 */
function pickSearchMove(
  chess: Chess,
  legalMoves: Move[],
  botColor: Color,
  totalDepth: 2 | 3,
  useFullPst: boolean,
  rng: () => number
): Move {
  const ordered = orderMovesForSearch(legalMoves);

  // Instant mate-in-1 check
  for (const m of ordered) {
    chess.move(m);
    const isMate = chess.isCheckmate();
    chess.undo();
    if (isMate) return m;
  }

  const budget = { nodes: 0, deadline: Date.now() + MAX_SEARCH_TIME_MS };
  let bestScore = -Infinity;
  let bestMove = ordered[0];
  let alpha = -Infinity;
  const beta = Infinity;

  const remainingDepth = totalDepth - 1;
  const jitterAmplitude = totalDepth === 2 ? 6 : 2;

  for (let i = 0; i < ordered.length; i++) {
    if (i > 0 && Date.now() >= budget.deadline) break;
    const m = ordered[i];
    chess.move(m);
    const score = alphaBeta(
      chess,
      remainingDepth,
      alpha,
      beta,
      false,
      botColor,
      useFullPst,
      budget
    );
    chess.undo();

    const noisyScore = score + (rng() - 0.5) * jitterAmplitude;
    if (noisyScore > bestScore) {
      bestScore = noisyScore;
      bestMove = m;
    }
    if (score > alpha) {
      alpha = score;
    }
  }

  return bestMove;
}

/**
 * Bulletproof 100% offline bot move selector powered strictly by `chess.js`.
 * Wrapped in `try/catch`: ALWAYS returns a valid legal move if `chess.moves().length > 0`,
 * so a bot can NEVER freeze or crash on its turn.
 */
export function chooseOfflineBotMove(
  fen: string,
  botLevel: BotLevel,
  rng: () => number = Math.random
): Move | null {
  let chess: Chess;
  try {
    chess = new Chess(fen);
  } catch {
    return null;
  }

  const legalMoves = chess.moves({ verbose: true });
  if (legalMoves.length === 0) return null;

  try {
    const botColor = chess.turn();
    const tier = normalizeBotTier(botLevel);

    let chosen: Move;
    if (tier === 'cat') {
      chosen = pickCatMove(legalMoves, rng);
    } else if (tier === 'robot') {
      chosen = pickRobotMove(chess, legalMoves, botColor, rng);
    } else if (tier === 'knight') {
      chosen = pickSearchMove(chess, legalMoves, botColor, 2, false, rng);
    } else {
      chosen = pickSearchMove(chess, legalMoves, botColor, 3, true, rng);
    }

    // Sanity-verify the chosen move is strictly legal in this exact position
    const verify = new Chess(fen);
    const applied = verify.move({
      from: chosen.from,
      to: chosen.to,
      promotion: chosen.promotion,
    });
    if (applied) {
      return applied;
    }
    return legalMoves[0];
  } catch {
    // Guaranteed fallback so the bot NEVER hangs or throws
    return legalMoves[0];
  }
}

export interface GameOverEvaluation {
  isOver: boolean;
  result?: 'win' | 'loss' | 'draw';
  reasonAr?: string;
  drawType?: 'stalemate' | 'threefold' | 'insufficient' | 'fifty-move' | 'draw';
}

/**
 * Pure `chess.js` game-over evaluation covering checkmate, stalemate,
 * threefold repetition, insufficient material, and 50-move / general draws.
 */
export function evaluateMatchGameOver(chess: Chess, playerColor: Color = 'w'): GameOverEvaluation {
  if (!chess.isGameOver()) {
    return { isOver: false };
  }

  if (chess.isCheckmate()) {
    const playerWon = chess.turn() !== playerColor;
    return {
      isOver: true,
      result: playerWon ? 'win' : 'loss',
      reasonAr: playerWon
        ? 'كش مات رائع! لقد فزت في المباراة يا بطل!'
        : 'كش مات للخصم — أحسنت المحاولة وتعلمت الكثير!',
    };
  }

  if (chess.isStalemate()) {
    return {
      isOver: true,
      result: 'draw',
      drawType: 'stalemate',
      reasonAr: 'تعادل (خنق الملك — لا توجد نقلات قانونية)!',
    };
  }

  if (chess.isThreefoldRepetition()) {
    return {
      isOver: true,
      result: 'draw',
      drawType: 'threefold',
      reasonAr: 'تعادل بسبب تكرار نفس الوضع ثلاث مرات!',
    };
  }

  if (chess.isInsufficientMaterial()) {
    return {
      isOver: true,
      result: 'draw',
      drawType: 'insufficient',
      reasonAr: 'تعادل لعدم كفاية القطع لتنفيذ كش مات!',
    };
  }

  return {
    isOver: true,
    result: 'draw',
    drawType: 'draw',
    reasonAr: 'انتهت المباراة بالتعادل المشرف!',
  };
}

export interface MatchSnapshot {
  fen: string;
  pgn: string;
  lastMove: { from: Square; to: Square } | null;
}

/**
 * Pops the bot's last move AND the player's last move from a snapshot stack
 * so "تراجع" (Undo) always returns cleanly to the child's previous turn.
 * If the child moved and the bot hasn't replied yet (Black's turn), pops 1 ply.
 */
export function computeUndoMatchHistory(
  snapshots: MatchSnapshot[],
  currentTurn: Color
): { nextSnapshots: MatchSnapshot[]; restored: MatchSnapshot } | null {
  if (snapshots.length <= 1) return null;

  const pliesToPop = currentTurn === 'w' ? Math.min(2, snapshots.length - 1) : 1;
  const nextSnapshots = snapshots.slice(0, snapshots.length - pliesToPop);
  const restored = nextSnapshots[nextSnapshots.length - 1];
  return { nextSnapshots, restored };
}
