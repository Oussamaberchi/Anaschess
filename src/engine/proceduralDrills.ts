import { Chess, type PieceSymbol, type Square } from 'chess.js';
import type { AcademyDrill, ProceduralMode } from '../data/curriculum/types';
import { getPieceInstructionAudioKey } from '../data/audioManifest';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const PIECE_NAMES_AR: Record<PieceSymbol, string> = {
  r: 'القلعة',
  b: 'الفيل',
  q: 'الوزير',
  k: 'الملك',
  n: 'الحصان',
  p: 'البيدق',
};
const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 100,
};

/** Deterministic PRNG (Mulberry32) so sessions are reproducible & testable */
function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)];
}

function coordsToSquare(f: number, r: number): Square {
  return `${FILES[f]}${r + 1}` as Square;
}

function squareToCoords(sq: Square): { f: number; r: number } {
  return {
    f: sq.charCodeAt(0) - 'a'.charCodeAt(0),
    r: Number(sq[1]) - 1,
  };
}

export function squareColorParity(sq: Square): number {
  const { f, r } = squareToCoords(sq);
  return (f + r) % 2;
}

function chebyshevDist(a: Square, b: Square): number {
  const ca = squareToCoords(a);
  const cb = squareToCoords(b);
  return Math.max(Math.abs(ca.f - cb.f), Math.abs(ca.r - cb.r));
}

function buildFen(
  pieces: Array<{ sq: Square; color: 'w' | 'b'; type: PieceSymbol }>
): string | null {
  const grid: Array<Array<string | null>> = Array.from({ length: 8 }, () =>
    Array<string | null>(8).fill(null)
  );

  for (const p of pieces) {
    const { f, r } = squareToCoords(p.sq);
    if (f < 0 || f > 7 || r < 0 || r > 7) return null;
    if (grid[7 - r][f] !== null) return null;
    grid[7 - r][f] = p.color === 'w' ? p.type.toUpperCase() : p.type;
  }

  const rows = grid.map((row) => {
    let out = '';
    let empty = 0;
    for (const cell of row) {
      if (cell === null) {
        empty++;
      } else {
        if (empty > 0) {
          out += String(empty);
          empty = 0;
        }
        out += cell;
      }
    }
    if (empty > 0) out += String(empty);
    return out;
  });

  return `${rows.join('/')} w - - 0 1`;
}

/**
 * BFS reachability helper on an 8x8 board (respecting obstacles) to find
 * shortest legal path for a single piece from `start` to `target`.
 */
export function findShortestPiecePath(
  piece: PieceSymbol,
  start: Square,
  target: Square,
  blocked: Set<Square>,
  maxDepth = 3
): Square[] | null {
  if (piece === 'b' && squareColorParity(start) !== squareColorParity(target)) {
    return null;
  }
  if (start === target) return [start];

  const queue: Array<{ sq: Square; path: Square[] }> = [{ sq: start, path: [start] }];
  const visited = new Set<Square>([start]);

  const knightDeltas = [
    [1, 2],
    [2, 1],
    [2, -1],
    [1, -2],
    [-1, -2],
    [-2, -1],
    [-2, 1],
    [-1, 2],
  ];
  const rookDirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  const bishopDirs = [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ];

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current.path.length - 1 >= maxDepth) continue;

    const { f, r } = squareToCoords(current.sq);
    const nextSquares: Square[] = [];

    if (piece === 'n') {
      for (const [df, dr] of knightDeltas) {
        const nf = f + df;
        const nr = r + dr;
        if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) {
          const nsq = coordsToSquare(nf, nr);
          if (!blocked.has(nsq) || nsq === target) nextSquares.push(nsq);
        }
      }
    } else if (piece === 'k') {
      for (let df = -1; df <= 1; df++) {
        for (let dr = -1; dr <= 1; dr++) {
          if (df === 0 && dr === 0) continue;
          const nf = f + df;
          const nr = r + dr;
          if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) {
            const nsq = coordsToSquare(nf, nr);
            if (!blocked.has(nsq) || nsq === target) nextSquares.push(nsq);
          }
        }
      }
    } else if (piece === 'p') {
      if (r + 1 < 8) {
        const one = coordsToSquare(f, r + 1);
        if (!blocked.has(one)) {
          nextSquares.push(one);
          if (r === 1 && r + 2 < 8) {
            const two = coordsToSquare(f, r + 2);
            if (!blocked.has(two)) nextSquares.push(two);
          }
        }
      }
    } else {
      const dirs =
        piece === 'r' ? rookDirs : piece === 'b' ? bishopDirs : [...rookDirs, ...bishopDirs];
      for (const [df, dr] of dirs) {
        let nf = f + df;
        let nr = r + dr;
        while (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) {
          const nsq = coordsToSquare(nf, nr);
          if (blocked.has(nsq) && nsq !== target) break;
          nextSquares.push(nsq);
          if (nsq === target) break;
          nf += df;
          nr += dr;
        }
      }
    }

    for (const nsq of nextSquares) {
      if (visited.has(nsq)) continue;
      const nextPath = [...current.path, nsq];
      if (nsq === target) return nextPath;
      visited.add(nsq);
      queue.push({ sq: nsq, path: nextPath });
    }
  }

  return null;
}

