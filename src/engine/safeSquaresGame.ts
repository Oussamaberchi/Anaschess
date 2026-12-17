export type RadarEnemyType = 'r' | 'b' | 'q' | 'n';
export type RadarLevel = 1 | 2 | 3;

export interface RadarCoord {
  r: number;
  c: number;
}

export interface RadarEnemyPiece {
  id: string;
  type: RadarEnemyType;
  r: number;
  c: number;
}

export interface SafeSquaresLevelMeta {
  level: RadarLevel;
  titleAr: string;
  boardLabel: string;
  boardSize: 6 | 8;
  enemyCount: number;
  candidateCount: number;
}

export const SAFE_SQUARES_LEVELS: SafeSquaresLevelMeta[] = [
  {
    level: 1,
    titleAr: 'المستوى 1',
    boardLabel: '6×6',
    boardSize: 6,
    enemyCount: 1,
    candidateCount: 4,
  },
  {
    level: 2,
    titleAr: 'المستوى 2',
    boardLabel: '6×6+',
    boardSize: 6,
    enemyCount: 2,
    candidateCount: 5,
  },
  {
    level: 3,
    titleAr: 'المستوى 3',
    boardLabel: '8×8',
    boardSize: 8,
    enemyCount: 2,
    candidateCount: 5,
  },
];

export interface SafeSquaresPuzzle {
  id: string;
  level: RadarLevel;
  boardSize: 6 | 8;
  enemies: RadarEnemyPiece[];
  candidates: RadarCoord[];
  safeKeys: string[];
  unsafeKeys: string[];
  dangerAttackersByKey: Record<string, RadarEnemyPiece>;
}

export const RADAR_PIECE_NAMES_AR: Record<RadarEnemyType, string> = {
  r: 'القلعة',
  b: 'الفيل',
  q: 'الوزير',
  n: 'الحصان',
};

export function coordKey(r: number, c: number): string {
  return `${r},${c}`;
}

/**
 * Pure N×N chess attack map generator.
 * Sliding pieces (r, b, q) respect blocking pieces cleanly.
 * Knights (n) jump over pieces in exact L-shapes.
 */
