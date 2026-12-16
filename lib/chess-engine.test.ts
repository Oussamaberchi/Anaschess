import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { CURRICULUM_PUZZLES, WORLDS, getPuzzlesByWorld } from './curriculum';
import { evaluateBlunderGuard, getAttackedSquares, isMoveLandingSafe } from './chess-helpers';
import { MATCH_MODES, chooseBotMove } from './chess-bot';
import {
  createInitialProgress,
  createInitialTelemetry,
  generateJsTelemetryExport,
  generateMarkdownReport,
  recordPuzzleAttempt,
  computeParentSummary,
} from './telemetry';

test('Curriculum has exactly 6 worlds and 36 verified legal chess.js puzzles', () => {
  assert.equal(WORLDS.length, 6);
  assert.equal(CURRICULUM_PUZZLES.length, 36);

  for (const world of WORLDS) {
    const worldPuzzles = getPuzzlesByWorld(world.id);
    assert.equal(worldPuzzles.length, 6, `World ${world.id} must have 6 puzzles`);
  }

  for (const puzzle of CURRICULUM_PUZZLES) {
    // Must load cleanly in chess.js
    const chess = new Chess(puzzle.fen);

    // Must contain both White King and Black King
    const board = chess.board().flat().filter(Boolean);
    const hasWhiteKing = board.some((p) => p?.type === 'k' && p?.color === 'w');
    const hasBlackKing = board.some((p) => p?.type === 'k' && p?.color === 'b');
    assert.equal(hasWhiteKing, true, `${puzzle.id} missing White King`);
    assert.equal(hasBlackKing, true, `${puzzle.id} missing Black King`);

    assert.ok(puzzle.acceptedMoves.length > 0, `${puzzle.id} has no acceptedMoves`);

    for (const move of puzzle.acceptedMoves) {
      const sim = new Chess(puzzle.fen);
      const played = sim.move({
        from: move.from,
        to: move.to,
        promotion: move.promotion,
      });
      assert.ok(played, `${puzzle.id} move ${move.from}->${move.to} is illegal`);

      // Category-specific tactical assertions
      if (puzzle.goalType === 'safe-capture') {
        assert.ok(played.captured, `${puzzle.id} safe-capture must capture a piece`);
        assert.equal(
          isMoveLandingSafe(puzzle.fen, move.from, move.to, move.promotion),
          true,
          `${puzzle.id} move ${move.from}->${move.to} must land safely`
        );
      }

      if (puzzle.goalType === 'mate-in-1' || puzzle.goalType === 'mate-avoid-stalemate') {
        assert.equal(sim.isCheckmate(), true, `${puzzle.id} move ${move.from}->${move.to} must be checkmate`);
        assert.equal(sim.isStalemate(), false, `${puzzle.id} must not be stalemate`);
      }

      if (puzzle.goalType === 'castling') {
        assert.equal(played.isKingsideCastle() || played.isQueensideCastle(), true, `${puzzle.id} must be castling`);
      }

      if (puzzle.goalType === 'promotion') {
        assert.ok(played.promotion, `${puzzle.id} must promote a pawn`);
      }
    }

    // Validate multi-step Ladder Mate sequences
    if (puzzle.steps) {
      const sim = new Chess(puzzle.fen);
      for (let i = 0; i < puzzle.steps.length; i++) {
        const step = puzzle.steps[i];
        const firstChoice = step.acceptedMoves[0];
        const m = sim.move({ from: firstChoice.from, to: firstChoice.to });
        assert.ok(m, `${puzzle.id} step ${i} player move illegal`);
        if (step.botReply) {
          const reply = sim.move({ from: step.botReply.from, to: step.botReply.to });
          assert.ok(reply, `${puzzle.id} step ${i} bot reply illegal`);
        }
      }
      assert.equal(sim.isCheckmate(), true, `${puzzle.id} ladder mate sequence must end in checkmate`);
    }
  }
});

test('Blunder guard detects hanging pieces and allows safe captures/checkmates', () => {
  // w1-1: d2->f4 captures pawn defended by g5 pawn -> should trigger blunder guard
  const trapCheck = evaluateBlunderGuard('4k3/8/3r4/6p1/5p2/8/3Q4/4K3 w - - 0 1', 'd2', 'f4');
  assert.equal(trapCheck.isBlunder, true);

  // w1-1: d2->d6 captures undefended Rook -> safe
  const safeCheck = evaluateBlunderGuard('4k3/8/3r4/6p1/5p2/8/3Q4/4K3 w - - 0 1', 'd2', 'd6');
  assert.equal(safeCheck.isBlunder, false);

  // Attacked squares helper returns opponent-attacked squares
  const chess = new Chess('4k3/8/3r4/6p1/5p2/8/3Q4/4K3 w - - 0 1');
  const attacked = getAttackedSquares(chess, 'b');
  assert.equal(attacked.has('f4'), true);
  assert.equal(attacked.has('d6'), false);
});

test('All 4 progressive match modes and 3 bots produce legal moves', () => {
  for (const mode of MATCH_MODES) {
    const chess = new Chess(mode.fen);
    assert.ok(chess.moves().length > 0, `Mode ${mode.id} must have legal opening moves`);
  }

  for (const botLevel of ['cat', 'fox', 'owl'] as const) {
    const m = chooseBotMove('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', botLevel, () => 0.25);
    assert.ok(m, `Bot ${botLevel} must choose a legal move`);

    // Owl must find mate-in-1 when available
    if (botLevel === 'owl' || botLevel === 'fox') {
      const mateMove = chooseBotMove('6k1/5ppp/8/8/8/8/8/3R2K1 w - - 0 1', botLevel);
      assert.equal(mateMove?.to, 'd8', `${botLevel} should find Rd8#`);
    }
  }
});

test('Telemetry recording, summary stats, and .md/.js exports work accurately', () => {
  const progress = createInitialProgress();
  progress.levels['w1-1'] = { completed: true, stars: 3, bestAttempts: 1 };
  progress.gems = 15;

  let telemetry = createInitialTelemetry();
  telemetry = recordPuzzleAttempt(telemetry, {
    puzzle: CURRICULUM_PUZZLES[0],
    piece: 'q',
    isCorrect: false,
    decisionTimeMs: 1200,
    isHangingBlunder: true,
    totalAttemptsOnPuzzle: 2,
    hintsUsedOnPuzzle: 1,
    dateIso: '2026-12-16T10:00:00.000Z',
  });
  telemetry = recordPuzzleAttempt(telemetry, {
    puzzle: CURRICULUM_PUZZLES[0],
    piece: 'q',
    isCorrect: true,
    decisionTimeMs: 4500,
    totalAttemptsOnPuzzle: 2,
    hintsUsedOnPuzzle: 1,
    dateIso: '2026-12-16T10:00:00.000Z',
  });

  const summary = computeParentSummary(telemetry, progress);
  assert.equal(summary.accuracyPercent, 50);
  assert.equal(summary.weakestPiece, 'q');
  assert.equal(telemetry.errorTaxonomy.impulsiveErrors, 1);
  assert.equal(telemetry.struggledPuzzles.length, 1);

  const md = generateMarkdownReport(telemetry, progress, '2026-12-16');
  assert.ok(md.includes('تقرير تقدم البطل في الشطرنج (2026-12-16)'));
  assert.ok(md.includes('4k3/8/3r4/6p1/5p2/8/3Q4/4K3 w - - 0 1'));

  const jsExport = generateJsTelemetryExport(telemetry, progress, '2026-12-16');
  assert.ok(jsExport.includes('export const chessPlayerData ='));
});
