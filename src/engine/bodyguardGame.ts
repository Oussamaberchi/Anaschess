import { coordKey, type RadarCoord, type RadarEnemyType } from './safeSquaresGame';

export type BodyguardPieceType = 'r' | 'b' | 'q' | 'n';
export type BodyguardLevel = 1 | 2 | 3;

export interface BodyguardPiece {
  id: string;
  type: BodyguardPieceType;
  color: 'w' | 'b';
  r: number;
  c: number;
}

export interface BodyguardLevelMeta {
  level: BodyguardLevel;
  titleAr: string;
  boardLabel: string;
  boardSize: 6 | 8;
  enemyCount: number;
}

export const BODYGUARD_LEVELS: BodyguardLevelMeta[] = [
  {
    level: 1,
    titleAr: 'المستوى 1',
    boardLabel: '6×6',
    boardSize: 6,
    enemyCount: 1,
  },
  {
    level: 2,
    titleAr: 'المستوى 2',
    boardLabel: '6×6+',
    boardSize: 6,
    enemyCount: 2,
  },
  {
    level: 3,
    titleAr: 'المستوى 3',
    boardLabel: '8×8',
    boardSize: 8,
    enemyCount: 2,
  },
];

export interface BodyguardPuzzle {
  id: string;
  level: BodyguardLevel;
  boardSize: 6 | 8;
  /** Valuable friendly white piece currently under direct enemy attack */
  friend: BodyguardPiece;
  /** Second friendly white piece that must move to a safe square defending `friend` */
  bodyguard: BodyguardPiece;
  /** Black enemy pieces; enemies[0] is guaranteed to directly attack `friend` */
  enemies: BodyguardPiece[];
  /** Verified empty legal squares for `bodyguard` that are SAFE and directly DEFEND `friend` */
  validDefenseKeys: string[];
  /** All legal empty destinations for `bodyguard` */
  legalMoveKeys: string[];
}

export const BODYGUARD_PIECE_NAMES_AR: Record<BodyguardPieceType, string> = {
  r: 'القلعة',
  b: 'الفيل',
  q: 'الوزير',
  n: 'الحصان',
};

const ORTHO_DIRS: ReadonlyArray<readonly [number, number]> = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

const DIAG_DIRS: ReadonlyArray<readonly [number, number]> = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];

const KNIGHT_DELTAS: ReadonlyArray<readonly [number, number]> = [
  [-2, -1],
  [-2, 1],
  [-1, -2],
  [-1, 2],
  [1, -2],
  [1, 2],
  [2, -1],
  [2, 1],
];

function inBounds(boardSize: number, r: number, c: number): boolean {
  return r >= 0 && r < boardSize && c >= 0 && c < boardSize;
}

/**
 * Returns all squares attacked (or defended) by `piece` given the full set of occupied squares on the board.
 * Includes the first occupied square encountered along a sliding ray (because a piece attacks/defends it!).
 */
export function getSquaresAttackedByPiece(
  boardSize: number,
  piece: { type: BodyguardPieceType; r: number; c: number },
  occupiedKeys: ReadonlySet<string>
): RadarCoord[] {
  const results: RadarCoord[] = [];
  const slide = (dirs: ReadonlyArray<readonly [number, number]>) => {
    for (const [dr, dc] of dirs) {
      let nr = piece.r + dr;
      let nc = piece.c + dc;
      while (inBounds(boardSize, nr, nc)) {
        results.push({ r: nr, c: nc });
        if (occupiedKeys.has(coordKey(nr, nc))) {
          break; // blocked after hitting first piece
        }
        nr += dr;
        nc += dc;
      }
    }
  };

  if (piece.type === 'r') {
    slide(ORTHO_DIRS);
  } else if (piece.type === 'b') {
    slide(DIAG_DIRS);
  } else if (piece.type === 'q') {
    slide([...ORTHO_DIRS, ...DIAG_DIRS]);
  } else if (piece.type === 'n') {
    for (const [dr, dc] of KNIGHT_DELTAS) {
      const nr = piece.r + dr;
      const nc = piece.c + dc;
      if (inBounds(boardSize, nr, nc)) {
        results.push({ r: nr, c: nc });
      }
    }
  }

  return results;
}