/** Built-in validator verifying chess.js legality, both Kings, Bishop color parity, and solvability */
export function validateProceduralDrill(drill: AcademyDrill): boolean {
  try {
    const chess = new Chess(drill.fen);
    const pieces = chess.board().flat().filter(Boolean);
    if (!pieces.some((p) => p?.type === 'k' && p.color === 'w')) return false;
    if (!pieces.some((p) => p?.type === 'k' && p.color === 'b')) return false;

    if (drill.goalType === 'multi_step' && drill.steps && drill.steps.length > 0) {
      const sim = new Chess(drill.fen);
      for (const step of drill.steps) {
        if (step.bestMoves.length === 0) return false;
        const m = step.bestMoves[0];
        const piece = sim.get(m.from);
        if (!piece || piece.color !== 'w') return false;
        if (piece.type === 'b' && squareColorParity(m.from) !== squareColorParity(m.to)) {
          return false;
        }
        const played = sim.move(
          m.promotion
            ? { from: m.from, to: m.to, promotion: m.promotion }
            : { from: m.from, to: m.to }
        );
        if (!played) return false;
        if (step.opponentReply) {
          const rep = sim.move({ from: step.opponentReply.from, to: step.opponentReply.to });
          if (!rep) return false;
        }
      }
      return true;
    }

    if (drill.bestMoves.length === 0) return false;
    for (const m of drill.bestMoves) {
      const sim = new Chess(drill.fen);
      const piece = sim.get(m.from);
      if (!piece || piece.color !== 'w') return false;
      if (piece.type === 'b' && squareColorParity(m.from) !== squareColorParity(m.to)) {
        return false;
      }
      const played = sim.move(
        m.promotion
          ? { from: m.from, to: m.to, promotion: m.promotion }
          : { from: m.from, to: m.to }
      );
      if (!played) return false;
    }
    return true;
  } catch {
    return false;
  }
}

function findSafeKingPair(
  rng: () => number,
  occupied: Set<Square>
): { wk: Square; bk: Square } | null {
  const whiteCorners: Square[] = ['a1', 'b1', 'h1', 'g1', 'a2', 'h2'];
  const blackCorners: Square[] = ['h8', 'g8', 'a8', 'b8', 'h7', 'a7'];
  for (let i = 0; i < 30; i++) {
    const wk = pick(rng, whiteCorners);
    const bk = pick(rng, blackCorners);
    if (!occupied.has(wk) && !occupied.has(bk) && chebyshevDist(wk, bk) >= 2) {
      return { wk, bk };
    }
  }
  return null;
}

