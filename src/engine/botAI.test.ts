import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import {
  BOT_PROFILES,
  chooseOfflineBotMove,
  computeUndoMatchHistory,
  evaluateMatchGameOver,
  type ActiveBotId,
  type MatchSnapshot,
} from './botAI';

test('BOT_PROFILES exposes all 4 calibrated Arabic tiers in ascending ELO order', () => {
  assert.equal(BOT_PROFILES.length, 4);
  assert.deepEqual(
    BOT_PROFILES.map((b) => b.id),
    ['cat', 'robot', 'knight', 'champion']
  );
  assert.equal(BOT_PROFILES[0].nameAr, 'القط المشاكس');
  assert.equal(BOT_PROFILES[1].nameAr, 'الروبوت اللطيف');
  assert.equal(BOT_PROFILES[2].nameAr, 'الفارس الشجاع');
  assert.equal(BOT_PROFILES[3].nameAr, 'البطل الحكيم');
});

test('All 4 bots return strictly legal moves on opening, check-escape, and promotion positions', () => {
  const positions = [
    'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', // opening reply
    '4k3/8/8/8/8/8/4R3/4K3 b - - 0 1', // Black King in check — must escape legally
    '4k3/8/8/8/8/8/p7/4K3 b - - 0 1', // Black pawn about to promote
  ];

  const bots: ActiveBotId[] = ['cat', 'robot', 'knight', 'champion'];

  for (const fen of positions) {
    for (const bot of bots) {
      const move = chooseOfflineBotMove(fen, bot, () => 0.35);
      assert.ok(move, `Bot ${bot} must return a move for ${fen}`);
      const verify = new Chess(fen);
      const played = verify.move({ from: move.from, to: move.to, promotion: move.promotion });
      assert.ok(played, `Bot ${bot} returned illegal move ${move.from}->${move.to} for ${fen}`);
    }
  }
});

test('Cat (~250 ELO) captures on 20% roll and plays playful random legal moves on 80% roll', () => {
  // Black rook on d8 can capture undefended White queen on d4, or make quiet moves
  const fen = '3rk3/8/8/8/3Q4/8/8/4K3 b - - 0 1';
  const captureMove = chooseOfflineBotMove(fen, 'cat', () => 0.1);
  assert.ok(captureMove?.captured, 'Cat should take a capture when rng < 0.20');

  const playfulMove = chooseOfflineBotMove(fen, 'cat', () => 0.5);
  assert.ok(playfulMove, 'Cat must return a legal playful move when rng >= 0.20');
});

test('Robot (~500 ELO) captures undefended piece ~50% of the time and plays safe moves otherwise', () => {
  // Black rook on d8 can take undefended White queen on d4 safely
  const fen = '3rk3/8/8/8/3Q4/8/8/4K3 b - - 0 1';
  const takeUndefended = chooseOfflineBotMove(fen, 'robot', () => 0.25);
  assert.equal(takeUndefended?.to, 'd4', 'Robot should take undefended queen when rng < 0.50');
});

test('Knight (Depth-2) and Champion (Depth-3) find mate-in-1 and run quickly without hanging', () => {
  const mateIn1Fen = '6k1/5ppp/8/8/8/8/8/3R2K1 w - - 0 1';

  for (const bot of ['knight', 'champion'] as const) {
    const start = Date.now();
    const move = chooseOfflineBotMove(mateIn1Fen, bot, () => 0.5);
    const elapsed = Date.now() - start;
    assert.equal(move?.to, 'd8', `${bot} must find Rd8#`);
    assert.ok(elapsed < 400, `${bot} should finish quickly (took ${elapsed}ms)`);
  }

  // Champion Depth-3 benchmark on middlegame position
  const middlegameFen = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQK2R b KQkq - 0 5';
  const t0 = Date.now();
  const champMove = chooseOfflineBotMove(middlegameFen, 'champion', () => 0.5);
  const dt = Date.now() - t0;
  assert.ok(champMove, 'Champion must return a legal middlegame move');
  assert.ok(dt < 1500, `Champion depth-3 should stay responsive (took ${dt}ms)`);
});