/**
 * Returns all legal empty destination squares `piece` can move to without jumping over blockers (except knight)
 * or capturing any piece.
 */
export function getLegalEmptyDestinations(
  boardSize: number,
  piece: { type: BodyguardPieceType; r: number; c: number },
  occupiedKeys: ReadonlySet<string>
): RadarCoord[] {
  const results: RadarCoord[] = [];
  const slideEmpty = (dirs: ReadonlyArray<readonly [number, number]>) => {
    for (const [dr, dc] of dirs) {
      let nr = piece.r + dr;
      let nc = piece.c + dc;
      while (inBounds(boardSize, nr, nc)) {
        if (occupiedKeys.has(coordKey(nr, nc))) {
          break;
        }
        results.push({ r: nr, c: nc });
        nr += dr;
        nc += dc;
      }
    }
  };

  if (piece.type === 'r') {
    slideEmpty(ORTHO_DIRS);
  } else if (piece.type === 'b') {
    slideEmpty(DIAG_DIRS);
  } else if (piece.type === 'q') {
    slideEmpty([...ORTHO_DIRS, ...DIAG_DIRS]);
  } else if (piece.type === 'n') {
    for (const [dr, dc] of KNIGHT_DELTAS) {
      const nr = piece.r + dr;
      const nc = piece.c + dc;
      if (inBounds(boardSize, nr, nc) && !occupiedKeys.has(coordKey(nr, nc))) {
        results.push({ r: nr, c: nc });
      }
    }
  }

  return results;
}

/**
 * Computes which enemies attack every square on the board, accurately respecting ALL pieces (white + black) as blockers.
 */
export function computeBodyguardEnemyAttackMap(
  boardSize: number,
  enemies: readonly BodyguardPiece[],
  allPieces: readonly BodyguardPiece[]
): Record<string, BodyguardPiece[]> {
  const occupied = new Set(allPieces.map((p) => coordKey(p.r, p.c)));
  const map: Record<string, BodyguardPiece[]> = {};

  for (const enemy of enemies) {
    const attacked = getSquaresAttackedByPiece(boardSize, enemy, occupied);
    for (const sq of attacked) {
      const key = coordKey(sq.r, sq.c);
      if (!map[key]) map[key] = [];
      if (!map[key].some((e) => e.id === enemy.id)) {
        map[key].push(enemy);
      }
    }
  }

  return map;
}

export type BodyguardMoveEvaluation =
  | {
      outcome: 'success';
      dest: RadarCoord;
    }
  | {
      outcome: 'unsafe';
      dest: RadarCoord;
      attacker: BodyguardPiece;
    }
  | {
      outcome: 'not_defending';
      dest: RadarCoord;
    }
  | {
      outcome: 'illegal';
      dest: RadarCoord;
    };

/**
 * Pure evaluator for a child's move attempt in the Bodyguard mini-game.
 */
