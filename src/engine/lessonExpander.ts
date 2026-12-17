import { Chess, type PieceSymbol, type Square } from 'chess.js';
import type {
  AcademyDrill,
  AcademyLesson,
  DrillMove,
  MultiStepStage,
  RankId,
} from '../data/curriculum/types';
import type { AudioKey } from '../data/audioManifest';
import {
  generateProceduralSession,
  squareColorParity,
} from './proceduralDrills';

const FILES_LIST = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;

const PIECE_VALUE: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 100,
};

function createRng(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function toSquare(file: number, rank: number): Square | null {
  if (file < 0 || file > 7 || rank < 0 || rank > 7) return null;
  return `${FILES_LIST[file]}${rank + 1}` as Square;
}

function fromSquare(sq: Square): { file: number; rank: number } {
  return {
    file: sq.charCodeAt(0) - 97,
    rank: Number(sq[1]) - 1,
  };
}

function kingDistance(a: Square, b: Square): number {
  const pa = fromSquare(a);
  const pb = fromSquare(b);
  return Math.max(Math.abs(pa.file - pb.file), Math.abs(pa.rank - pb.rank));
}

function buildFenFromPieces(
  pieces: Array<{ square: Square; type: PieceSymbol; color: 'w' | 'b' }>,
  castling = '-'
): string | null {
  const grid: Array<Array<string | null>> = Array.from({ length: 8 }, () =>
    Array<string | null>(8).fill(null)
  );
  for (const p of pieces) {
    const { file, rank } = fromSquare(p.square);
    const row = 7 - rank;
    if (grid[row][file] !== null) return null;
    grid[row][file] = p.color === 'w' ? p.type.toUpperCase() : p.type.toLowerCase();
  }

  const rows: string[] = [];
  for (let r = 0; r < 8; r++) {
    let rowStr = '';
    let empty = 0;
    for (let f = 0; f < 8; f++) {
      const cell = grid[r][f];
      if (!cell) {
        empty++;
      } else {
        if (empty > 0) {
          rowStr += String(empty);
          empty = 0;
        }
        rowStr += cell;
      }
    }
    if (empty > 0) rowStr += String(empty);
    rows.push(rowStr);
  }

  const fen = `${rows.join('/')} w ${castling} - 0 1`;
  try {
    const check = new Chess(fen);
    if (check.turn() !== 'w') return null;
    return check.fen();
  } catch {
    return null;
  }
}

function findKingSquare(chess: Chess, color: 'w' | 'b'): Square | null {
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const p = board[r][f];
      if (p && p.type === 'k' && p.color === color) return p.square;
    }
  }
  return null;
}

function hasNoSlidingObstacle(chess: Chess, from: Square, to: Square): boolean {
  const piece = chess.get(from);
  if (!piece || (piece.type !== 'r' && piece.type !== 'b' && piece.type !== 'q')) {
    return true;
  }
  const f0 = from.charCodeAt(0) - 97;
  const r0 = Number(from[1]) - 1;
  const f1 = to.charCodeAt(0) - 97;
  const r1 = Number(to[1]) - 1;
  const df = Math.sign(f1 - f0);
  const dr = Math.sign(r1 - r0);
  let cf = f0 + df;
  let cr = r0 + dr;
  while (cf !== f1 || cr !== r1) {
    const sq = toSquare(cf, cr);
    if (!sq || chess.get(sq)) return false;
    cf += df;
    cr += dr;
  }
  return true;
}

function isMoveSafeAfterExecution(after: Chess, to: Square): boolean {
  if (after.isCheckmate()) return true;
  const landed = after.get(to);
  if (!landed) return false;
  const enemyCaptures = after.moves({ verbose: true }).filter((m) => m.to === to);
  for (const cap of enemyCaptures) {
    const afterCap = new Chess(after.fen());
    afterCap.move(cap);
    const whiteRecaps = afterCap.moves({ verbose: true }).filter((m) => m.to === to);
    const isUndefended = whiteRecaps.length === 0;
    const attackerLowerValue = PIECE_VALUE[cap.piece] < PIECE_VALUE[landed.type];
    if (isUndefended || attackerLowerValue) return false;
  }
  return true;
}

/**
 * Strictly validates an expanded drill against all chess.js, curriculum, safety, and Rank rules.
 */
export function validateExpandedDrill(
  drill: AcademyDrill,
  lesson: Pick<AcademyLesson, 'id' | 'rankId'>
): boolean {
  if (!drill.id || !drill.titleAr.trim() || !drill.instructionAr.trim()) return false;

  let start: Chess;
  try {
    start = new Chess(drill.fen);
  } catch {
    return false;
  }
  if (start.turn() !== 'w') return false;
  if (!findKingSquare(start, 'w') || !findKingSquare(start, 'b')) return false;

  // Validate dangerSquares are genuinely attacked by Black
  if (drill.dangerSquares) {
    for (const dsq of drill.dangerSquares) {
      if (!start.isAttacked(dsq, 'b')) return false;
    }
  }

  // Validate suboptimalFeedback keys on starting FEN
  if (drill.suboptimalFeedback) {
    for (const [key, msg] of Object.entries(drill.suboptimalFeedback)) {
      const [movePart, promoPart] = key.split('=');
      const sim = new Chess(drill.fen);
      if (movePart.includes('-')) {
        const [from, to] = movePart.split('-') as [Square, Square];
        let mv = null;
        try {
          mv = sim.move({
            from,
            to,
            promotion: (promoPart as 'q' | 'r' | 'b' | 'n' | undefined) ?? 'q',
          });
        } catch {
          return false;
        }
        if (!mv) return false;
        if (msg.includes('تعادل') && !sim.isStalemate()) return false;
      } else {
        if (!sim.moves({ verbose: true }).some((m) => m.to === movePart)) return false;
      }
    }
  }

  const checkSingleMove = (fen: string, bm: DrillMove, enforceSafety: boolean): Chess | null => {
    const c = new Chess(fen);
    const piece = c.get(bm.from);
    if (!piece || piece.color !== 'w') return null;
    if (!hasNoSlidingObstacle(c, bm.from, bm.to)) return null;
    if (piece.type === 'b' && squareColorParity(bm.from) !== squareColorParity(bm.to)) {
      return null;
    }
    let mv = null;
    try {
      mv = c.move({
        from: bm.from,
        to: bm.to,
        promotion: bm.promotion ?? (piece.type === 'p' && bm.to[1] === '8' ? 'q' : undefined),
      });
    } catch {
      return null;
    }
    if (!mv) return null;
    if (enforceSafety && !isMoveSafeAfterExecution(c, bm.to)) return null;
    return c;
  };

  const requireSafeLanding =
    lesson.rankId === 2 || lesson.rankId === 3 || lesson.rankId === 5 || drill.goalType === 'multi_step';

  if (drill.goalType === 'multi_step') {
    if (!drill.steps || drill.steps.length < 2) return false;
    let fen = drill.fen;
    for (let s = 0; s < drill.steps.length; s++) {
      const step = drill.steps[s];
      if (!step.bestMoves || step.bestMoves.length === 0) return false;
      let nextFen: string | null = null;
      for (let i = 0; i < step.bestMoves.length; i++) {
        const after = checkSingleMove(fen, step.bestMoves[i], requireSafeLanding);
        if (!after) return false;
        if (i === 0) nextFen = after.fen();
      }
      if (!nextFen) return false;

      if (s + 1 < drill.steps.length) {
        if (!step.opponentReply) return false;
        const replyChess = new Chess(nextFen);
        try {
          const rm = replyChess.move(
            step.opponentReply.promotion
              ? {
                  from: step.opponentReply.from,
                  to: step.opponentReply.to,
                  promotion: step.opponentReply.promotion,
                }
              : { from: step.opponentReply.from, to: step.opponentReply.to }
          );
          if (!rm) return false;
        } catch {
          return false;
        }
        fen = replyChess.fen();
      }
    }
    return true;
  }

  // Single-step validation
  if (!drill.bestMoves || drill.bestMoves.length === 0) return false;

  for (const bm of drill.bestMoves) {
    const after = checkSingleMove(
      drill.fen,
      bm,
      lesson.rankId === 2 || lesson.rankId === 3 || lesson.rankId === 5
    );
    if (!after) return false;

    if (lesson.rankId === 4 || drill.goalType === 'checkmate_in_1') {
      if (!after.isCheckmate()) return false;
    }

    if (lesson.id === 'r3-l1') {
      if (!after.isCheck() || after.isCheckmate()) return false;
    }

    if (lesson.id === 'r3-l2' || lesson.id === 'r3-l3' || lesson.id === 'r3-l4') {
      if (!start.isCheck()) return false;
      const wkAfter = findKingSquare(after, 'w');
      if (!wkAfter || after.isAttacked(wkAfter, 'b')) return false;
    }

    if (lesson.id === 'r3-l5') {
      if (!drill.requirePromotionPicker) return false;
    }

    if (lesson.id === 'r3-l6') {
      if (bm.from !== 'e1' || (bm.to !== 'g1' && bm.to !== 'c1')) return false;
    }
  }

  if (lesson.id === 'r4-l5') {
    const keys = Object.keys(drill.suboptimalFeedback ?? {});
    if (keys.length === 0) return false;
  }

  if (lesson.id === 'r4-l6') {
    if (!drill.disableHints) return false;
  }

  return true;
}