/** 1. صيد النجوم العشوائي (أي قطعة يختارها الطفل) */
function generateStarHuntDrill(
  rng: () => number,
  piece: PieceSymbol,
  index: number,
  seed: number,
  seenFens: Set<string>
): AcademyDrill | null {
  for (let attempt = 0; attempt < 90; attempt++) {
    const sf = Math.floor(rng() * 8);
    const sr = piece === 'p' ? 1 + Math.floor(rng() * 5) : Math.floor(rng() * 8);
    const startSq = coordsToSquare(sf, sr);

    const occupied = new Set<Square>([startSq]);
    let wk: Square;
    let bk: Square;

    if (piece === 'k') {
      wk = startSq;
      const bkCandidates: Square[] = ['h8', 'a8', 'h1', 'a1'].filter(
        (sq) => chebyshevDist(sq as Square, wk) >= 3
      ) as Square[];
      if (bkCandidates.length === 0) continue;
      bk = pick(rng, bkCandidates);
    } else {
      const kings = findSafeKingPair(rng, occupied);
      if (!kings) continue;
      wk = kings.wk;
      bk = kings.bk;
    }

    const piecesList: Array<{ sq: Square; color: 'w' | 'b'; type: PieceSymbol }> =
      piece === 'k'
        ? [
            { sq: wk, color: 'w', type: 'k' },
            { sq: bk, color: 'b', type: 'k' },
          ]
        : [
            { sq: wk, color: 'w', type: 'k' },
            { sq: bk, color: 'b', type: 'k' },
            { sq: startSq, color: 'w', type: piece },
          ];

    const fen = buildFen(piecesList);
    if (!fen || seenFens.has(fen)) continue;

    let chess: Chess;
    try {
      chess = new Chess(fen);
    } catch {
      continue;
    }
    if (chess.isCheck()) continue;

    const moves = chess.moves({ square: startSq, verbose: true }).filter((m) => {
      if (piece === 'b' && squareColorParity(m.from) !== squareColorParity(m.to)) return false;
      const sim = new Chess(fen);
      sim.move(m);
      return !sim.isCheck();
    });

    if (moves.length === 0) continue;
    const chosen = pick(rng, moves);

    // BFS sanity verification
    const blocked = new Set<Square>(piecesList.map((p) => p.sq));
    blocked.delete(startSq);
    const bfsPath = findShortestPiecePath(piece, startSq, chosen.to, blocked, 1);
    if (!bfsPath || bfsPath.length !== 2) continue;

    const drill: AcademyDrill = {
      id: `proc-star-${piece}-${seed}-${index}`,
      titleAr: `صيد النجمة بـ${PIECE_NAMES_AR[piece]}`,
      instructionAr: `حرّك ${PIECE_NAMES_AR[piece]} إلى النجمة المضيئة!`,
      hintAr: `صل بـ${PIECE_NAMES_AR[piece]} مباشرة إلى المربع ${chosen.to}.`,
      fen,
      goalType: 'reach_squares',
      goalSquares: [chosen.to],
      bestMoves: [
        {
          from: startSq,
          to: chosen.to,
          promotion:
            chosen.promotion === 'q' ||
            chosen.promotion === 'r' ||
            chosen.promotion === 'b' ||
            chosen.promotion === 'n'
              ? chosen.promotion
              : undefined,
        },
      ],
      defaultSuboptimalAr: `حرّك ${PIECE_NAMES_AR[piece]} نحو المربع المضيء مباشرة!`,
      showLegalDotsByDefault: false,
      focusPiece: piece,
      audioKey: getPieceInstructionAudioKey(piece),
    };

    if (validateProceduralDrill(drill)) {
      seenFens.add(fen);
      return drill;
    }
  }
  return null;
}

