import type { PieceSymbol } from 'chess.js';

export type LearnPieceOrder = 1 | 2 | 3 | 4 | 5 | 6;

export interface GridPos {
  row: number;
  col: number;
}

export interface LearnObstacle extends GridPos {
  kind: 'rock';
}

export interface LearnEnemy extends GridPos {
  id: string;
  type: PieceSymbol;
  isTarget: boolean;
}

export interface LearnStar extends GridPos {
  id: string;
}

export type LearnGoalMode =
  | 'collect-stars'
  | 'capture-targets'
  | 'safe-capture'
  | 'king-escape'
  | 'pawn-promote';

export interface LearnStage {
  id: string;
  piece: PieceSymbol;
  chapterOrder: LearnPieceOrder;
  stageNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  gridSize: 5 | 6 | 8;
  titleAr: string;
  instructionAr: string;
  hintAr: string;
  startPos: GridPos;
  obstacles: LearnObstacle[];
  stars: LearnStar[];
  enemies: LearnEnemy[];
  safeGoal?: GridPos;
  goalMode: LearnGoalMode;
  parMoves: number;
  /** True ONLY in Stage 1 (Guided Intro) */
  showLegalDotsByDefault: boolean;
  /** True ONLY in Stage 1 (Intro arrows) */
  showIntroArrows?: boolean;
  /** True in King Stage 6 & 7 to show enemy-attacked danger squares */
  showDangerSquares?: boolean;
  /** True ONLY in Stage 7 Mastery Exam */
  hintsDisabled?: boolean;
}

export interface LearnChapterMeta {
  piece: PieceSymbol;
  order: LearnPieceOrder;
  titleAr: string;
  subtitleAr: string;
  badgeTitleAr: string;
  accentBg: string;
  accentBorder: string;
  badgeColor: string;
}

export interface LearnRuntimeState {
  playerPos: GridPos;
  remainingStars: LearnStar[];
  remainingEnemies: LearnEnemy[];
  movesUsed: number;
  promoted: boolean;
  completed: boolean;
}

export function samePos(a: GridPos, b: GridPos): boolean {
  return a.row === b.row && a.col === b.col;
}

export function posKey(p: GridPos): string {
  return `${p.row},${p.col}`;
}

export function isInsideGrid(pos: GridPos, size: number): boolean {
  return pos.row >= 0 && pos.row < size && pos.col >= 0 && pos.col < size;
}

/**
 * Computes all squares attacked by the given list of enemy pieces on an NxN grid.
 * Optionally ignores one enemy (e.g. when simulating capturing that enemy).
 */
export function getEnemyAttackedSet(
  size: number,
  enemies: LearnEnemy[],
  obstacles: LearnObstacle[],
  ignoreEnemyId?: string,
  playerBlockingPos?: GridPos
): Set<string> {
  const attacked = new Set<string>();
  const blockedBy = new Set<string>(obstacles.map(posKey));
  for (const e of enemies) {
    if (e.id !== ignoreEnemyId) {
      blockedBy.add(posKey(e));
    }
  }
  if (playerBlockingPos) {
    blockedBy.add(posKey(playerBlockingPos));
  }

  const addRay = (start: GridPos, dr: number, dc: number) => {
    let r = start.row + dr;
    let c = start.col + dc;
    while (r >= 0 && r < size && c >= 0 && c < size) {
      const k = `${r},${c}`;
      attacked.add(k);
      if (blockedBy.has(k)) break;
      r += dr;
      c += dc;
    }
  };

  for (const e of enemies) {
    if (e.id === ignoreEnemyId) continue;

    if (e.type === 'r' || e.type === 'q') {
      addRay(e, -1, 0);
      addRay(e, 1, 0);
      addRay(e, 0, -1);
      addRay(e, 0, 1);
    }
    if (e.type === 'b' || e.type === 'q') {
      addRay(e, -1, -1);
      addRay(e, -1, 1);
      addRay(e, 1, -1);
      addRay(e, 1, 1);
    }
    if (e.type === 'n') {
      const jumps = [
        [-2, -1], [-2, 1], [-1, -2], [-1, 2],
        [1, -2], [1, 2], [2, -1], [2, 1],
      ];
      for (const [dr, dc] of jumps) {
        const nr = e.row + dr;
        const nc = e.col + dc;
        if (nr >= 0 && nr < size && nc >= 0 && nc < size) {
          attacked.add(`${nr},${nc}`);
        }
      }
    }
    if (e.type === 'k') {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = e.row + dr;
          const nc = e.col + dc;
          if (nr >= 0 && nr < size && nc >= 0 && nc < size) {
            attacked.add(`${nr},${nc}`);
          }
        }
      }
    }
    if (e.type === 'p') {
      // Enemy pawns move down (+1 row) and attack diagonally downward
      for (const dc of [-1, 1]) {
        const nr = e.row + 1;
        const nc = e.col + dc;
        if (nr >= 0 && nr < size && nc >= 0 && nc < size) {
          attacked.add(`${nr},${nc}`);
        }
      }
    }
  }

  return attacked;
}