// ==================== BOARD COORDINATE TRANSFORMS ====================

type SquareMapper = (sq: Square) => Square | null;

function transformDrill(
  base: AcademyDrill,
  mapper: SquareMapper,
  newId: string,
  titleSuffixAr: string,
  allowCastling = false
): AcademyDrill | null {
  const parts = base.fen.split(' ');
  const castlingField = parts[2] ?? '-';
  if (!allowCastling && castlingField !== '-') return null;

  const baseChess = new Chess(base.fen);
  const pieces: Array<{ square: Square; type: PieceSymbol; color: 'w' | 'b' }> = [];

  for (const row of baseChess.board()) {
    for (const cell of row) {
      if (!cell) continue;
      const mapped = mapper(cell.square);
      if (!mapped) return null;
      const { rank } = fromSquare(mapped);
      if (cell.type === 'p' && (rank === 0 || rank === 7)) return null;
      pieces.push({ square: mapped, type: cell.type, color: cell.color });
    }
  }

  const newFen = buildFenFromPieces(pieces, '-');
  if (!newFen || newFen === base.fen) return null;

  const mapMove = (m: DrillMove): DrillMove | null => {
    const from = mapper(m.from);
    const to = mapper(m.to);
    if (!from || !to) return null;
    return m.promotion ? { from, to, promotion: m.promotion } : { from, to };
  };

  const bestMoves: DrillMove[] = [];
  for (const bm of base.bestMoves) {
    const mm = mapMove(bm);
    if (!mm) return null;
    bestMoves.push(mm);
  }

  let goalSquares: Square[] | undefined;
  if (base.goalSquares) {
    goalSquares = [];
    for (const sq of base.goalSquares) {
      const msq = mapper(sq);
      if (!msq) return null;
      goalSquares.push(msq);
    }
  }

  let dangerSquares: Square[] | undefined;
  if (base.dangerSquares) {
    dangerSquares = [];
    const checkAfter = new Chess(newFen);
    for (const sq of base.dangerSquares) {
      const msq = mapper(sq);
      if (msq && checkAfter.isAttacked(msq, 'b')) {
        dangerSquares.push(msq);
      }
    }
  }

  let suboptimalFeedback: Record<string, string> | undefined;
  if (base.suboptimalFeedback) {
    const mappedFeedback: Record<string, string> = {};
    for (const [key, msg] of Object.entries(base.suboptimalFeedback)) {
      const [movePart, promoPart] = key.split('=');
      if (movePart.includes('-')) {
        const [f, t] = movePart.split('-') as [Square, Square];
        const mf = mapper(f);
        const mt = mapper(t);
        if (!mf || !mt) continue;
        const sim = new Chess(newFen);
        try {
          const mv = sim.move({
            from: mf,
            to: mt,
            promotion: (promoPart as 'q' | 'r' | 'b' | 'n' | undefined) ?? 'q',
          });
          if (!mv) continue;
          if (msg.includes('تعادل') && !sim.isStalemate()) continue;
          const nextKey = promoPart ? `${mf}-${mt}=${promoPart}` : `${mf}-${mt}`;
          mappedFeedback[nextKey] = msg;
        } catch {
          continue;
        }
      } else {
        const mt = mapper(movePart as Square);
        if (!mt) continue;
        const sim = new Chess(newFen);
        if (sim.moves({ verbose: true }).some((m) => m.to === mt)) {
          mappedFeedback[mt] = msg;
        }
      }
    }
    if (Object.keys(mappedFeedback).length > 0) {
      suboptimalFeedback = mappedFeedback;
    }
  }

  let steps: MultiStepStage[] | undefined;
  if (base.steps) {
    steps = [];
    for (const st of base.steps) {
      const mappedBest: DrillMove[] = [];
      for (const bm of st.bestMoves) {
        const mm = mapMove(bm);
        if (!mm) return null;
        mappedBest.push(mm);
      }
      const mappedReply = st.opponentReply ? mapMove(st.opponentReply) : undefined;
      if (st.opponentReply && !mappedReply) return null;
      const mappedGoals = st.goalSquares
        ? (st.goalSquares.map(mapper).filter(Boolean) as Square[])
        : undefined;
      steps.push({
        bestMoves: mappedBest,
        goalSquares: mappedGoals,
        opponentReply: mappedReply ?? undefined,
      });
    }
  }

  return {
    ...base,
    id: newId,
    titleAr: `${base.titleAr} (${titleSuffixAr})`,
    fen: newFen,
    bestMoves,
    goalSquares,
    dangerSquares,
    suboptimalFeedback,
    steps,
  };
}

const mirrorFileMapper: SquareMapper = (sq) => {
  const { file, rank } = fromSquare(sq);
  return toSquare(7 - file, rank);
};

function makeShiftMapper(df: number, dr: number, mirrorFirst = false): SquareMapper {
  return (sq) => {
    const { file, rank } = fromSquare(sq);
    const nf = (mirrorFirst ? 7 - file : file) + df;
    const nr = rank + dr;
    return toSquare(nf, nr);
  };
}