/** 2. أكل القطعة الأثمن (توليد وضعيات مقارنة قيمة عشوائية) */
function generateBestValueDrill(
  rng: () => number,
  index: number,
  seed: number,
  seenFens: Set<string>
): AcademyDrill | null {
  const hunters: PieceSymbol[] = ['q', 'r', 'b', 'n'];
  const pairs: Array<{ high: PieceSymbol; low: PieceSymbol }> = [
    { high: 'q', low: 'r' },
    { high: 'q', low: 'b' },
    { high: 'q', low: 'p' },
    { high: 'r', low: 'n' },
    { high: 'r', low: 'p' },
    { high: 'b', low: 'p' },
  ];

  for (let attempt = 0; attempt < 110; attempt++) {
    const hunter = pick(rng, hunters);
    const pair = pick(rng, pairs);
    const hf = 2 + Math.floor(rng() * 4); // c..f
    const hr = 2 + Math.floor(rng() * 4); // 3..6
    const hunterSq = coordsToSquare(hf, hr);

    // Find 2 distinct reachable squares from hunterSq
    const emptyBlocked = new Set<Square>();
    const reachable: Square[] = [];
    for (let f = 0; f < 8; f++) {
      for (let r = 1; r < 7; r++) {
        const sq = coordsToSquare(f, r);
        if (sq === hunterSq) continue;
        if (hunter === 'b' && squareColorParity(hunterSq) !== squareColorParity(sq)) continue;
        const path = findShortestPiecePath(hunter, hunterSq, sq, emptyBlocked, 1);
        if (path && path.length === 2) reachable.push(sq);
      }
    }
    if (reachable.length < 2) continue;

    const highSq = pick(rng, reachable);
    const remaining = reachable.filter((sq) => sq !== highSq && chebyshevDist(sq, highSq) >= 2);
    if (remaining.length === 0) continue;
    const lowSq = pick(rng, remaining);

    const occupied = new Set<Square>([hunterSq, highSq, lowSq]);
    const kings = findSafeKingPair(rng, occupied);
    if (!kings) continue;

    const fen = buildFen([
      { sq: kings.wk, color: 'w', type: 'k' },
      { sq: kings.bk, color: 'b', type: 'k' },
      { sq: hunterSq, color: 'w', type: hunter },
      { sq: highSq, color: 'b', type: pair.high },
      { sq: lowSq, color: 'b', type: pair.low },
    ]);
    if (!fen || seenFens.has(fen)) continue;

    let chess: Chess;
    try {
      chess = new Chess(fen);
    } catch {
      continue;
    }
    if (chess.isCheck()) continue;

    // Ensure hunter can legally capture BOTH targets and BOTH are undefended
    const legalMoves = chess.moves({ square: hunterSq, verbose: true });
    const canTakeHigh = legalMoves.some((m) => m.to === highSq);
    const canTakeLow = legalMoves.some((m) => m.to === lowSq);
    if (!canTakeHigh || !canTakeLow) continue;

    const simHigh = new Chess(fen);
    simHigh.move({ from: hunterSq, to: highSq });
    if (simHigh.attackers(highSq, 'b').length > 0) continue;

    const simLow = new Chess(fen);
    simLow.move({ from: hunterSq, to: lowSq });
    if (simLow.attackers(lowSq, 'b').length > 0) continue;

    const drill: AcademyDrill = {
      id: `proc-value-${seed}-${index}`,
      titleAr: 'اصطد القطعة الأثمن',
      instructionAr: `اصطد القطعة الأثمن بـ${PIECE_NAMES_AR[hunter]}!`,
      hintAr: `${PIECE_NAMES_AR[pair.high]} (${PIECE_VALUES[pair.high]}) أثمن من ${PIECE_NAMES_AR[pair.low]} (${PIECE_VALUES[pair.low]}).`,
      fen,
      goalType: 'best_move',
      bestMoves: [{ from: hunterSq, to: highSq }],
      suboptimalFeedback: {
        [`${hunterSq}-${lowSq}`]: `حركة صحيحة، لكن ${PIECE_NAMES_AR[pair.high]} أثمن من ${PIECE_NAMES_AR[pair.low]}!`,
      },
      defaultSuboptimalAr: `التقط ${PIECE_NAMES_AR[pair.high]} الأثمن بأمان!`,
      showLegalDotsByDefault: false,
      focusPiece: hunter,
      audioKey: 'capture_best',
    };

    if (validateProceduralDrill(drill)) {
      seenFens.add(fen);
      return drill;
    }
  }
  return null;
}