/**
 * Returns all legal destination squares for the player's piece in the current stage state.
 */
export function getLegalLearnMoves(
  stage: LearnStage,
  state: LearnRuntimeState
): GridPos[] {
  const { gridSize: size, piece, obstacles, goalMode } = stage;
  const { playerPos, remainingEnemies } = state;

  const obstacleSet = new Set(obstacles.map(posKey));
  const enemyMap = new Map(remainingEnemies.map((e) => [posKey(e), e]));
  const moves: GridPos[] = [];

  const addSlide = (dr: number, dc: number) => {
    let r = playerPos.row + dr;
    let c = playerPos.col + dc;
    while (r >= 0 && r < size && c >= 0 && c < size) {
      const key = `${r},${c}`;
      if (obstacleSet.has(key)) break;
      const enemy = enemyMap.get(key);
      if (enemy) {
        moves.push({ row: r, col: c });
        break;
      }
      moves.push({ row: r, col: c });
      r += dr;
      c += dc;
    }
  };

  if (piece === 'r' || piece === 'q') {
    addSlide(-1, 0);
    addSlide(1, 0);
    addSlide(0, -1);
    addSlide(0, 1);
  }
  if (piece === 'b' || piece === 'q') {
    addSlide(-1, -1);
    addSlide(-1, 1);
    addSlide(1, -1);
    addSlide(1, 1);
  }
  if (piece === 'n') {
    const jumps = [
      [-2, -1], [-2, 1], [-1, -2], [-1, 2],
      [1, -2], [1, 2], [2, -1], [2, 1],
    ];
    for (const [dr, dc] of jumps) {
      const p = { row: playerPos.row + dr, col: playerPos.col + dc };
      if (isInsideGrid(p, size) && !obstacleSet.has(posKey(p))) {
        moves.push(p);
      }
    }
  }
  if (piece === 'k') {
    const attacked = getEnemyAttackedSet(size, remainingEnemies, obstacles);
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const p = { row: playerPos.row + dr, col: playerPos.col + dc };
        const key = posKey(p);
        if (!isInsideGrid(p, size) || obstacleSet.has(key)) continue;
        // King cannot move onto an attacked square (check if capturing removes the sole attacker)
        const targetEnemy = enemyMap.get(key);
        if (targetEnemy) {
          const attackedAfter = getEnemyAttackedSet(size, remainingEnemies, obstacles, targetEnemy.id);
          if (!attackedAfter.has(key)) moves.push(p);
        } else if (!attacked.has(key)) {
          moves.push(p);
        }
      }
    }
  }
  if (piece === 'p') {
    // 1 square forward (upward: row - 1)
    const oneUp = { row: playerPos.row - 1, col: playerPos.col };
    if (isInsideGrid(oneUp, size) && !obstacleSet.has(posKey(oneUp)) && !enemyMap.has(posKey(oneUp))) {
      moves.push(oneUp);
      // 2-square jump allowed from starting rank (size - 2)
      if (playerPos.row === size - 2) {
        const twoUp = { row: playerPos.row - 2, col: playerPos.col };
        if (isInsideGrid(twoUp, size) && !obstacleSet.has(posKey(twoUp)) && !enemyMap.has(posKey(twoUp))) {
          moves.push(twoUp);
        }
      }
    }
    // Diagonal captures
    for (const dc of [-1, 1]) {
      const diag = { row: playerPos.row - 1, col: playerPos.col + dc };
      if (isInsideGrid(diag, size) && enemyMap.has(posKey(diag))) {
        moves.push(diag);
      }
    }
  }

  // In safe-capture mode, also allow returning geometric legal moves (safety is checked on execution)
  void goalMode;
  return moves;
}