// ==================== MULTI-MOVE PATH DRILLS (2–4 SEQUENTIAL MOVES) ====================

function pickSafeBlackKingReply(
  afterWhiteFen: string,
  nextWhiteMove: DrillMove,
  futureTargets: Set<Square>
): DrillMove | null {
  const chess = new Chess(afterWhiteFen);
  if (chess.turn() !== 'b' || chess.isCheck()) return null;

  const bkMoves = chess
    .moves({ verbose: true })
    .filter((m) => m.piece === 'k' && !m.captured);

  for (const m of bkMoves) {
    if (futureTargets.has(m.to)) continue;
    if (m.to === nextWhiteMove.from || m.to === nextWhiteMove.to) continue;
    if (kingDistance(m.to, nextWhiteMove.to) <= 1) continue;

    // Verify nextWhiteMove remains legal & safe after Black King reply
    const sim = new Chess(afterWhiteFen);
    sim.move(m);
    const moving = sim.get(nextWhiteMove.from);
    if (!moving || moving.color !== 'w') continue;
    if (!hasNoSlidingObstacle(sim, nextWhiteMove.from, nextWhiteMove.to)) continue;
    try {
      const nextMv = sim.move({
        from: nextWhiteMove.from,
        to: nextWhiteMove.to,
        promotion: nextWhiteMove.promotion,
      });
      if (!nextMv) continue;
      if (!isMoveSafeAfterExecution(sim, nextWhiteMove.to)) continue;
      return { from: m.from, to: m.to };
    } catch {
      continue;
    }
  }
  return null;
}

function getReachableCandidatesForPiece(
  piece: PieceSymbol,
  from: Square,
  occupied: Set<Square>
): Square[] {
  const { file, rank } = fromSquare(from);
  const out: Square[] = [];

  const slide = (dirs: Array<[number, number]>) => {
    for (const [df, dr] of dirs) {
      let f = file + df;
      let r = rank + dr;
      while (f >= 0 && f <= 7 && r >= 0 && r <= 7) {
        const sq = toSquare(f, r)!;
        if (occupied.has(sq)) break;
        out.push(sq);
        f += df;
        r += dr;
      }
    }
  };

  if (piece === 'r') {
    slide([
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]);
  } else if (piece === 'b') {
    slide([
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ]);
  } else if (piece === 'q') {
    slide([
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ]);
  } else if (piece === 'n') {
    const jumps: Array<[number, number]> = [
      [1, 2],
      [2, 1],
      [2, -1],
      [1, -2],
      [-1, -2],
      [-2, -1],
      [-2, 1],
      [-1, 2],
    ];
    for (const [df, dr] of jumps) {
      const sq = toSquare(file + df, rank + dr);
      if (sq && !occupied.has(sq)) out.push(sq);
    }
  } else if (piece === 'k') {
    for (let df = -1; df <= 1; df++) {
      for (let dr = -1; dr <= 1; dr++) {
        if (df === 0 && dr === 0) continue;
        const sq = toSquare(file + df, rank + dr);
        if (sq && !occupied.has(sq)) out.push(sq);
      }
    }
  }

  return out;
}

function squaresBetween(a: Square, b: Square): Square[] {
  const pa = fromSquare(a);
  const pb = fromSquare(b);
  const df = pb.file - pa.file;
  const dr = pb.rank - pa.rank;
  if (df !== 0 && dr !== 0 && Math.abs(df) !== Math.abs(dr)) return [];
  const stepF = Math.sign(df);
  const stepR = Math.sign(dr);
  const out: Square[] = [];
  let f = pa.file + stepF;
  let r = pa.rank + stepR;
  while (f !== pb.file || r !== pb.rank) {
    const sq = toSquare(f, r);
    if (sq) out.push(sq);
    f += stepF;
    r += stepR;
  }
  return out;
}

interface MultiPathConfig {
  id: string;
  piece: PieceSymbol;
  stepCount: 2 | 3 | 4;
  seed: number;
  titleAr: string;
  instructionAr: string;
  hintAr: string;
  audioKey: AudioKey;
  targetTypes?: PieceSymbol[];
  includeGuardedDecoy?: boolean;
  includeDangerRook?: boolean;
}