export function computeAttackMapOnGrid(
  boardSize: number,
  enemies: RadarEnemyPiece[]
): Record<string, RadarEnemyPiece[]> {
  const occupied = new Set(enemies.map((e) => coordKey(e.r, e.c)));
  const attackMap: Record<string, RadarEnemyPiece[]> = {};

  const addAttack = (r: number, c: number, attacker: RadarEnemyPiece) => {
    if (r < 0 || r >= boardSize || c < 0 || c >= boardSize) return;
    const key = coordKey(r, c);
    if (!attackMap[key]) attackMap[key] = [];
    if (!attackMap[key].some((e) => e.id === attacker.id)) {
      attackMap[key].push(attacker);
    }
  };

  const slide = (
    attacker: RadarEnemyPiece,
    dirs: ReadonlyArray<readonly [number, number]>
  ) => {
    for (const [dr, dc] of dirs) {
      let nr = attacker.r + dr;
      let nc = attacker.c + dc;
      while (nr >= 0 && nr < boardSize && nc >= 0 && nc < boardSize) {
        addAttack(nr, nc, attacker);
        if (occupied.has(coordKey(nr, nc))) {
          break; // blocked by another piece
        }
        nr += dr;
        nc += dc;
      }
    }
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

  for (const enemy of enemies) {
    if (enemy.type === 'r') {
      slide(enemy, ORTHO_DIRS);
    } else if (enemy.type === 'b') {
      slide(enemy, DIAG_DIRS);
    } else if (enemy.type === 'q') {
      slide(enemy, [...ORTHO_DIRS, ...DIAG_DIRS]);
    } else if (enemy.type === 'n') {
      for (const [dr, dc] of KNIGHT_DELTAS) {
        addAttack(enemy.r + dr, enemy.c + dc, enemy);
      }
    }
  }

  return attackMap;
}

function createRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const LEVEL_1_ENEMIES: RadarEnemyType[][] = [['r'], ['b'], ['n'], ['r'], ['b'], ['q']];
const LEVEL_2_ENEMIES: RadarEnemyType[][] = [
  ['r', 'b'],
  ['r', 'n'],
  ['b', 'n'],
  ['r', 'b'],
  ['n', 'b'],
  ['r', 'n'],
];
const LEVEL_3_ENEMIES: RadarEnemyType[][] = [
  ['q', 'n'],
  ['r', 'b'],
  ['q', 'r'],
  ['q', 'b'],
  ['r', 'n'],
  ['q', 'n'],
];

function manhattanDist(a: RadarCoord, b: RadarCoord): number {
  return Math.abs(a.r - b.r) + Math.abs(a.c - b.c);
}

/**
 * Picks `count` well-spaced coordinates from `pool` so shield badges look tidy and readable for kids.
 */
function pickSpacedCoords(
  pool: RadarCoord[],
  existing: RadarCoord[],
  count: number,
  rng: () => number
): RadarCoord[] {
  const shuffled = shuffleWithRng(pool, rng);
  const picked: RadarCoord[] = [];
  const allChosen = [...existing];

  // First pass: prefer distance >= 2 from already chosen shields
  for (const coord of shuffled) {
    if (picked.length >= count) break;
    if (allChosen.every((other) => manhattanDist(coord, other) >= 2)) {
      picked.push(coord);
      allChosen.push(coord);
    }
  }

  // Second pass: fill any remaining slots if tight board
  if (picked.length < count) {
    for (const coord of shuffled) {
      if (picked.length >= count) break;
      const key = coordKey(coord.r, coord.c);
      if (!picked.some((p) => coordKey(p.r, p.c) === key)) {
        picked.push(coord);
      }
    }
  }

  return picked;
}

/**
 * Generates a deterministic, guaranteed-solvable Safe Squares Radar puzzle for any level & round.
 */
export function generateSafeSquaresPuzzle(
  level: RadarLevel,
  roundIndex: number,
  seed = 77
): SafeSquaresPuzzle {
  const boardSize: 6 | 8 = level === 3 ? 8 : 6;
  const candidateCount = level === 1 ? 4 : 5;
  const enemyTemplates =
    level === 1 ? LEVEL_1_ENEMIES : level === 2 ? LEVEL_2_ENEMIES : LEVEL_3_ENEMIES;
  const enemyTypes = enemyTemplates[roundIndex % enemyTemplates.length];

  const baseSeed = seed * 1009 + level * 313 + roundIndex * 73;

  for (let attempt = 0; attempt < 24; attempt++) {
    const rng = createRng(baseSeed + attempt * 197);

    // Place enemies inside central/inner zone so their rays cross the board dramatically
    const innerMin = 1;
    const innerMax = boardSize - 2;
    const enemyCoords: RadarCoord[] = [];
    for (let i = 0; i < enemyTypes.length; i++) {
      let placed = false;
      for (let tries = 0; tries < 30; tries++) {
        const r = innerMin + Math.floor(rng() * (innerMax - innerMin + 1));
        const c = innerMin + Math.floor(rng() * (innerMax - innerMin + 1));
        if (
          !enemyCoords.some((e) => e.r === r && e.c === c) &&
          (enemyCoords.length === 0 || manhattanDist(enemyCoords[0], { r, c }) >= 2)
        ) {
          enemyCoords.push({ r, c });
          placed = true;
          break;
        }
      }
      if (!placed) break;
    }

    if (enemyCoords.length !== enemyTypes.length) continue;

    const enemies: RadarEnemyPiece[] = enemyTypes.map((type, idx) => ({
      id: `enemy-${idx}-${type}`,
      type,
      r: enemyCoords[idx].r,
      c: enemyCoords[idx].c,
    }));

    const enemyKeys = new Set(enemies.map((e) => coordKey(e.r, e.c)));
    const attackMap = computeAttackMapOnGrid(boardSize, enemies);

    const safePool: RadarCoord[] = [];
    const unsafePool: RadarCoord[] = [];

    for (let r = 0; r < boardSize; r++) {
      for (let c = 0; c < boardSize; c++) {
        const key = coordKey(r, c);
        if (enemyKeys.has(key)) continue;
        if (attackMap[key] && attackMap[key].length > 0) {
          unsafePool.push({ r, c });
        } else {
          safePool.push({ r, c });
        }
      }
    }

    // Target 2 or 3 safe squares (at least 2 safe, at least 1 unsafe)
    const desiredSafe = level === 1 ? (roundIndex % 2 === 0 ? 2 : 3) : roundIndex % 2 === 0 ? 3 : 2;
    const desiredUnsafe = candidateCount - desiredSafe;

    if (safePool.length < desiredSafe || unsafePool.length < desiredUnsafe) continue;

    const chosenSafe = pickSpacedCoords(safePool, enemyCoords, desiredSafe, rng);
    const chosenUnsafe = pickSpacedCoords(
      unsafePool,
      [...enemyCoords, ...chosenSafe],
      desiredUnsafe,
      rng
    );

    if (chosenSafe.length !== desiredSafe || chosenUnsafe.length !== desiredUnsafe) continue;

    const candidates = shuffleWithRng([...chosenSafe, ...chosenUnsafe], rng);
    const safeKeys = chosenSafe.map((c) => coordKey(c.r, c.c));
    const unsafeKeys = chosenUnsafe.map((c) => coordKey(c.r, c.c));
    const dangerAttackersByKey: Record<string, RadarEnemyPiece> = {};

    for (const coord of chosenUnsafe) {
      const key = coordKey(coord.r, coord.c);
      const attackers = attackMap[key];
      if (attackers && attackers.length > 0) {
        dangerAttackersByKey[key] = attackers[0];
      }
    }

    return {
      id: `radar-l${level}-r${roundIndex}`,
      level,
      boardSize,
      enemies,
      candidates,
      safeKeys,
      unsafeKeys,
      dangerAttackersByKey,
    };
  }

  // Deterministic guaranteed fallback (6x6 Rook on (2,2))
  const fallbackEnemies: RadarEnemyPiece[] = [{ id: 'enemy-0-r', type: 'r', r: 2, c: 2 }];
  const fallbackAttack = computeAttackMapOnGrid(boardSize, fallbackEnemies);
  const safeCoords: RadarCoord[] = [
    { r: 0, c: 0 },
    { r: 4, c: 4 },
  ];
  const unsafeCoords: RadarCoord[] = [
    { r: 2, c: 5 },
    { r: 5, c: 2 },
  ];
  const dangerAttackersByKey: Record<string, RadarEnemyPiece> = {};
  for (const c of unsafeCoords) {
    const key = coordKey(c.r, c.c);
    dangerAttackersByKey[key] = fallbackAttack[key][0];
  }
  return {
    id: `radar-fallback-l${level}-r${roundIndex}`,
    level,
    boardSize,
    enemies: fallbackEnemies,
    candidates: [...safeCoords, ...unsafeCoords],
    safeKeys: safeCoords.map((c) => coordKey(c.r, c.c)),
    unsafeKeys: unsafeCoords.map((c) => coordKey(c.r, c.c)),
    dangerAttackersByKey,
  };
}