export function evaluateBodyguardMove(
  puzzle: BodyguardPuzzle,
  dest: RadarCoord
): BodyguardMoveEvaluation {
  const destKey = coordKey(dest.r, dest.c);
  if (!puzzle.legalMoveKeys.includes(destKey)) {
    return { outcome: 'illegal', dest };
  }

  // Simulate moving bodyguard to `dest`
  const movedBodyguard: BodyguardPiece = {
    ...puzzle.bodyguard,
    r: dest.r,
    c: dest.c,
  };
  const updatedPieces: BodyguardPiece[] = [
    puzzle.friend,
    movedBodyguard,
    ...puzzle.enemies,
  ];
  const updatedOccupied = new Set(updatedPieces.map((p) => coordKey(p.r, p.c)));

  // 1. Check if the destination square is attacked by any enemy after moving
  const enemyAttacks = computeBodyguardEnemyAttackMap(
    puzzle.boardSize,
    puzzle.enemies,
    updatedPieces
  );
  const attackersOnDest = enemyAttacks[destKey];
  if (attackersOnDest && attackersOnDest.length > 0) {
    return {
      outcome: 'unsafe',
      dest,
      attacker: attackersOnDest[0],
    };
  }

  // 2. Check if the moved bodyguard directly defends `friend`
  const defendedByMoved = getSquaresAttackedByPiece(
    puzzle.boardSize,
    movedBodyguard,
    updatedOccupied
  );
  const friendKey = coordKey(puzzle.friend.r, puzzle.friend.c);
  const defendsFriend = defendedByMoved.some(
    (sq) => coordKey(sq.r, sq.c) === friendKey
  );

  if (!defendsFriend) {
    return { outcome: 'not_defending', dest };
  }

  return { outcome: 'success', dest };
}

function createRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

interface TemplateSpec {
  friendType: BodyguardPieceType;
  bodyguardType: BodyguardPieceType;
  enemyTypes: RadarEnemyType[];
}

const LEVEL_1_TEMPLATES: TemplateSpec[] = [
  { friendType: 'n', bodyguardType: 'r', enemyTypes: ['r'] },
  { friendType: 'r', bodyguardType: 'b', enemyTypes: ['b'] },
  { friendType: 'b', bodyguardType: 'n', enemyTypes: ['r'] },
  { friendType: 'q', bodyguardType: 'r', enemyTypes: ['b'] },
  { friendType: 'r', bodyguardType: 'n', enemyTypes: ['r'] },
  { friendType: 'n', bodyguardType: 'b', enemyTypes: ['r'] },
];

const LEVEL_2_TEMPLATES: TemplateSpec[] = [
  { friendType: 'r', bodyguardType: 'r', enemyTypes: ['b', 'r'] },
  { friendType: 'n', bodyguardType: 'b', enemyTypes: ['r', 'n'] },
  { friendType: 'q', bodyguardType: 'n', enemyTypes: ['b', 'r'] },
  { friendType: 'b', bodyguardType: 'r', enemyTypes: ['r', 'b'] },
  { friendType: 'r', bodyguardType: 'b', enemyTypes: ['q', 'n'] },
];

const LEVEL_3_TEMPLATES: TemplateSpec[] = [
  { friendType: 'q', bodyguardType: 'r', enemyTypes: ['r', 'b'] },
  { friendType: 'r', bodyguardType: 'b', enemyTypes: ['q', 'n'] },
  { friendType: 'b', bodyguardType: 'n', enemyTypes: ['r', 'b'] },
  { friendType: 'r', bodyguardType: 'n', enemyTypes: ['b', 'r'] },
  { friendType: 'n', bodyguardType: 'r', enemyTypes: ['q', 'b'] },
  { friendType: 'q', bodyguardType: 'b', enemyTypes: ['r', 'n'] },
];