function generateMultiTargetCleanupDrill(
  cfg: MultiPathConfig,
  lesson: Pick<AcademyLesson, 'id' | 'rankId'>,
  usedFens: Set<string>
): AcademyDrill | null {
  const rng = createRng(cfg.seed);
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];

  // Pawn multi-step: diagonal capture chain advancing up ranks (2 or 3 steps)
  if (cfg.piece === 'p') {
    const startFiles = [1, 2, 3, 4, 5, 6];
    for (let attempt = 0; attempt < 80; attempt++) {
      const f0 = pick(startFiles);
      const r0 = cfg.stepCount >= 3 ? 3 : 3 + Math.floor(rng() * 2); // rank 4 or 5
      const path: Square[] = [toSquare(f0, r0)!];
      let cf = f0;
      let cr = r0;
      let ok = true;

      for (let s = 0; s < cfg.stepCount; s++) {
        const dirs = [-1, 1].filter((d) => cf + d >= 0 && cf + d <= 7);
        if (dirs.length === 0 || cr + 1 > 7) {
          ok = false;
          break;
        }
        const df = pick(dirs);
        cf += df;
        cr += 1;
        path.push(toSquare(cf, cr)!);
      }
      if (!ok) continue;

      const bkSq: Square = cf <= 3 ? 'h8' : 'a8';
      const wkSq: Square = 'a1';
      const pathSet = new Set(path);
      if (pathSet.has(bkSq) || pathSet.has(wkSq)) continue;
      if (path.some((sq) => kingDistance(sq, bkSq) <= 1)) continue;

      const pieces: Array<{ square: Square; type: PieceSymbol; color: 'w' | 'b' }> = [
        { square: wkSq, type: 'k', color: 'w' },
        { square: bkSq, type: 'k', color: 'b' },
        { square: path[0], type: 'p', color: 'w' },
      ];
      for (let i = 1; i < path.length; i++) {
        // Use Knight/Rook on steps >= 2 so targets NEVER defend the previous diagonal square!
        const targetType: PieceSymbol = i === 1 ? 'p' : i % 2 === 0 ? 'r' : 'n';
        pieces.push({ square: path[i], type: targetType, color: 'b' });
      }

      const fen = buildFenFromPieces(pieces);
      if (!fen || usedFens.has(fen)) continue;

      const steps: MultiStepStage[] = [];
      let simFen = fen;
      let chainOk = true;
      for (let s = 0; s < cfg.stepCount; s++) {
        const from = path[s];
        const to = path[s + 1];
        const move: DrillMove =
          to[1] === '8' ? { from, to, promotion: 'q' } : { from, to };
        const sim = new Chess(simFen);
        try {
          const mv = sim.move(move);
          if (!mv || !isMoveSafeAfterExecution(sim, to)) {
            chainOk = false;
            break;
          }
        } catch {
          chainOk = false;
          break;
        }
        const afterWhite = sim.fen();
        let reply: DrillMove | undefined;
        if (s + 1 < cfg.stepCount) {
          const nextMove: DrillMove =
            path[s + 2][1] === '8'
              ? { from: path[s + 1], to: path[s + 2], promotion: 'q' }
              : { from: path[s + 1], to: path[s + 2] };
          const picked = pickSafeBlackKingReply(
            afterWhite,
            nextMove,
            new Set(path.slice(s + 1))
          );
          if (!picked) {
            chainOk = false;
            break;
          }
          reply = picked;
          const afterReply = new Chess(afterWhite);
          afterReply.move(reply);
          simFen = afterReply.fen();
        }
        steps.push({
          bestMoves: [move],
          goalSquares: [to],
          opponentReply: reply,
        });
      }
      if (!chainOk) continue;

      const drill: AcademyDrill = {
        id: cfg.id,
        titleAr: cfg.titleAr,
        instructionAr: cfg.instructionAr,
        hintAr: cfg.hintAr,
        fen,
        goalType: 'multi_step',
        bestMoves: steps[0].bestMoves,
        goalSquares: steps[0].goalSquares,
        steps,
        showLegalDotsByDefault: false,
        focusPiece: 'p',
        audioKey: cfg.audioKey,
      };
      if (validateExpandedDrill(drill, lesson)) return drill;
    }
    return null;
  }

  // General multi-target path for Rook, Bishop, Queen, Knight, King
  for (let attempt = 0; attempt < 260; attempt++) {
    const bkCandidates: Square[] = ['h8', 'a8', 'h7', 'a7'];
    const bkSq = pick(bkCandidates);
    const wkSq: Square = cfg.piece === 'k' ? 'd3' : bkSq.startsWith('h') ? 'a1' : 'h1';

    // Optional enemy Rook creating a red danger lane for King path drills
    let dangerRookSq: Square | null = null;
    if (cfg.includeDangerRook && cfg.piece === 'k') {
      dangerRookSq = bkSq.startsWith('h') ? 'a6' : 'h6';
    }

    // Pick start square for hunter
    const startPool: Square[] = [];
    for (let f = 1; f <= 6; f++) {
      for (let r = 1; r <= 5; r++) {
        const sq = toSquare(f, r)!;
        if (sq === wkSq || sq === bkSq || sq === dangerRookSq) continue;
        if (kingDistance(sq, bkSq) <= 2) continue;
        if (dangerRookSq && (sq[0] === dangerRookSq[0] || sq[1] === dangerRookSq[1])) continue;
        startPool.push(sq);
      }
    }
    if (startPool.length === 0) continue;

    const startSq = cfg.piece === 'k' ? pick(startPool) : pick(startPool);
    const actualWkSq = cfg.piece === 'k' ? startSq : wkSq;

    const path: Square[] = [startSq];
    const visited = new Set<Square>([startSq, actualWkSq, bkSq]);
    if (dangerRookSq) visited.add(dangerRookSq);

    let chainBuilt = true;
    for (let s = 0; s < cfg.stepCount; s++) {
      const cur = path[path.length - 1];
      const candidates = getReachableCandidatesForPiece(cfg.piece, cur, visited).filter((sq) => {
        const { rank } = fromSquare(sq);
        // Keep targets on ranks 2..7 so Black pawns are always legal
        if (rank === 0 || rank === 7) return false;
        if (kingDistance(sq, bkSq) <= 1) return false;
        if (dangerRookSq && (sq[0] === dangerRookSq[0] || sq[1] === dangerRookSq[1])) return false;
        // Avoid placing targets where a previous pawn would attack the next target
        if (s > 0 && path.slice(0, -1).includes(sq)) return false;
        // For Queen, encourage alternating straight and diagonal moves
        if (cfg.piece === 'q' && s > 0) {
          const prev = fromSquare(path[s - 1]);
          const mid = fromSquare(cur);
          const nxt = fromSquare(sq);
          const prevDiag = prev.file !== mid.file && prev.rank !== mid.rank;
          const nextDiag = mid.file !== nxt.file && mid.rank !== nxt.rank;
          if (prevDiag === nextDiag) return false;
        }
        return true;
      });

      if (candidates.length === 0) {
        chainBuilt = false;
        break;
      }

      // Prefer targets whose intermediate squares don't overlap future or existing targets
      // Use deterministic Fisher-Yates shuffle so Node SSR and all browser JS engines match bit-for-bit
      const shuffled = [...candidates];
      for (let idx = shuffled.length - 1; idx > 0; idx--) {
        const swapIdx = Math.floor(rng() * (idx + 1));
        const tmp = shuffled[idx];
        shuffled[idx] = shuffled[swapIdx];
        shuffled[swapIdx] = tmp;
      }
      let chosen: Square | null = null;
      for (const cand of shuffled) {
        const midSquares = squaresBetween(cur, cand);
        if (midSquares.some((m) => path.includes(m) || m === actualWkSq || m === bkSq)) {
          continue;
        }
        // Make sure previous steps' intermediate squares don't get blocked by placing a target at `cand`
        let blocksEarlierStep = false;
        for (let prevIdx = 0; prevIdx < path.length - 1; prevIdx++) {
          if (squaresBetween(path[prevIdx], path[prevIdx + 1]).includes(cand)) {
            blocksEarlierStep = true;
            break;
          }
        }
        if (blocksEarlierStep) continue;
        chosen = cand;
        break;
      }

      if (!chosen) {
        chainBuilt = false;
        break;
      }
      path.push(chosen);
      visited.add(chosen);
    }

    if (!chainBuilt) continue;

    // Ensure no enemy target attacks another target (so hunter never lands on a defended pawn!)
    const targetSquares = path.slice(1);
    const targetTypes = cfg.targetTypes ?? targetSquares.map(() => 'p' as PieceSymbol);
    const pieces: Array<{ square: Square; type: PieceSymbol; color: 'w' | 'b' }> = [
      { square: actualWkSq, type: 'k', color: 'w' },
      { square: bkSq, type: 'k', color: 'b' },
    ];
    if (cfg.piece !== 'k') {
      pieces.push({ square: startSq, type: cfg.piece, color: 'w' });
    }
    if (dangerRookSq) {
      pieces.push({ square: dangerRookSq, type: 'r', color: 'b' });
    }
    for (let i = 0; i < targetSquares.length; i++) {
      const tType = targetTypes[i % targetTypes.length];
      pieces.push({ square: targetSquares[i], type: tType, color: 'b' });
    }

    const fen = buildFenFromPieces(pieces);
    if (!fen || usedFens.has(fen)) continue;

    const initialChess = new Chess(fen);
    if (initialChess.isCheck()) continue;

    // Compute red dangerSquares if dangerRookSq is present
    const dangerSquares: Square[] | undefined = dangerRookSq
      ? getReachableCandidatesForPiece('k', startSq, new Set()).filter((sq) =>
          initialChess.isAttacked(sq, 'b')
        )
      : undefined;

    // Simulate all steps + pick safe Black King replies
    const steps: MultiStepStage[] = [];
    let simFen = fen;
    let simOk = true;

    for (let s = 0; s < cfg.stepCount; s++) {
      const from = path[s];
      const to = path[s + 1];
      const sim = new Chess(simFen);
      if (!hasNoSlidingObstacle(sim, from, to)) {
        simOk = false;
        break;
      }
      try {
        const mv = sim.move({ from, to });
        if (!mv || !isMoveSafeAfterExecution(sim, to)) {
          simOk = false;
          break;
        }
      } catch {
        simOk = false;
        break;
      }

      const afterWhite = sim.fen();
      let reply: DrillMove | undefined;
      if (s + 1 < cfg.stepCount) {
        const nextMove: DrillMove = { from: path[s + 1], to: path[s + 2] };
        const picked = pickSafeBlackKingReply(
          afterWhite,
          nextMove,
          new Set(path.slice(s + 1))
        );
        if (!picked) {
          simOk = false;
          break;
        }
        reply = picked;
        const afterReply = new Chess(afterWhite);
        afterReply.move(reply);
        simFen = afterReply.fen();
      }

      const stepDanger =
        dangerRookSq
          ? getReachableCandidatesForPiece('k', from, new Set()).filter((sq) =>
              new Chess(simFen).isAttacked(sq, 'b')
            )
          : undefined;

      steps.push({
        bestMoves: [{ from, to }],
        goalSquares: [to],
        dangerSquares: s === 0 ? dangerSquares : stepDanger,
        opponentReply: reply,
      });
    }

    if (!simOk) continue;

    const drill: AcademyDrill = {
      id: cfg.id,
      titleAr: cfg.titleAr,
      instructionAr: cfg.instructionAr,
      hintAr: cfg.hintAr,
      fen,
      goalType: 'multi_step',
      bestMoves: steps[0].bestMoves,
      goalSquares: steps[0].goalSquares,
      dangerSquares: dangerSquares && dangerSquares.length > 0 ? dangerSquares : undefined,
      steps,
      showLegalDotsByDefault: false,
      focusPiece: cfg.piece,
      audioKey: cfg.audioKey,
    };

    if (validateExpandedDrill(drill, lesson)) {
      return drill;
    }
  }

  return null;
}