test('try/catch guarantees a valid legal fallback even if RNG throws, and null on invalid/game-over FEN', () => {
  const validFen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
  const fallbackMove = chooseOfflineBotMove(validFen, 'cat', () => {
    throw new Error('simulated RNG failure');
  });
  assert.ok(fallbackMove, 'Must fall back to a legal move instead of throwing or freezing');

  assert.equal(chooseOfflineBotMove('not-a-valid-fen', 'cat'), null);
  // Fool's mate checkmated position (no legal moves)
  assert.equal(
    chooseOfflineBotMove('rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3', 'champion'),
    null
  );
});

test('evaluateMatchGameOver detects checkmate, stalemate, threefold repetition, and insufficient material', () => {
  // 1. Player wins by checkmate
  const winChess = new Chess('3R2k1/5ppp/8/8/8/8/8/6K1 b - - 1 1');
  const winEval = evaluateMatchGameOver(winChess, 'w');
  assert.equal(winEval.isOver, true);
  assert.equal(winEval.result, 'win');

  // 2. Stalemate
  const staleChess = new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
  const staleEval = evaluateMatchGameOver(staleChess, 'w');
  assert.equal(staleEval.isOver, true);
  assert.equal(staleEval.result, 'draw');
  assert.equal(staleEval.drawType, 'stalemate');

  // 3. Insufficient material (King vs King)
  const insuffChess = new Chess('4k3/8/8/8/8/8/8/4K3 w - - 0 1');
  const insuffEval = evaluateMatchGameOver(insuffChess, 'w');
  assert.equal(insuffEval.isOver, true);
  assert.equal(insuffEval.result, 'draw');
  assert.equal(insuffEval.drawType, 'insufficient');

  // 4. Threefold repetition
  const repChess = new Chess();
  const seq = ['Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1', 'Ng8'];
  for (const san of seq) {
    repChess.move(san);
  }
  const repEval = evaluateMatchGameOver(repChess, 'w');
  assert.equal(repEval.isOver, true);
  assert.equal(repEval.result, 'draw');
  assert.equal(repEval.drawType, 'threefold');
});

test('computeUndoMatchHistory pops both bot move and player move cleanly', () => {
  const snapshots: MatchSnapshot[] = [
    { fen: 'start', pgn: '', lastMove: null },
    { fen: 'after-w1', pgn: '1. e4', lastMove: { from: 'e2', to: 'e4' } },
    { fen: 'after-b1', pgn: '1. e4 e5', lastMove: { from: 'e7', to: 'e5' } },
  ];

  // On White's turn -> pops 2 plies back to 'start'
  const undoneWhite = computeUndoMatchHistory(snapshots, 'w');
  assert.ok(undoneWhite);
  assert.equal(undoneWhite.nextSnapshots.length, 1);
  assert.equal(undoneWhite.restored.fen, 'start');

  // On Black's turn (after White played 1. e4 before bot replied) -> pops 1 ply back to 'start'
  const undoneBlack = computeUndoMatchHistory(snapshots.slice(0, 2), 'b');
  assert.ok(undoneBlack);
  assert.equal(undoneBlack.nextSnapshots.length, 1);
  assert.equal(undoneBlack.restored.fen, 'start');
});

test('Simulated 12-ply offline bot match runs end-to-end without freezing or illegal moves', () => {
  const game = new Chess();
  for (let ply = 0; ply < 12 && !game.isGameOver(); ply++) {
    const bot: ActiveBotId = ply % 2 === 0 ? 'cat' : 'robot';
    const move = chooseOfflineBotMove(game.fen(), bot, () => ((ply * 37) % 100) / 100);
    assert.ok(move, `Ply ${ply} must return a legal move`);
    const played = game.move({ from: move.from, to: move.to, promotion: move.promotion });
    assert.ok(played, `Ply ${ply} move must execute cleanly in chess.js`);
  }
  assert.equal(game.history().length, 12);
});