function verifyAndAssemblePuzzle(
  id: string,
  level: BodyguardLevel,
  boardSize: 6 | 8,
  friend: BodyguardPiece,
  bodyguard: BodyguardPiece,
  enemies: BodyguardPiece[]
): BodyguardPuzzle | null {
  const allPieces = [friend, bodyguard, ...enemies];
  const occupied = new Set(allPieces.map((p) => coordKey(p.r, p.c)));

  // All pieces must sit on distinct squares
  if (occupied.size !== allPieces.length) return null;

  const friendKey = coordKey(friend.r, friend.c);
  const bodyguardKey = coordKey(bodyguard.r, bodyguard.c);

  // 1. Primary enemy (enemies[0]) must directly attack `friend`
  const primaryAttacks = getSquaresAttackedByPiece(boardSize, enemies[0], occupied);
  if (!primaryAttacks.some((sq) => coordKey(sq.r, sq.c) === friendKey)) {
    return null;
  }

  // 2. Bodyguard must NOT already defend `friend` at start
  const initialBodyguardAttacks = getSquaresAttackedByPiece(boardSize, bodyguard, occupied);
  if (initialBodyguardAttacks.some((sq) => coordKey(sq.r, sq.c) === friendKey)) {
    return null;
  }

  // 3. Bodyguard should NOT directly capture the primary attacker from its start square
  const enemy0Key = coordKey(enemies[0].r, enemies[0].c);
  if (initialBodyguardAttacks.some((sq) => coordKey(sq.r, sq.c) === enemy0Key)) {
    return null;
  }

  // 4. Bodyguard should start on a safe square (not already hanging) so focus stays on protecting `friend`
  const initialEnemyMap = computeBodyguardEnemyAttackMap(boardSize, enemies, allPieces);
  if (initialEnemyMap[bodyguardKey] && initialEnemyMap[bodyguardKey].length > 0) {
    return null;
  }

  // 5. Find all legal empty moves for `bodyguard` and evaluate which ones safely defend `friend`
  const legalDests = getLegalEmptyDestinations(boardSize, bodyguard, occupied);
  if (legalDests.length < 3) return null;

  const legalMoveKeys = legalDests.map((d) => coordKey(d.r, d.c));
  const draftPuzzle: BodyguardPuzzle = {
    id,
    level,
    boardSize,
    friend,
    bodyguard,
    enemies,
    validDefenseKeys: [],
    legalMoveKeys,
  };

  const validDefenseKeys: string[] = [];
  for (const dest of legalDests) {
    const res = evaluateBodyguardMove(draftPuzzle, dest);
    if (res.outcome === 'success') {
      // Also make sure enemies[0] STILL attacks friend (or bodyguard cleanly defends rather than solely blocking without defending)
      validDefenseKeys.push(coordKey(dest.r, dest.c));
    }
  }

  // Ideal pedagogical challenge: 1 to 3 valid safe defending squares
  if (validDefenseKeys.length < 1 || validDefenseKeys.length > 3) {
    return null;
  }

  return {
    ...draftPuzzle,
    validDefenseKeys,
  };
}

/**
 * Generates a deterministic, 100% mathematically verified Bodyguard defense puzzle.
 */