/** 3. الهروب من الكش العشوائي */
function generateEscapeCheckDrill(
  rng: () => number,
  index: number,
  seed: number,
  seenFens: Set<string>
): AcademyDrill | null {
  const checkers: PieceSymbol[] = ['r', 'b', 'q', 'n'];

  for (let attempt = 0; attempt < 120; attempt++) {
    const checker = pick(rng, checkers);
    const kf = 1 + Math.floor(rng() * 6);
    const kr = 1 + Math.floor(rng() * 4);
    const wk = coordsToSquare(kf, kr);

    // Pick a square for checker that attacks wk
    const emptyBlocked = new Set<Square>();
    const checkerCandidates: Square[] = [];
    for (let f = 0; f < 8; f++) {
      for (let r = 0; r < 8; r++) {
        const sq = coordsToSquare(f, r);
        if (sq === wk || chebyshevDist(sq, wk) < 2) continue;
        if (checker === 'b' && squareColorParity(sq) !== squareColorParity(wk)) continue;
        const path = findShortestPiecePath(checker, sq, wk, emptyBlocked, 1);
        if (path && path.length === 2) checkerCandidates.push(sq);
      }
    }
    if (checkerCandidates.length === 0) continue;
    const checkerSq = pick(rng, checkerCandidates);

    const bkCandidates: Square[] = ['h8', 'a8', 'g8', 'b8', 'h7', 'a7'].filter(
      (sq) => sq !== checkerSq && chebyshevDist(sq as Square, wk) >= 3
    ) as Square[];
    if (bkCandidates.length === 0) continue;
    const bk = pick(rng, bkCandidates);

    const fen = buildFen([
      { sq: wk, color: 'w', type: 'k' },
      { sq: bk, color: 'b', type: 'k' },
      { sq: checkerSq, color: 'b', type: checker },
    ]);
    if (!fen || seenFens.has(fen)) continue;

    let chess: Chess;
    try {
      chess = new Chess(fen);
    } catch {
      continue;
    }
    if (!chess.isCheck() || chess.isCheckmate()) continue;

    const legalEscapes = chess.moves({ square: wk, verbose: true });
    if (legalEscapes.length === 0) continue;

    const drill: AcademyDrill = {
      id: `proc-check-${seed}-${index}`,
      titleAr: 'اهرب من الكش السريع',
      instructionAr: 'ملكك في كش! اهرب به إلى مربع آمن.',
      hintAr: `ابتعد بالملك عن هجوم ${PIECE_NAMES_AR[checker]} الأسود.`,
      fen,
      goalType: 'best_move',
      bestMoves: legalEscapes.map((m) => ({ from: m.from, to: m.to })),
      defaultSuboptimalAr: 'اهرب بالملك فوراً إلى مربع آمن!',
      showLegalDotsByDefault: false,
      focusPiece: 'k',
      audioKey: 'escape_check',
    };

    if (validateProceduralDrill(drill)) {
      seenFens.add(fen);
      return drill;
    }
  }
  return null;
}