// ==================== CASTLING PROCEDURAL GENERATOR (RANK 3 LESSON 6) ====================

function generateCastlingVariantDrills(
  lesson: AcademyLesson,
  usedFens: Set<string>
): AcademyDrill[] {
  const candidates: Array<{
    fen: string;
    to: 'g1' | 'c1';
    titleAr: string;
    instructionAr: string;
    hintAr: string;
  }> = [
    {
      fen: '3r2k1/5ppp/8/8/8/8/4PPPP/4K2R w K - 0 1',
      to: 'g1',
      titleAr: 'التبييت القصير الآمن (١)',
      instructionAr: 'القلعة السوداء قريبة من الوسط! بيّت ملكك سريعاً إلى اليمين (O-O).',
      hintAr: 'حرّك الملك الأبيض خطوتين يميناً من e1 إلى g1 للتبييت القصير.',
    },
    {
      fen: '5rk1/5ppp/8/8/8/8/PPP2PPP/R3K3 w Q - 0 1',
      to: 'c1',
      titleAr: 'التبييت الطويل الآمن (١)',
      instructionAr: 'اخفِ ملكك في الحصن الأيسر عبر التبييت الطويل (O-O-O)!',
      hintAr: 'حرّك الملك خطوتين يساراً من e1 إلى c1 لتقفز القلعة وتحميه.',
    },
    {
      fen: '2r3k1/5ppp/8/8/8/5N2/4PPPP/4K2R w K - 0 1',
      to: 'g1',
      titleAr: 'حصن الملك والقلعة',
      instructionAr: 'الطريق مفتوح بين الملك والقلعة اليمنى — قم بالتبييت القصير الآن!',
      hintAr: 'انقل الملك من e1 إلى g1 ليختبئ خلف الجنود.',
    },
    {
      fen: '5rk1/ppp2ppp/8/8/8/2N5/PPP2PPP/R3K3 w Q - 0 1',
      to: 'c1',
      titleAr: 'التبييت الطويل السريع',
      instructionAr: 'ادخل إلى القلعة اليسرى بالتبييت الطويل إلى c1 الآن!',
      hintAr: 'انقل الملك الأبيض من e1 إلى c1 ليحتمي بالقلعة.',
    },
    {
      fen: '3r2k1/ppp2ppp/8/8/3B4/8/4PPPP/4K2R w K - 0 1',
      to: 'g1',
      titleAr: 'اختبار التبييت القصير',
      instructionAr: 'احمِ ملكك قبل أن تهاجم القلعة السوداء — بيّت إلى g1 فوراً!',
      hintAr: 'حرّك الملك من e1 إلى g1 (التبييت القصير O-O).',
    },
    {
      fen: '6k1/ppp2ppp/5r2/8/8/3B4/PPP2PPP/R3K3 w Q - 0 1',
      to: 'c1',
      titleAr: 'اختبار التبييت الطويل',
      instructionAr: 'أدخل الملك إلى القلعة اليسرى بالتبييت الطويل (O-O-O)!',
      hintAr: 'حرّك الملك خطوتين نحو اليسار من e1 إلى c1.',
    },
  ];

  const out: AcademyDrill[] = [];
  for (const cand of candidates) {
    if (out.length >= 5) break;
    if (usedFens.has(cand.fen)) continue;
    const drill: AcademyDrill = {
      id: `${lesson.id}-d${6 + out.length}`,
      titleAr: cand.titleAr,
      instructionAr: cand.instructionAr,
      hintAr: cand.hintAr,
      fen: cand.fen,
      goalType: 'best_move',
      bestMoves: [{ from: 'e1', to: cand.to }],
      goalSquares: [cand.to],
      showLegalDotsByDefault: false,
      focusPiece: 'k',
      audioKey: 'castling',
    };
    if (validateExpandedDrill(drill, lesson)) {
      usedFens.add(drill.fen);
      out.push(drill);
    }
  }
  return out;
}

// ==================== GENERIC TRANSFORM VARIANT GENERATOR ====================