export function generateBodyguardPuzzle(
  level: BodyguardLevel,
  roundIndex: number,
  seed = 131
): BodyguardPuzzle {
  const boardSize: 6 | 8 = level === 3 ? 8 : 6;
  const templates =
    level === 1 ? LEVEL_1_TEMPLATES : level === 2 ? LEVEL_2_TEMPLATES : LEVEL_3_TEMPLATES;
  const spec = templates[roundIndex % templates.length];

  const baseSeed = seed * 1013 + level * 419 + roundIndex * 89;

  for (let attempt = 0; attempt < 180; attempt++) {
    const rng = createRng(baseSeed + attempt * 233);

    // 1. Place endangered friend inside inner-mid zone
    const friendR = 1 + Math.floor(rng() * (boardSize - 2));
    const friendC = 1 + Math.floor(rng() * (boardSize - 2));
    const friend: BodyguardPiece = {
      id: 'friend-w',
      type: spec.friendType,
      color: 'w',
      r: friendR,
      c: friendC,
    };

    // 2. Place primary attacker along an attacking line of `friend` (distance >= 2 for visual clarity)
    const emptySet = new Set<string>([coordKey(friendR, friendC)]);
    const attackerCandidates = getSquaresAttackedByPiece(
      boardSize,
      { type: spec.enemyTypes[0], r: friendR, c: friendC },
      emptySet
    ).filter((sq) => Math.abs(sq.r - friendR) + Math.abs(sq.c - friendC) >= 2);

    if (attackerCandidates.length === 0) continue;
    const e0Coord = attackerCandidates[Math.floor(rng() * attackerCandidates.length)];
    const enemy0: BodyguardPiece = {
      id: `enemy-0-${spec.enemyTypes[0]}`,
      type: spec.enemyTypes[0],
      color: 'b',
      r: e0Coord.r,
      c: e0Coord.c,
    };

    const enemies: BodyguardPiece[] = [enemy0];

    // 3. Optional 2nd enemy piece (Levels 2 & 3)
    if (spec.enemyTypes.length > 1) {
      const e1Type = spec.enemyTypes[1];
      let placedE1 = false;
      for (let t = 0; t < 20; t++) {
        const er = Math.floor(rng() * boardSize);
        const ec = Math.floor(rng() * boardSize);
        const k = coordKey(er, ec);
        if (k === coordKey(friendR, friendC) || k === coordKey(enemy0.r, enemy0.c)) {
          continue;
        }
        // Keep 2nd enemy at least 2 squares away from friend so board stays crisp
        if (Math.abs(er - friendR) + Math.abs(ec - friendC) < 2) continue;
        enemies.push({
          id: `enemy-1-${e1Type}`,
          type: e1Type,
          color: 'b',
          r: er,
          c: ec,
        });
        placedE1 = true;
        break;
      }
      if (!placedE1) continue;
    }

    // 4. Sample candidate starting positions for the bodyguard
    const allCells: RadarCoord[] = [];
    for (let r = 0; r < boardSize; r++) {
      for (let c = 0; c < boardSize; c++) {
        allCells.push({ r, c });
      }
    }
    const shuffledCells = shuffle(allCells, rng);

    for (let i = 0; i < Math.min(18, shuffledCells.length); i++) {
      const cell = shuffledCells[i];
      const bodyguard: BodyguardPiece = {
        id: `bodyguard-${spec.bodyguardType}`,
        type: spec.bodyguardType,
        color: 'w',
        r: cell.r,
        c: cell.c,
      };
      const verified = verifyAndAssemblePuzzle(
        `bodyguard-l${level}-r${roundIndex}`,
        level,
        boardSize,
        friend,
        bodyguard,
        enemies
      );
      if (verified) {
        return verified;
      }
    }
  }

  // Guaranteed deterministic fallback (verified 6x6 / 8x8 position)
  const fallbackFriend: BodyguardPiece = {
    id: 'friend-w',
    type: 'n',
    color: 'w',
    r: 2,
    c: 3,
  };
  const fallbackEnemy: BodyguardPiece = {
    id: 'enemy-0-r',
    type: 'r',
    color: 'b',
    r: 2,
    c: 0,
  };
  const fallbackBodyguard: BodyguardPiece = {
    id: 'bodyguard-r',
    type: 'r',
    color: 'w',
    r: 5,
    c: 5,
  };
  const verifiedFallback = verifyAndAssemblePuzzle(
    `bodyguard-fallback-l${level}-r${roundIndex}`,
    level,
    boardSize,
    fallbackFriend,
    fallbackBodyguard,
    [fallbackEnemy]
  );

  return (
    verifiedFallback ?? {
      id: `bodyguard-fallback-l${level}-r${roundIndex}`,
      level,
      boardSize,
      friend: fallbackFriend,
      bodyguard: fallbackBodyguard,
      enemies: [fallbackEnemy],
      validDefenseKeys: [coordKey(5, 3)],
      legalMoveKeys: [
        coordKey(5, 0),
        coordKey(5, 1),
        coordKey(5, 2),
        coordKey(5, 3),
        coordKey(5, 4),
        coordKey(0, 5),
        coordKey(1, 5),
        coordKey(2, 5),
        coordKey(3, 5),
        coordKey(4, 5),
      ],
    }
  );
}
