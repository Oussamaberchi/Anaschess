import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SCALE_PIECE_VALUES,
  evaluateScaleChoice,
  formatScaleEquation,
  generateScaleRound,
  sumScalePieces,
  type ScaleLevel,
} from './valueScaleGame';
import {
  computeAttackMapOnGrid,
  coordKey,
  generateSafeSquaresPuzzle,
  type RadarEnemyPiece,
  type RadarLevel,
} from './safeSquaresGame';
import { evaluateAcademyDrillMove } from '../../lib/academy-evaluator';
import type { AcademyDrill } from '../data/curriculum';

test('Value Scale: exact standard chess piece values (p=1, n=3, b=3, r=5, q=9)', () => {
  assert.equal(SCALE_PIECE_VALUES.p, 1);
  assert.equal(SCALE_PIECE_VALUES.n, 3);
  assert.equal(SCALE_PIECE_VALUES.b, 3);
  assert.equal(SCALE_PIECE_VALUES.r, 5);
  assert.equal(SCALE_PIECE_VALUES.q, 9);
});

test('Value Scale: formatScaleEquation renders clear visual equations', () => {
  const eq1 = formatScaleEquation(['r'], ['n', 'p']);
  assert.equal(eq1.operatorSymbol, '>');
  assert.equal(eq1.equationText, '5 > 3 + 1 = 4');

  const eq2 = formatScaleEquation(['q'], ['r', 'r']);
  assert.equal(eq2.operatorSymbol, '<');
  assert.equal(eq2.equationText, '9 < 5 + 5 = 10');

  const eq3 = formatScaleEquation(['r', 'p'], ['n', 'b']);
  assert.equal(eq3.operatorSymbol, '=');
  assert.equal(eq3.equationText, '5 + 1 = 6 = 3 + 3 = 6');
});

test('Value Scale: all 3 progressive levels obey piece counts, max sums, and include equal balances', () => {
  const maxSums: Record<ScaleLevel, number> = { 1: 10, 2: 12, 3: 18 };

  for (const level of [1, 2, 3] as ScaleLevel[]) {
    let equalCount = 0;
    let queenVsTwoRooksSeen = false;

    for (let i = 0; i < 12; i++) {
      const round = generateScaleRound(level, i, 108);
      assert.equal(round.leftSum, sumScalePieces(round.leftPieces));
      assert.equal(round.rightSum, sumScalePieces(round.rightPieces));
      assert.ok(round.leftSum <= maxSums[level], `Level ${level} left sum ${round.leftSum} exceeds ${maxSums[level]}`);
      assert.ok(round.rightSum <= maxSums[level], `Level ${level} right sum ${round.rightSum} exceeds ${maxSums[level]}`);

      if (level === 1) {
        const minLen = Math.min(round.leftPieces.length, round.rightPieces.length);
        const maxLen = Math.max(round.leftPieces.length, round.rightPieces.length);
        assert.equal(minLen, 1, 'Level 1 must compare 1 piece against 1-2 pieces');
        assert.ok(maxLen >= 1 && maxLen <= 2, 'Level 1 max side length must be <= 2');
      }

      if (level === 2) {
        assert.ok(
          round.leftPieces.length >= 2 && round.leftPieces.length <= 3,
          'Level 2 left pan must have 2-3 pieces'
        );
        assert.ok(
          round.rightPieces.length >= 2 && round.rightPieces.length <= 3,
          'Level 2 right pan must have 2-3 pieces'
        );
      }

      if (round.correctAnswer === 'equal') equalCount++;

      const leftSorted = [...round.leftPieces].sort().join('');
      const rightSorted = [...round.rightPieces].sort().join('');
      if (
        (leftSorted === 'q' && rightSorted === 'rr') ||
        (leftSorted === 'rr' && rightSorted === 'q')
      ) {
        queenVsTwoRooksSeen = true;
      }

      // Check evaluation audio keys
      const winEval = evaluateScaleChoice(round, round.correctAnswer);
      assert.equal(winEval.isCorrect, true);
      assert.equal(
        winEval.audioKey,
        round.correctAnswer === 'equal' ? 'scale_equal_win' : 'scale_heavier_win'
      );

      const wrongChoice = round.correctAnswer === 'left' ? 'right' : 'left';
      const retryEval = evaluateScaleChoice(round, wrongChoice);
      assert.equal(retryEval.isCorrect, false);
      assert.equal(retryEval.audioKey, 'scale_retry');
    }

    if (level === 2) {
      assert.ok(equalCount >= 4, `Level 2 should include frequent equal balances, got ${equalCount}`);
    }
    if (level === 3) {
      assert.ok(queenVsTwoRooksSeen, 'Level 3 should include Queen (9) vs Two Rooks (10)');
    }
  }
});