export function createInitialLearnState(stage: LearnStage): LearnRuntimeState {
  return {
    playerPos: { ...stage.startPos },
    remainingStars: stage.stars.map((s) => ({ ...s })),
    remainingEnemies: stage.enemies.map((e) => ({ ...e })),
    movesUsed: 0,
    promoted: false,
    completed: false,
  };
}

export interface LearnMoveResult {
  valid: boolean;
  unsafeCapture?: boolean;
  needsPromotion?: boolean;
  capturedEnemy?: LearnEnemy;
  collectedStar?: LearnStar;
  nextState: LearnRuntimeState;
}

/**
 * Attempts a move on the Learn stage grid.
 */
export function applyLearnMove(
  stage: LearnStage,
  state: LearnRuntimeState,
  target: GridPos,
  promotedToQueen = false
): LearnMoveResult {
  const legal = getLegalLearnMoves(stage, state);
  const isLegal = legal.some((m) => samePos(m, target));
  if (!isLegal) {
    return { valid: false, nextState: state };
  }

  const targetKey = posKey(target);
  const hitEnemy = state.remainingEnemies.find((e) => posKey(e) === targetKey);

  // Safe-capture rule check (Stage 6 Rook/Bishop/Queen): landing on square defended by another enemy is unsafe!
  if (stage.goalMode === 'safe-capture') {
    const attackedAfter = getEnemyAttackedSet(
      stage.gridSize,
      state.remainingEnemies,
      stage.obstacles,
      hitEnemy?.id
    );
    if (attackedAfter.has(targetKey)) {
      return { valid: false, unsafeCapture: true, nextState: state };
    }
  }

  // Pawn reaching rank 0 triggers promotion picker if not yet promoted
  if (stage.piece === 'p' && target.row === 0 && stage.goalMode === 'pawn-promote' && !promotedToQueen) {
    return {
      valid: true,
      needsPromotion: true,
      nextState: state,
    };
  }

  const nextStars = state.remainingStars.filter((s) => !samePos(s, target));
  const collectedStar = state.remainingStars.find((s) => samePos(s, target));
  const nextEnemies = hitEnemy
    ? state.remainingEnemies.filter((e) => e.id !== hitEnemy.id)
    : state.remainingEnemies;

  const nextMoves = state.movesUsed + 1;

  let completed = false;
  if (stage.goalMode === 'collect-stars') {
    completed = nextStars.length === 0;
  } else if (stage.goalMode === 'capture-targets' || stage.goalMode === 'safe-capture') {
    completed = nextEnemies.filter((e) => e.isTarget).length === 0 && nextStars.length === 0;
  } else if (stage.goalMode === 'king-escape') {
    const reachedGoal = stage.safeGoal ? samePos(target, stage.safeGoal) : false;
    completed = reachedGoal && nextStars.length === 0;
  } else if (stage.goalMode === 'pawn-promote') {
    completed = target.row === 0 && promotedToQueen && nextStars.length === 0;
  }

  return {
    valid: true,
    capturedEnemy: hitEnemy,
    collectedStar,
    nextState: {
      playerPos: { ...target },
      remainingStars: nextStars,
      remainingEnemies: nextEnemies,
      movesUsed: nextMoves,
      promoted: promotedToQueen || state.promoted,
      completed,
    },
  };
}

/**
 * Returns true if the child cannot complete the current Learn stage from this state
 * (e.g., zero legal moves remain, or a Pawn passed behind a remaining star/target since Pawns never move backward).
 */
export function isLearnDeadEnd(stage: LearnStage, state: LearnRuntimeState): boolean {
  if (state.completed) return false;

  const legal = getLegalLearnMoves(stage, state);
  if (legal.length === 0) return true;

  if (stage.piece === 'p') {
    // Pawns only move upward (decreasing row). If any remaining star or target enemy is on the same row or below the pawn, it can never be reached!
    const missedStar = state.remainingStars.some((s) => s.row >= state.playerPos.row);
    if (missedStar) return true;
    const missedTarget = state.remainingEnemies.some(
      (e) => e.isTarget && e.row >= state.playerPos.row
    );
    if (missedTarget) return true;
  }

  return false;
}