/** 4. تحدي الحصان الجائع المتجدد (2-jump BFS Knight hunt) */
function generateHungryKnightDrill(
  rng: () => number,
  index: number,
  seed: number,
  seenFens: Set<string>
): AcademyDrill | null {
  for (let attempt = 0; attempt < 120; attempt++) {
    const sf = 1 + Math.floor(rng() * 6);
    const sr = 1 + Math.floor(rng() * 5);
    const startSq = coordsToSquare(sf, sr);

    const occupied = new Set<Square>([startSq]);
    const kings = findSafeKingPair(rng, occupied);
    if (!kings) continue;

    const blocked = new Set<Square>([kings.wk, kings.bk]);

    // Pick a target pawn strictly 2 knight jumps away via BFS
    const candidates: Array<{ mid: Square; target: Square }> = [];
    for (let f = 1; f < 7; f++) {
      for (let r = 1; r < 7; r++) {
        const target = coordsToSquare(f, r);
        if (target === startSq || blocked.has(target)) continue;
        // Must not be reachable in 1 jump
        const oneJump = findShortestPiecePath('n', startSq, target, blocked, 1);
        if (oneJump) continue;
        const twoJump = findShortestPiecePath('n', startSq, target, blocked, 2);
        if (twoJump && twoJump.length === 3) {
          candidates.push({ mid: twoJump[1], target: twoJump[2] });
        }
      }
    }
    if (candidates.length === 0) continue;
    const chosen = pick(rng, candidates);

    const fen = buildFen([
      { sq: kings.wk, color: 'w', type: 'k' },
      { sq: kings.bk, color: 'b', type: 'k' },
      { sq: startSq, color: 'w', type: 'n' },
      { sq: chosen.target, color: 'b', type: 'p' },
    ]);
    if (!fen || seenFens.has(fen)) continue;

    let chess: Chess;
    try {
      chess = new Chess(fen);
    } catch {
      continue;
    }
    if (chess.isCheck()) continue;

    // Simulate step 1 + find a safe Black King reply that doesn't attack chosen.mid or chosen.target
    const sim1 = new Chess(fen);
    const m1 = sim1.move({ from: startSq, to: chosen.mid });
    if (!m1 || sim1.isCheck()) continue;

    const bkReplies = sim1.moves({ square: kings.bk, verbose: true }).filter((rep) => {
      return rep.to !== chosen.target && rep.to !== chosen.mid && chebyshevDist(rep.to, chosen.target) >= 2;
    });
    if (bkReplies.length === 0) continue;
    const reply = bkReplies[0];

    const sim2 = new Chess(sim1.fen());
    sim2.move(reply);
    const m2 = sim2.move({ from: chosen.mid, to: chosen.target });
    if (!m2) continue;

    const drill: AcademyDrill = {
      id: `proc-knight-${seed}-${index}`,
      titleAr: 'قفزتا الحصان الجائع',
      instructionAr: 'اقفز بالحصان خطوتين لتصطاد البيدق الأسود!',
      hintAr: `اقفز أولاً إلى ${chosen.mid} ثم إلى البيدق في ${chosen.target}.`,
      fen,
      goalType: 'multi_step',
      goalSquares: [chosen.mid],
      bestMoves: [{ from: startSq, to: chosen.mid }],
      steps: [
        {
          goalSquares: [chosen.mid],
          bestMoves: [{ from: startSq, to: chosen.mid }],
          opponentReply: { from: reply.from, to: reply.to },
        },
        {
          goalSquares: [chosen.target],
          bestMoves: [{ from: chosen.mid, to: chosen.target }],
        },
      ],
      defaultSuboptimalAr: 'اقفز إلى المربع المضيء أولاً لتصل للبيدق في القفزة التالية!',
      showLegalDotsByDefault: false,
      focusPiece: 'n',
      audioKey: 'knight_jump',
    };

    if (validateProceduralDrill(drill)) {
      seenFens.add(fen);
      return drill;
    }
  }
  return null;
}

export interface ProceduralSessionOptions {
  mode: ProceduralMode;
  seed: number;
  count?: number;
  selectedPiece?: PieceSymbol;
}

/**
 * Generates a fresh, non-repeating, chess.js + BFS validated session of drills (default 5).
 */
export function generateProceduralSession({
  mode,
  seed,
  count = 5,
  selectedPiece = 'r',
}: ProceduralSessionOptions): AcademyDrill[] {
  const rng = createRng(seed * 7919 + 1337);
  const seenFens = new Set<string>();
  const drills: AcademyDrill[] = [];
  const allModes: Array<'star_hunt' | 'best_value' | 'escape_check' | 'hungry_knight'> = [
    'star_hunt',
    'best_value',
    'escape_check',
    'hungry_knight',
  ];
  const pieceCycle: PieceSymbol[] = ['r', 'b', 'q', 'n', 'k', 'p'];

  for (let i = 0; i < count; i++) {
    const activeMode = mode === 'mixed_all' ? allModes[i % allModes.length] : mode;
    let drill: AcademyDrill | null = null;

    if (activeMode === 'star_hunt') {
      const piece = mode === 'mixed_all' ? pieceCycle[i % pieceCycle.length] : selectedPiece;
      drill = generateStarHuntDrill(rng, piece, i, seed, seenFens);
    } else if (activeMode === 'best_value') {
      drill = generateBestValueDrill(rng, i, seed, seenFens);
    } else if (activeMode === 'escape_check') {
      drill = generateEscapeCheckDrill(rng, i, seed, seenFens);
    } else if (activeMode === 'hungry_knight') {
      drill = generateHungryKnightDrill(rng, i, seed, seenFens);
    }

    if (drill) {
      drills.push(drill);
    }
  }

  return drills;
}