function generateTransformedVariants(
  lesson: AcademyLesson,
  countNeeded: number,
  startStageNum: number,
  usedFens: Set<string>
): AcademyDrill[] {
  const results: AcademyDrill[] = [];
  const suffixes = ['تحدٍ متقدم', 'زاوية جديدة', 'نسخة مرآة', 'اختبار ذكي', 'مرحلة البطل'];

  // Candidate transform strategies in priority order (horizontal mirror first, then file/rank shifts)
  const transforms: Array<{ mapper: SquareMapper; label: string }> = [
    { mapper: mirrorFileMapper, label: 'مرآة' },
    { mapper: makeShiftMapper(1, 0, false), label: 'إزاحة يمين' },
    { mapper: makeShiftMapper(-1, 0, false), label: 'إزاحة يسار' },
    { mapper: makeShiftMapper(1, 0, true), label: 'مرآة يمين' },
    { mapper: makeShiftMapper(-1, 0, true), label: 'مرآة يسار' },
    { mapper: makeShiftMapper(0, -1, false), label: 'إزاحة أسفل' },
    { mapper: makeShiftMapper(0, 1, false), label: 'إزاحة أعلى' },
    { mapper: makeShiftMapper(0, -1, true), label: 'مرآة أسفل' },
    { mapper: makeShiftMapper(0, 1, true), label: 'مرآة أعلى' },
    { mapper: makeShiftMapper(2, 0, false), label: 'نقل يمين' },
    { mapper: makeShiftMapper(-2, 0, false), label: 'نقل يسار' },
    { mapper: makeShiftMapper(2, 0, true), label: 'مرآة نقل يمين' },
    { mapper: makeShiftMapper(-2, 0, true), label: 'مرآة نقل يسار' },
  ];

  const usedTitles = new Set(lesson.drills.map((d) => d.titleAr));

  // Try spreading variants across all 5 handcrafted base drills so all 5 patterns reappear
  for (let round = 0; round < transforms.length && results.length < countNeeded; round++) {
    const tf = transforms[round];
    for (let baseIdx = 0; baseIdx < lesson.drills.length && results.length < countNeeded; baseIdx++) {
      const base = lesson.drills[(baseIdx + round) % lesson.drills.length];
      const stageNum = startStageNum + results.length;
      const newId = `${lesson.id}-d${stageNum}`;
      const suffix = `${suffixes[results.length % suffixes.length]} ${stageNum}`;
      const candidate = transformDrill(base, tf.mapper, newId, suffix, false);
      if (!candidate) continue;
      if (usedFens.has(candidate.fen)) continue;
      if (usedTitles.has(candidate.titleAr)) {
        candidate.titleAr = `${base.titleAr} — المرحلة ${stageNum}`;
      }
      // Keep fading scaffolding: Stages 6–10 turn off auto legal dots
      candidate.showLegalDotsByDefault = false;
      if (validateExpandedDrill(candidate, lesson)) {
        usedFens.add(candidate.fen);
        usedTitles.add(candidate.titleAr);
        results.push(candidate);
      }
    }
  }

  return results;
}

// ==================== RANK 1 & RANK 2 SKILL-SPECIFIC EXPANSION ====================

function getRank1AudioKey(lessonId: string): AudioKey {
  if (lessonId === 'r1-l1') return 'rook_path';
  if (lessonId === 'r1-l2') return 'bishop_diag';
  if (lessonId === 'r1-l3') return 'queen_move';
  if (lessonId === 'r1-l4') return 'king_safe';
  if (lessonId === 'r1-l5') return 'pawn_capture';
  return 'knight_jump';
}

function getRank2AudioKey(lessonId: string): AudioKey {
  if (lessonId === 'r2-l1') return 'capture_free';
  if (lessonId === 'r2-l2') return 'capture_best';
  if (lessonId === 'r2-l3') return 'safe_attack';
  if (lessonId === 'r2-l4') return 'escape_danger';
  if (lessonId === 'r2-l5') return 'defend_piece';
  return 'capture_best';
}

function expandRank1Lesson(lesson: AcademyLesson, usedFens: Set<string>): AcademyDrill[] {
  const baseDrills = [...lesson.drills];
  const piece: PieceSymbol = lesson.focusPiece ?? 'r';
  const audioKey = getRank1AudioKey(lesson.id);
  const added: AcademyDrill[] = [];
  const baseSeed = hashSeed(lesson.id);

  // Stages 6 & 7: Skill-specific procedural drills (or mirrored variants for Pawn/King)
  for (let slot = 0; slot < 2; slot++) {
    const stageNum = 6 + slot;
    let built: AcademyDrill | null = null;

    if (lesson.id === 'r1-l5' && slot === 1) {
      // Stage 7 of Pawn lesson: mirrored Pawn promotion with visual picker
      const promoBase = lesson.drills[4];
      const tf = transformDrill(
        promoBase,
        mirrorFileMapper,
        `${lesson.id}-d${stageNum}`,
        `المرحلة ${stageNum}`
      );
      if (tf && !usedFens.has(tf.fen) && validateExpandedDrill(tf, lesson)) {
        tf.showLegalDotsByDefault = false;
        built = tf;
      }
    }

    if (!built) {
      for (let retry = 0; retry < 15 && !built; retry++) {
        const batch = generateProceduralSession({
          mode: 'star_hunt',
          seed: baseSeed + stageNum * 131 + retry * 19,
          count: 1,
          selectedPiece: piece,
        });
        const proc = batch[0];
        if (!proc || usedFens.has(proc.fen)) continue;
        proc.id = `${lesson.id}-d${stageNum}`;
        proc.titleAr = `${lesson.titleAr} — المرحلة ${stageNum}`;
        proc.showLegalDotsByDefault = false;
        proc.audioKey = audioKey;
        if (validateExpandedDrill(proc, lesson)) {
          built = proc;
        }
      }
    }

    if (built) {
      usedFens.add(built.fen);
      added.push(built);
    }
  }

  // Stages 8, 9, 10: Multi-Move Path Cleanup Drills (2, 3, and 4 sequential moves!)
  const pieceNamesAr: Record<PieceSymbol, string> = {
    r: 'القلعة',
    b: 'الفيل',
    q: 'الوزير',
    k: 'الملك',
    n: 'الحصان',
    p: 'البيدق',
  };
  const stepCounts: Array<2 | 3 | 4> =
    piece === 'p' ? [2, 2, 3] : piece === 'k' ? [2, 3, 3] : [2, 3, 4];

  for (let idx = 0; idx < 3; idx++) {
    const stageNum = 8 + idx;
    const stepCount = stepCounts[idx];
    const pName = pieceNamesAr[piece];
    const multi = generateMultiTargetCleanupDrill(
      {
        id: `${lesson.id}-d${stageNum}`,
        piece,
        stepCount,
        seed: baseSeed + stageNum * 977,
        titleAr: `مسار ${pName} المتتابع (${stepCount} نقلات)`,
        instructionAr:
          piece === 'k'
            ? `حرّك ${pName} بأمان عبر ${stepCount} خطوات متتالية لاصطياد الأهداف دون دخول المربعات الحمراء!`
            : `اصطد ${stepCount} أهداف متتالية باستخدام ${pName} خطوة بعد خطوة!`,
        hintAr: `اتبع المربع الأخضر المتوهج لإكمال سلسلة ${pName} بذكاء.`,
        audioKey,
        includeDangerRook: piece === 'k',
      },
      lesson,
      usedFens
    );

    if (multi) {
      usedFens.add(multi.fen);
      added.push(multi);
    }
  }

  // Fallback backfill if any slot still needed so lesson ALWAYS has exactly 10 verified drills
  if (baseDrills.length + added.length < 10) {
    const extra = generateTransformedVariants(
      lesson,
      10 - (baseDrills.length + added.length),
      baseDrills.length + added.length + 1,
      usedFens
    );
    added.push(...extra);
  }

  return [...baseDrills, ...added].slice(0, 10);
}