test('Safe Squares Radar: computeAttackMapOnGrid respects rays, knight L-jumps, and blocking pieces', () => {
  const enemies: RadarEnemyPiece[] = [
    { id: 'r1', type: 'r', r: 2, c: 2 },
    { id: 'b1', type: 'b', r: 2, c: 4 }, // blocks Rook along row 2 beyond c=4!
  ];
  const map = computeAttackMapOnGrid(6, enemies);

  // Rook attacks (2,3) and (2,4), but is BLOCKED from reaching (2,5)
  assert.ok(map[coordKey(2, 3)]?.some((e) => e.id === 'r1'));
  assert.ok(map[coordKey(2, 4)]?.some((e) => e.id === 'r1'));
  assert.equal(map[coordKey(2, 5)], undefined, 'Rook ray must stop at blocking piece (2,4)');

  // Bishop at (2,4) attacks diagonals (1,3), (0,2), (3,5)
  assert.ok(map[coordKey(1, 3)]?.some((e) => e.id === 'b1'));
  assert.ok(map[coordKey(0, 2)]?.some((e) => e.id === 'b1'));
  assert.ok(map[coordKey(3, 5)]?.some((e) => e.id === 'b1'));

  // Knight jump test
  const knightMap = computeAttackMapOnGrid(6, [{ id: 'n1', type: 'n', r: 3, c: 3 }]);
  assert.ok(knightMap[coordKey(1, 2)]?.some((e) => e.id === 'n1'));
  assert.ok(knightMap[coordKey(5, 4)]?.some((e) => e.id === 'n1'));
  assert.equal(knightMap[coordKey(3, 4)], undefined);
});

test('Safe Squares Radar: 30 generated puzzles across Levels 1-3 are 100% consistent and solvable', () => {
  for (const level of [1, 2, 3] as RadarLevel[]) {
    for (let roundIdx = 0; roundIdx < 10; roundIdx++) {
      const puzzle = generateSafeSquaresPuzzle(level, roundIdx, 77);
      const expectedSize = level === 3 ? 8 : 6;
      const expectedCandidates = level === 1 ? 4 : 5;

      assert.equal(puzzle.boardSize, expectedSize);
      assert.equal(puzzle.candidates.length, expectedCandidates);
      assert.ok(puzzle.safeKeys.length >= 2, `Puzzle ${puzzle.id} must have >= 2 safe squares`);
      assert.ok(puzzle.unsafeKeys.length >= 1, `Puzzle ${puzzle.id} must have >= 1 unsafe square`);

      const enemySet = new Set(puzzle.enemies.map((e) => coordKey(e.r, e.c)));
      const attackMap = computeAttackMapOnGrid(puzzle.boardSize, puzzle.enemies);

      // No candidate overlaps an enemy
      for (const c of puzzle.candidates) {
        const key = coordKey(c.r, c.c);
        assert.equal(enemySet.has(key), false, 'Candidate must not overlap enemy piece');
      }

      // Every safe key has 0 attackers
      for (const key of puzzle.safeKeys) {
        assert.equal(attackMap[key], undefined, `Safe key ${key} must not be attacked`);
      }

      // Every unsafe key maps to a real attacker in dangerAttackersByKey
      for (const key of puzzle.unsafeKeys) {
        const attacker = puzzle.dangerAttackersByKey[key];
        assert.ok(attacker, `Unsafe key ${key} must have a mapped attacker`);
        assert.ok(
          attackMap[key]?.some((e) => e.id === attacker.id),
          `Mapped attacker ${attacker.id} must genuinely attack ${key}`
        );
      }
    }
  }
});

test('Cause-and-Effect Red Attack Arrow: triggers on unsafe destination AND on suboptimal move exposing another piece', () => {
  const drill: AcademyDrill = {
    id: 'test-danger-arrow',
    fen: '4k3/8/8/2r5/8/8/2Q5/4K3 w - - 0 1',
    goalType: 'best_move',
    instructionAr: 'التقط القلعة أو احمِ الوزير',
    hintAr: 'انتبه للقلعة السوداء',
    audioKey: 'capture_free',
    bestMoves: [{ from: 'c2', to: 'c5' }],
  };

  // Case 1: Moving Queen onto c4 (attacked by Black Rook on c5!)
  const attackedRes = evaluateAcademyDrillMove(drill, drill.fen, 0, 'c2', 'c4');
  assert.equal(attackedRes.outcome, 'suboptimal');
  if (attackedRes.outcome === 'suboptimal') {
    assert.deepEqual(attackedRes.dangerArrow, { from: 'c5', to: 'c4' });
  }

  // Case 2: Suboptimal move to a safe square (f2->d3) while White Rook on b5 stays exposed to Black Rook on c5!
  const hangingOtherDrill: AcademyDrill = {
    id: 'test-hanging-other',
    fen: '4k3/8/8/1Rr5/8/8/5N2/4K3 w - - 0 1',
    goalType: 'best_move',
    instructionAr: 'أنقذ القلعة!',
    hintAr: 'حرك القلعة بعيداً عن الخطر',
    audioKey: 'escape_danger',
    bestMoves: [{ from: 'b5', to: 'b1' }],
    suboptimalFeedback: {
      'f2-d3': 'القلعة ما زالت في خطر!',
    },
  };
  const hangingRes = evaluateAcademyDrillMove(
    hangingOtherDrill,
    hangingOtherDrill.fen,
    0,
    'f2',
    'd3'
  );
  assert.equal(hangingRes.outcome, 'suboptimal');
  if (hangingRes.outcome === 'suboptimal') {
    assert.deepEqual(hangingRes.dangerArrow, { from: 'c5', to: 'b5' });
  }
});
