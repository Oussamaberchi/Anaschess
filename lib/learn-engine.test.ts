import test from 'node:test';
import assert from 'node:assert/strict';
import { LEARN_CHAPTERS, LEARN_STAGES, getLearnStagesByPiece } from './learn-curriculum';
import {
  applyLearnMove,
  createInitialLearnState,
  getLegalLearnMoves,
  isLearnDeadEnd,
  type LearnRuntimeState,
  type LearnStage,
} from './learn-engine';
import {
  createInitialProgress,
  getDailyLessonsToday,
  recordDailyLessonProgress,
} from './telemetry';

function solveStageBfs(stage: LearnStage): number | null {
  const start = createInitialLearnState(stage);
  const queue: LearnRuntimeState[] = [start];
  const visited = new Set<string>();

  const serialize = (s: LearnRuntimeState) =>
    `${s.playerPos.row},${s.playerPos.col}|S:${s.remainingStars.map((x) => x.id).join(',')}|E:${s.remainingEnemies.map((x) => x.id).join(',')}|P:${s.promoted}`;

  visited.add(serialize(start));

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.completed) return cur.movesUsed;
    if (cur.movesUsed > 14) continue;

    const moves = getLegalLearnMoves(stage, cur);
    for (const m of moves) {
      const promote = stage.piece === 'p' && m.row === 0 && stage.goalMode === 'pawn-promote';
      const res = applyLearnMove(stage, cur, m, promote);
      if (!res.valid) continue;
      if (res.nextState.completed) return res.nextState.movesUsed;

      const key = serialize(res.nextState);
      if (!visited.has(key)) {
        visited.add(key);
        queue.push(res.nextState);
      }
    }
  }
  return null;
}

test('Learn curriculum has 6 piece chapters in exact child-friendly order and 42 solvable stages', () => {
  assert.equal(LEARN_CHAPTERS.length, 6);
  assert.deepEqual(
    LEARN_CHAPTERS.map((c) => c.piece),
    ['r', 'b', 'q', 'k', 'p', 'n']
  );
  assert.equal(LEARN_STAGES.length, 42);

  for (const ch of LEARN_CHAPTERS) {
    const stages = getLearnStagesByPiece(ch.piece);
    assert.equal(stages.length, 7, `Chapter ${ch.piece} must have 7 stages`);

    // Stage 1 must have legal dots ON by default; Stages 2..7 must have them OFF by default
    assert.equal(stages[0].showLegalDotsByDefault, true, `${stages[0].id} should enable legal dots`);
    for (let i = 1; i < stages.length; i++) {
      assert.equal(stages[i].showLegalDotsByDefault, false, `${stages[i].id} must disable legal dots by default`);
    }

    // Stage 7 must disable hints
    assert.equal(stages[6].hintsDisabled, true, `${stages[6].id} mastery exam must disable hints`);
  }

  for (const stage of LEARN_STAGES) {
    const minMoves = solveStageBfs(stage);
    assert.ok(
      minMoves !== null,
      `Stage ${stage.id} (${stage.titleAr}) could not be solved by BFS!`
    );
    assert.ok(
      minMoves <= stage.parMoves + 1,
      `Stage ${stage.id} solved in ${minMoves} moves, expected close to par ${stage.parMoves}`
    );
  }
});

test('Safe capture rejects defended decoy in Stage 6 (Rook, Bishop, Queen)', () => {
  const rook6 = LEARN_STAGES.find((s) => s.id === 'rook-6')!;
  const state = createInitialLearnState(rook6);
  // Trying to capture guarded Knight at (7, 6) should be rejected as unsafe
  const decoyRes = applyLearnMove(rook6, state, { row: 7, col: 6 });
  assert.equal(decoyRes.valid, false);
  assert.equal(decoyRes.unsafeCapture, true);

  // Capturing undefended Rook at (3, 3) should succeed and complete
  const safeRes = applyLearnMove(rook6, state, { row: 3, col: 3 });
  assert.equal(safeRes.valid, true);
  assert.equal(safeRes.nextState.completed, true);
});

test('King Stage 6 forbids stepping onto red danger squares', () => {
  const king6 = LEARN_STAGES.find((s) => s.id === 'king-6')!;
  const state = createInitialLearnState(king6);
  const legal = getLegalLearnMoves(king6, state);
  // (6,4) is attacked by Rook at (2,4), (7,3) is attacked by Bishop at (4,0)
  assert.equal(legal.some((m) => m.row === 6 && m.col === 4), false);
  assert.equal(legal.some((m) => m.row === 7 && m.col === 3), false);
  // (6,5) is safe escape goal
  assert.equal(legal.some((m) => m.row === 6 && m.col === 5), true);
});

test('isLearnDeadEnd detects missed stars behind Pawn and zero-move traps', () => {
  const pawn2 = LEARN_STAGES.find((s) => s.id === 'pawn-2')!;
  const initial = createInitialLearnState(pawn2);
  assert.equal(isLearnDeadEnd(pawn2, initial), false);

  // Advance Pawn 2 steps skipping the star directly in front of it -> Pawn can never go backward
  const skippedState: LearnRuntimeState = {
    ...initial,
    playerPos: { row: 4, col: 4 },
    remainingStars: [{ id: 's-behind', row: 5, col: 4 }],
  };
  assert.equal(isLearnDeadEnd(pawn2, skippedState), true);

  // Pawn stuck at row 0 with uncollected star remaining -> 0 legal moves
  const topStuckState: LearnRuntimeState = {
    ...initial,
    playerPos: { row: 0, col: 4 },
    remainingStars: [{ id: 's-other', row: 2, col: 3 }],
  };
  assert.equal(isLearnDeadEnd(pawn2, topStuckState), true);
});

test('All 42 learn stages use kid-friendly Arabic instructions and hints without raw (row,col) coordinates', () => {
  const rawCoordPattern = /\(\s*\d+\s*,\s*\d+\s*\)/;
  for (const stage of LEARN_STAGES) {
    assert.equal(
      rawCoordPattern.test(stage.instructionAr),
      false,
      `Stage ${stage.id} instructionAr contains raw coordinates: ${stage.instructionAr}`
    );
    assert.equal(
      rawCoordPattern.test(stage.hintAr),
      false,
      `Stage ${stage.id} hintAr contains raw coordinates: ${stage.hintAr}`
    );
  }
});

test('Daily 3-lesson mini-quest tracks today count and resets cleanly on a new day', () => {
  const base = createInitialProgress();
  assert.equal(getDailyLessonsToday(base, '2026-12-16'), 0);

  const after1 = { ...base, ...recordDailyLessonProgress(base, '2026-12-16') };
  assert.equal(getDailyLessonsToday(after1, '2026-12-16'), 1);

  const after2 = { ...after1, ...recordDailyLessonProgress(after1, '2026-12-16') };
  assert.equal(getDailyLessonsToday(after2, '2026-12-16'), 2);

  // Next day resets to 0 until a lesson is completed
  assert.equal(getDailyLessonsToday(after2, '2026-12-17'), 0);
  const nextDay1 = { ...after2, ...recordDailyLessonProgress(after2, '2026-12-17') };
  assert.equal(getDailyLessonsToday(nextDay1, '2026-12-17'), 1);
});