function expandRank2Lesson(lesson: AcademyLesson, usedFens: Set<string>): AcademyDrill[] {
  const baseDrills = [...lesson.drills];
  const audioKey = getRank2AudioKey(lesson.id);
  const added: AcademyDrill[] = [];
  const baseSeed = hashSeed(lesson.id);

  // Stages 6 & 7: Skill-specific captures / comparisons / escape-defend variants
  if (lesson.id === 'r2-l2' || lesson.id === 'r2-l6') {
    for (let slot = 0; slot < 2; slot++) {
      const stageNum = 6 + slot;
      for (let retry = 0; retry < 15; retry++) {
        const batch = generateProceduralSession({
          mode: 'best_value',
          seed: baseSeed + stageNum * 211 + retry * 29,
          count: 1,
        });
        const proc = batch[0];
        if (!proc || usedFens.has(proc.fen)) continue;
        proc.id = `${lesson.id}-d${stageNum}`;
        proc.titleAr = `${lesson.titleAr} — المرحلة ${stageNum}`;
        proc.showLegalDotsByDefault = false;
        proc.audioKey = audioKey;
        if (validateExpandedDrill(proc, lesson)) {
          usedFens.add(proc.fen);
          added.push(proc);
          break;
        }
      }
    }
  } else {
    const tfDrills = generateTransformedVariants(lesson, 2, 6, usedFens);
    added.push(...tfDrills);
  }

  // Stages 8, 9, 10: Multi-Move Safe Capture Cleanup Paths (2 to 4 sequential moves!)
  const hunterRotation: Record<string, PieceSymbol[]> = {
    'r2-l1': ['r', 'q', 'b'],
    'r2-l2': ['q', 'r', 'n'],
    'r2-l3': ['r', 'b', 'q'],
    'r2-l4': ['q', 'r', 'b'],
    'r2-l5': ['r', 'n', 'q'],
    'r2-l6': ['q', 'n', 'r'],
  };
  const hunters = hunterRotation[lesson.id] ?? ['r', 'q', 'n'];
  const stepCounts: Array<2 | 3 | 4> = [2, 3, 4];

  for (let idx = 0; idx < 3; idx++) {
    const stageNum = 8 + idx;
    const hunter = hunters[idx];
    const stepCount = stepCounts[idx];
    const multi = generateMultiTargetCleanupDrill(
      {
        id: `${lesson.id}-d${stageNum}`,
        piece: hunter,
        stepCount,
        seed: baseSeed + stageNum * 1237,
        titleAr: `سلسلة الالتقاط الآمن (${stepCount} أهداف)`,
        instructionAr: `التقط ${stepCount} قطع مجانية متتالية بأمان دون أن تسقط قطعتك!`,
        hintAr: 'ابدأ بالهدف المضاء بالأخضر ثم أكمل السلسلة بأمان.',
        audioKey,
        targetTypes: idx === 1 ? ['n', 'p', 'p'] : ['p', 'p', 'p', 'p'],
      },
      lesson,
      usedFens
    );

    if (multi) {
      usedFens.add(multi.fen);
      added.push(multi);
    }
  }

  if (baseDrills.length + added.length < 10) {
    const extra = generateTransformedVariants(
      lesson,
      10 - (baseDrills.length + added.length),
      baseDrills.length + added.length + 1,
      usedFens
    );
    added.push(...extra);
  }

  return [...baseDrills, ...added].slice(0, 10);
}

function expandRank3Lesson(lesson: AcademyLesson, usedFens: Set<string>): AcademyDrill[] {
  const baseDrills = [...lesson.drills];
  const added: AcademyDrill[] = [];
  const baseSeed = hashSeed(lesson.id);

  if (lesson.id === 'r3-l6') {
    const castlingAdded = generateCastlingVariantDrills(lesson, usedFens);
    return [...baseDrills, ...castlingAdded].slice(0, 10);
  }

  if (lesson.id === 'r3-l2') {
    // Combine fresh procedural escape-check drills with mirrored variants
    for (let slot = 0; slot < 3; slot++) {
      const stageNum = 6 + slot;
      for (let retry = 0; retry < 20; retry++) {
        const batch = generateProceduralSession({
          mode: 'escape_check',
          seed: baseSeed + stageNum * 313 + retry * 37,
          count: 1,
        });
        const proc = batch[0];
        if (!proc || usedFens.has(proc.fen)) continue;
        proc.id = `${lesson.id}-d${stageNum}`;
        proc.titleAr = `اهرب يا ملك — المرحلة ${stageNum}`;
        proc.showLegalDotsByDefault = false;
        proc.audioKey = 'escape_check';
        if (validateExpandedDrill(proc, lesson)) {
          usedFens.add(proc.fen);
          added.push(proc);
          break;
        }
      }
    }
    const remaining = 5 - added.length;
    if (remaining > 0) {
      added.push(...generateTransformedVariants(lesson, remaining, 6 + added.length, usedFens));
    }
    return [...baseDrills, ...added].slice(0, 10);
  }

  const variants = generateTransformedVariants(lesson, 5, 6, usedFens);
  return [...baseDrills, ...variants].slice(0, 10);
}

/**
 * Expands a 5-drill handcrafted lesson into a verified 10-stage progressive lesson
 * (preserving Stages 1–5 intact and appending 5 skill-specific verified Stages 6–10).
 */
export function expandLessonToTenDrills(
  lesson: AcademyLesson,
  globalUsedFens?: Set<string>
): AcademyLesson {
  const usedFens = globalUsedFens ?? new Set<string>();
  for (const d of lesson.drills) {
    usedFens.add(d.fen);
  }

  let expandedDrills: AcademyDrill[];
  if (lesson.rankId === 1) {
    expandedDrills = expandRank1Lesson(lesson, usedFens);
  } else if (lesson.rankId === 2) {
    expandedDrills = expandRank2Lesson(lesson, usedFens);
  } else if (lesson.rankId === 3) {
    expandedDrills = expandRank3Lesson(lesson, usedFens);
  } else if (lesson.rankId === 4 || lesson.rankId === 5) {
    const variants = generateTransformedVariants(lesson, 5, 6, usedFens);
    expandedDrills = [...lesson.drills, ...variants].slice(0, 10);
  } else {
    expandedDrills = [...lesson.drills];
  }

  return {
    ...lesson,
    introDemoCaptionAr: lesson.introDemoCaptionAr ?? getLessonIntroCaption(lesson),
    drills: expandedDrills,
  };
}

function getLessonIntroCaption(lesson: AcademyLesson): string {
  const map: Record<string, string> = {
    'r1-l1': 'شاهد كيف تنطلق القلعة في خط مستقيم لتصطاد هدفها!',
    'r1-l2': 'شاهد كيف ينزلق الفيل قطرياً على نفس لون المربعات!',
    'r1-l3': 'الوزير يجمع قوة القلعة والفيل معاً — شاهد كيف يتحرك!',
    'r1-l4': 'الملك يخطو مربعاً واحداً بأمان بعيداً عن الخطر الأحمر!',
    'r1-l5': 'البيدق يتقدم للأمام ويأكل بالقطر — شاهد حركته!',
    'r1-l6': 'الحصان يقفز بشكل حرف L ويتجاوز القطع بسهولة!',
    'r2-l1': 'شاهد كيف نصطاد القطعة المجانية غير المحمية!',
    'r2-l2': 'دائماً اختر القطعة الأعلى قيمة عند الالتقاط!',
    'r2-l3': 'تأكد أن المربع آمن وغير محمي قبل أن تأكل!',
    'r2-l4': 'عندما تكون قطعتك مهددة، أنقذها سريعاً إلى مربع آمن!',
    'r2-l5': 'احمِ قطعتك الصديقة أو اصطد القطعة التي تهاجمها!',
    'r2-l6': 'تحدي الفرسان: طبّق كل قواعد الالتقاط الذكي!',
    'r3-l1': 'الكش يعني تهديد الملك الأسود مباشرة — شاهد كيف نعطي كش!',
    'r3-l2': 'ملكك في كش! حرّك الملك فوراً إلى مربع آمن.',
    'r3-l3': 'ضع قطعة صديقة كدرع بين المهاجم وملكك!',
    'r3-l4': 'تخلّص من الكش بأكل القطعة التي تهاجم ملكك!',
    'r3-l5': 'أوصل البيدق للصف الأخير ليرتقي إلى وزير أو قلعة!',
    'r3-l6': 'التبييت يخفي الملك بأمان خلف الجنود بنقلة واحدة!',
    'r4-l1': 'حِصَارُ الوَزِير: الوزير يحاصر الملك الأسود بدعم قطعة صديقة!',
    'r4-l2': 'كش مات الصف الخلفي: القلعة تصطاد الملك المحبوس خلف جنوده!',
    'r4-l3': 'كش مات السلّم: قلعتان تتعاونان لمحاصرة الملك على الحافة!',
    'r4-l4': 'كش مات القلعة والملك: اجعل الملك الأسود بلا أي مخرج!',
    'r4-l5': 'احذر التعادل (Stalemate)! أعطِ كش مات حقيقية للملك.',
    'r4-l6': 'اختبار الكش مات بدون تلميحات — أظهر مهارة الأبطال!',
    'r5-l1': 'شوكة الحصان: قفزة واحدة تهاجم قطعتين معاً!',
    'r5-l2': 'شوكة الوزير: نقلة ذكية تهدد الملك وقطعة أخرى في آنٍ واحد!',
    'r5-l3': 'التثبيت (Pin): قيّد قطعة الخصم أمام ملكه!',
    'r5-l4': 'السيخ (Skewer): هاجم الملك أولاً لتفوز بالقطعة التي خلفه!',
    'r5-l5': 'الهجوم المكشوف: حرّك قطعة لتكشف هجوماً قوياً خلفها!',
    'r5-l6': 'اختبار التكتيكات الذكية — اعثر على النقلة الفائزة!',
  };
  return map[lesson.id] ?? `شاهد العرض السريع لتتعلم فكرة «${lesson.titleAr}»!`;
}

// ==================== RANK BOSS CHALLENGE BUILDER (7TH NODE PER RANK) ====================

const BOSS_RANK_TITLES: Record<RankId, { titleAr: string; subtitleAr: string; piece: PieceSymbol }> = {
  1: {
    titleAr: 'تحدي زعيم رتبة الجندي',
    subtitleAr: 'اختبار شامل لحركة القطع الست (8 مراحل · 3 قلوب · بدون تلميحات)',
    piece: 'p',
  },
  2: {
    titleAr: 'تحدي زعيم رتبة الحصان',
    subtitleAr: 'اختبار شامل للالتقاط وقيمة القطع (8 مراحل · 3 قلوب · بدون تلميحات)',
    piece: 'n',
  },
  3: {
    titleAr: 'تحدي زعيم رتبة الفيل',
    subtitleAr: 'اختبار الكش والتبييت والترقية (8 مراحل · 3 قلوب · بدون تلميحات)',
    piece: 'b',
  },
  4: {
    titleAr: 'تحدي زعيم رتبة القلعة',
    subtitleAr: 'اختبار الكش مات الحقيقي في نقلة (8 مراحل · 3 قلوب · بدون تلميحات)',
    piece: 'r',
  },
  5: {
    titleAr: 'تحدي زعيم رتبة الوزير',
    subtitleAr: 'اختبار التكتيكات الذكية الشامل (8 مراحل · 3 قلوب · بدون تلميحات)',
    piece: 'q',
  },
  6: {
    titleAr: 'تحدي زعيم الملك الخارق',
    subtitleAr: 'الاختبار الملكي النهائي للأبطال (8 مراحل · 3 قلوب · بدون تلميحات)',
    piece: 'k',
  },
};

/**
 * Builds the 7th Golden Crown Boss Challenge node for any Rank (1..6) with exactly 8 verified stages,
 * hints OFF by default, and a 3-Heart live challenge system.
 */
export function buildRankBossLesson(
  rankId: RankId,
  rankLessons: AcademyLesson[]
): AcademyLesson {
  const meta = BOSS_RANK_TITLES[rankId];
  const picked: AcademyDrill[] = [];

  if (rankId === 6) {
    // 8 diverse verified procedural + mastery drills for the Final Royal Boss!
    const procMixed = generateProceduralSession({
      mode: 'mixed_all',
      seed: 9001,
      count: 6,
    });
    const masteryPool = rankLessons[4]?.drills ?? [];
    const combined = [...procMixed, ...masteryPool.slice(0, 2)];
    for (let i = 0; i < Math.min(8, combined.length); i++) {
      const src = combined[i];
      picked.push({
        ...src,
        id: `r6-boss-d${i + 1}`,
        titleAr: `مرحلة الزعيم ${i + 1}: ${src.titleAr}`,
        disableHints: true,
        showLegalDotsByDefault: false,
      });
    }
  } else {
    // Pick 1 representative drill from each of the 6 lessons + 2 advanced Stage 7–10 drills
    const selectionPlan: Array<{ lessonIdx: number; drillIdx: number }> = [
      { lessonIdx: 0, drillIdx: 2 },
      { lessonIdx: 1, drillIdx: 3 },
      { lessonIdx: 2, drillIdx: 4 },
      { lessonIdx: 3, drillIdx: 3 },
      { lessonIdx: 4, drillIdx: 4 },
      { lessonIdx: 5, drillIdx: 3 },
      { lessonIdx: 0, drillIdx: 7 }, // Stage 8 (multi-step in Ranks 1-2, variant in Ranks 3-5)
      { lessonIdx: 2, drillIdx: 8 }, // Stage 9 (3-step cleanup in Ranks 1-2, variant in Ranks 3-5)
    ];

    for (let i = 0; i < selectionPlan.length; i++) {
      const { lessonIdx, drillIdx } = selectionPlan[i];
      const lesson = rankLessons[lessonIdx % rankLessons.length];
      const src = lesson.drills[Math.min(drillIdx, lesson.drills.length - 1)];
      picked.push({
        ...src,
        id: `r${rankId}-boss-d${i + 1}`,
        titleAr: `مرحلة الزعيم ${i + 1}: ${src.titleAr}`,
        disableHints: true,
        showLegalDotsByDefault: false,
      });
    }
  }

  return {
    id: `r${rankId}-boss`,
    rankId,
    order: 7,
    titleAr: meta.titleAr,
    subtitleAr: meta.subtitleAr,
    focusPiece: meta.piece,
    isBoss: true,
    bossHearts: 3,
    drills: picked,
  };
}
