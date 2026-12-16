import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess, type PieceSymbol, type Square } from 'chess.js';
import {
  ACADEMY_RANKS,
  ALL_ACADEMY_LESSONS,
  RANK1_LESSONS,
  RANK2_LESSONS,
  RANK3_LESSONS,
  RANK4_LESSONS,
  RANK5_LESSONS,
} from '../src/data/curriculum';
import {
  generateProceduralSession,
  squareColorParity,
  validateProceduralDrill,
} from '../src/engine/proceduralDrills';
import {
  ALL_AUDIO_ENTRIES,
  AUDIO_MANIFEST,
} from '../src/data/audioManifest';
import {
  applyOpponentReply,
  evaluateAcademyDrillMove,
  isAcademyLessonUnlocked,
} from './academy-evaluator';
import { createInitialProgress } from './telemetry';

test('Full Academy has 6 Progression Ranks (36 lessons) and exactly 150 unique handcrafted drills across Ranks 1-5', () => {
  assert.equal(ACADEMY_RANKS.length, 6);
  for (const rank of ACADEMY_RANKS) {
    assert.equal(rank.lessons.length, 6, `Rank ${rank.id} must have exactly 6 lessons`);
  }
  assert.equal(ALL_ACADEMY_LESSONS.length, 36);

  const handcraftedRanks = [
    RANK1_LESSONS,
    RANK2_LESSONS,
    RANK3_LESSONS,
    RANK4_LESSONS,
    RANK5_LESSONS,
  ];
  let totalHandcrafted = 0;
  for (const lessons of handcraftedRanks) {
    assert.equal(lessons.length, 6);
    for (const lesson of lessons) {
      assert.equal(lesson.drills.length, 5, `${lesson.id} must have exactly 5 drills`);
      assert.ok(!lesson.isStub, `${lesson.id} must no longer be a stub`);
      totalHandcrafted += lesson.drills.length;
    }
  }
  assert.equal(totalHandcrafted, 150, 'Ranks 1-5 must contain exactly 150 handcrafted drills');
});

test('All 150 handcrafted drills have zero duplicate IDs/FENs, legal 8x8 chess.js positions, same-color Bishops, and valid moves', () => {
  const seenIds = new Set<string>();
  const seenFens = new Set<string>();

  const handcraftedLessons = [
    ...RANK1_LESSONS,
    ...RANK2_LESSONS,
    ...RANK3_LESSONS,
    ...RANK4_LESSONS,
    ...RANK5_LESSONS,
  ];

  for (const lesson of handcraftedLessons) {
    for (const drill of lesson.drills) {
      assert.equal(seenIds.has(drill.id), false, `Duplicate drill id ${drill.id}`);
      seenIds.add(drill.id);

      assert.equal(
        seenFens.has(drill.fen),
        false,
        `Duplicate FEN in ${drill.id}: ${drill.fen}`
      );
      seenFens.add(drill.fen);

      const chess = new Chess(drill.fen);
      const board = chess.board().flat().filter(Boolean);
      const hasWhiteKing = board.some((p) => p?.type === 'k' && p.color === 'w');
      const hasBlackKing = board.some((p) => p?.type === 'k' && p.color === 'b');
      assert.equal(hasWhiteKing, true, `${drill.id} missing White King`);
      assert.equal(hasBlackKing, true, `${drill.id} missing Black King`);

      if (drill.dangerSquares) {
        for (const dsq of drill.dangerSquares) {
          assert.equal(
            chess.isAttacked(dsq, 'b'),
            true,
            `${drill.id} dangerSquare ${dsq} must be genuinely attacked by Black`
          );
        }
      }

      if (drill.goalType === 'multi_step' && drill.steps && drill.steps.length > 0) {
        let fen = drill.fen;
        for (let sIdx = 0; sIdx < drill.steps.length; sIdx++) {
          const step = drill.steps[sIdx];
          assert.ok(step.bestMoves.length > 0, `${drill.id} step ${sIdx} has no bestMoves`);
          const stepChess = new Chess(fen);
          const firstBest = step.bestMoves[0];
          const moving = stepChess.get(firstBest.from);
          assert.ok(moving, `${drill.id} step ${sIdx} has no piece on ${firstBest.from}`);
          if (moving.type === 'b') {
            assert.equal(
              squareColorParity(firstBest.from),
              squareColorParity(firstBest.to),
              `${drill.id} step ${sIdx} Bishop changed square color (${firstBest.from}->${firstBest.to})`
            );
          }

          if (step.suboptimalFeedback) {
            for (const [key, msg] of Object.entries(step.suboptimalFeedback)) {
              if (key.includes('-')) {
                const [movePart, promoPart] = key.split('=');
                const [from, to] = movePart.split('-') as [Square, Square];
                const subRes = evaluateAcademyDrillMove(
                  drill,
                  fen,
                  sIdx,
                  from,
                  to,
                  promoPart as 'q' | 'r' | 'b' | 'n' | undefined
                );
                assert.equal(
                  subRes.outcome,
                  'suboptimal',
                  `${drill.id} step ${sIdx} suboptimalFeedback ${key} should evaluate as suboptimal`
                );
                if (subRes.outcome === 'suboptimal') {
                  assert.equal(subRes.feedbackAr, msg);
                }
              }
            }
          }

          const res = evaluateAcademyDrillMove(
            drill,
            fen,
            sIdx,
            firstBest.from,
            firstBest.to,
            firstBest.promotion
          );
          assert.equal(
            res.outcome,
            'best',
            `${drill.id} step ${sIdx} bestMove ${firstBest.from}-${firstBest.to} failed evaluation`
          );
          if (res.outcome === 'best') {
            fen = res.opponentReply
              ? applyOpponentReply(res.afterPlayerFen, res.opponentReply)
              : res.afterPlayerFen;
          }
        }
      } else {
        assert.ok(drill.bestMoves.length > 0, `${drill.id} has no bestMoves`);
        for (const bm of drill.bestMoves) {
          const moving = chess.get(bm.from);
          assert.ok(moving, `${drill.id} has no piece on ${bm.from}`);
          if (moving.type === 'b') {
            assert.equal(
              squareColorParity(bm.from),
              squareColorParity(bm.to),
              `${drill.id} Bishop changed square color (${bm.from}->${bm.to})`
            );
          }

          const res = evaluateAcademyDrillMove(drill, drill.fen, 0, bm.from, bm.to, bm.promotion);
          assert.equal(
            res.outcome,
            'best',
            `${drill.id} bestMove ${bm.from}-${bm.to} failed evaluation on FEN ${drill.fen}`
          );
          if (drill.goalType === 'checkmate_in_1' && res.outcome === 'best') {
            const after = new Chess(res.afterPlayerFen);
            assert.equal(
              after.isCheckmate(),
              true,
              `${drill.id} checkmate_in_1 move ${bm.from}-${bm.to} did not deliver checkmate!`
            );
          }
        }
      }

      if (drill.suboptimalFeedback) {
        for (const [key, msg] of Object.entries(drill.suboptimalFeedback)) {
          if (key.includes('-')) {
            const [movePart, promoPart] = key.split('=');
            const [from, to] = movePart.split('-') as [Square, Square];
            const res = evaluateAcademyDrillMove(
              drill,
              drill.fen,
              0,
              from,
              to,
              promoPart as 'q' | 'r' | 'b' | 'n' | undefined
            );
            assert.equal(
              res.outcome,
              'suboptimal',
              `${drill.id} suboptimalFeedback key ${key} should evaluate as suboptimal`
            );
            if (res.outcome === 'suboptimal') {
              assert.equal(res.feedbackAr, msg);
            }
          }
        }
      }
    }
  }
});

test('Rank 3 special rules: Delivering Check, Escape/Block/Capture Check, Promotion Picker, and Castling (O-O & O-O-O)', () => {
  // Lesson 1: Delivering Check -> bestMove puts Black in check (not checkmate)
  for (const drill of RANK3_LESSONS[0].drills) {
    const bm = drill.bestMoves[0];
    const res = evaluateAcademyDrillMove(drill, drill.fen, 0, bm.from, bm.to);
    assert.equal(res.outcome, 'best');
    if (res.outcome === 'best') {
      const after = new Chess(res.afterPlayerFen);
      assert.equal(after.isCheck(), true, `${drill.id} must deliver check`);
      assert.equal(after.isCheckmate(), false, `${drill.id} should teach check, not mate`);
    }
  }

  // Lessons 2, 3, 4: White starts in check and stops check legally
  for (const lesson of [RANK3_LESSONS[1], RANK3_LESSONS[2], RANK3_LESSONS[3]]) {
    for (const drill of lesson.drills) {
      const start = new Chess(drill.fen);
      assert.equal(start.isCheck(), true, `${drill.id} must start with White King in check`);
    }
  }

  // Lesson 5: Pawn Promotion picker required on all 5 drills; d5 Queen causes stalemate, Rook wins
  for (const drill of RANK3_LESSONS[4].drills) {
    assert.equal(drill.requirePromotionPicker, true, `${drill.id} must enable promotion picker`);
  }
  const underPromo = RANK3_LESSONS[4].drills[4];
  const queenStale = evaluateAcademyDrillMove(underPromo, underPromo.fen, 0, 'f7', 'f8', 'q');
  assert.equal(queenStale.outcome, 'suboptimal');
  if (queenStale.outcome === 'suboptimal') {
    assert.equal(new Chess(queenStale.previewFen).isStalemate(), true);
  }
  const rookWin = evaluateAcademyDrillMove(underPromo, underPromo.fen, 0, 'f7', 'f8', 'r');
  assert.equal(rookWin.outcome, 'best');

  // Lesson 6: Castling includes both O-O (e1->g1) and O-O-O (e1->c1)
  const castlingTargets = RANK3_LESSONS[5].drills.map((d) => d.bestMoves[0].to);
  assert.ok(castlingTargets.includes('g1'), 'Rank 3 Lesson 6 must include Kingside castling (O-O)');
  assert.ok(castlingTargets.includes('c1'), 'Rank 3 Lesson 6 must include Queenside castling (O-O-O)');
});

test('Rank 4 Checkmates: All 30 drills are true Mate-in-1, Lesson 5 stalemate traps are true stalemate, and Lesson 6 has hints OFF', () => {
  for (const lesson of RANK4_LESSONS) {
    for (const drill of lesson.drills) {
      assert.equal(drill.goalType, 'checkmate_in_1', `${drill.id} must be checkmate_in_1`);
    }
  }

  // Lesson 5: Avoid Stalemate — every explicit trap key causes true chess.isStalemate()
  for (const drill of RANK4_LESSONS[4].drills) {
    const trapKeys = Object.keys(drill.suboptimalFeedback ?? {});
    assert.ok(trapKeys.length >= 1, `${drill.id} must include a stalemate trap`);
    const [from, to] = trapKeys[0].split('-') as [Square, Square];
    const res = evaluateAcademyDrillMove(drill, drill.fen, 0, from, to);
    assert.equal(res.outcome, 'suboptimal');
    if (res.outcome === 'suboptimal') {
      assert.equal(
        new Chess(res.previewFen).isStalemate(),
        true,
        `${drill.id} trap ${from}-${to} must be true stalemate`
      );
      assert.ok(res.feedbackAr.includes('تعادل'));
    }
  }

  // Lesson 6: Checkmate Mastery — hints OFF on all 5 drills
  for (const drill of RANK4_LESSONS[5].drills) {
    assert.equal(drill.disableHints, true, `${drill.id} must have hints OFF`);
    assert.equal(drill.showLegalDotsByDefault, false);
  }
});

test('Audit Ranks 3, 4, and 5: Every lesson has exactly 5 distinct, tactically safe drills with no hanging bestMoves', () => {
  const PIECE_VAL: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
  const auditedLessons = [...RANK3_LESSONS, ...RANK4_LESSONS, ...RANK5_LESSONS];
  assert.equal(auditedLessons.length, 18, 'Ranks 3-5 must contain exactly 18 lessons');

  for (const lesson of auditedLessons) {
    assert.equal(lesson.drills.length, 5, `${lesson.id} must have exactly 5 drills`);
    assert.equal(
      new Set(lesson.drills.map((d) => d.fen)).size,
      5,
      `${lesson.id} must have 5 distinct FENs`
    );
    assert.equal(
      new Set(lesson.drills.map((d) => d.titleAr)).size,
      5,
      `${lesson.id} must have 5 distinct Arabic drill titles`
    );

    for (const drill of lesson.drills) {
      assert.ok(drill.instructionAr.trim().length > 0, `${drill.id} must have Arabic instruction`);
      assert.ok(drill.bestMoves.length >= 1, `${drill.id} must have at least one bestMove`);

      for (const bm of drill.bestMoves) {
        const after = new Chess(drill.fen);
        const mv = after.move({ from: bm.from, to: bm.to, promotion: bm.promotion ?? 'q' });
        assert.ok(mv, `${drill.id} bestMove ${bm.from}-${bm.to} must be legal`);

        if (drill.goalType !== 'checkmate_in_1') {
          const landedPiece = after.get(bm.to);
          assert.ok(landedPiece, `${drill.id} must have landed piece at ${bm.to}`);
          const enemyCaptures = after.moves({ verbose: true }).filter((r) => r.to === bm.to);
          for (const cap of enemyCaptures) {
            const afterCap = new Chess(after.fen());
            afterCap.move(cap);
            const whiteRecap = afterCap.moves({ verbose: true }).filter((r) => r.to === bm.to);
            assert.ok(
              whiteRecap.length > 0,
              `${drill.id} bestMove ${bm.from}-${bm.to} must not hang piece to ${cap.piece}${cap.from}x${bm.to}`
            );
            assert.ok(
              PIECE_VAL[cap.piece] >= PIECE_VAL[landedPiece.type],
              `${drill.id} bestMove ${bm.from}-${bm.to} must not lose material to ${cap.piece}${cap.from}x${bm.to}`
            );
          }
        }
      }

      if (drill.suboptimalFeedback) {
        for (const [key, msg] of Object.entries(drill.suboptimalFeedback)) {
          const [movePart, promoPart] = key.split('=');
          const [from, to] = movePart.split('-') as [Square, Square];
          const afterSub = new Chess(drill.fen);
          const mv = afterSub.move({
            from,
            to,
            promotion: (promoPart as 'q' | 'r' | 'b' | 'n' | undefined) ?? 'q',
          });
          assert.ok(mv, `${drill.id} suboptimalFeedback key ${key} must be legal`);
          if (msg.includes('تعادل')) {
            assert.equal(
              afterSub.isStalemate(),
              true,
              `${drill.id} suboptimalFeedback ${key} mentions stalemate so it must be true stalemate`
            );
          }
        }
      }
    }
  }
});

test('Rank 6 Procedural Drill Generator creates fresh, non-repeating, BFS & chess.js validated 5-drill sessions across all modes', () => {
  const pieces: PieceSymbol[] = ['r', 'b', 'q', 'k', 'n', 'p'];
  for (const piece of pieces) {
    const s1 = generateProceduralSession({ mode: 'star_hunt', seed: 10, count: 5, selectedPiece: piece });
    const s2 = generateProceduralSession({ mode: 'star_hunt', seed: 11, count: 5, selectedPiece: piece });
    assert.equal(s1.length, 5, `star_hunt (${piece}) must produce 5 drills`);
    assert.equal(new Set(s1.map((d) => d.fen)).size, 5, `star_hunt (${piece}) drills must be unique`);
    assert.notDeepEqual(
      s1.map((d) => d.fen),
      s2.map((d) => d.fen),
      `star_hunt (${piece}) must generate fresh positions on new seeds`
    );
    for (const d of [...s1, ...s2]) {
      assert.equal(validateProceduralDrill(d), true, `${d.id} failed procedural validator`);
    }
  }

  for (const mode of ['best_value', 'escape_check', 'hungry_knight', 'mixed_all'] as const) {
    const s1 = generateProceduralSession({ mode, seed: 21, count: 5 });
    const s2 = generateProceduralSession({ mode, seed: 22, count: 5 });
    assert.equal(s1.length, 5, `${mode} must produce 5 drills`);
    assert.equal(new Set(s1.map((d) => d.fen)).size, 5, `${mode} drills must be non-repeating`);
    assert.notDeepEqual(
      s1.map((d) => d.fen),
      s2.map((d) => d.fen),
      `${mode} must vary across seeds`
    );
    for (const d of [...s1, ...s2]) {
      assert.equal(validateProceduralDrill(d), true, `${d.id} failed procedural validator`);
      if (mode === 'escape_check') {
        assert.equal(new Chess(d.fen).isCheck(), true, `${d.id} must start in check`);
      }
      if (mode === 'hungry_knight') {
        assert.equal(d.goalType, 'multi_step', `${d.id} must be a 2-jump multi_step drill`);
        assert.equal(d.steps?.length, 2);
      }
    }
  }
});

test('Academy lesson progression unlocks sequentially and respects unlockAllLevels', () => {
  const progress = createInitialProgress();
  assert.equal(isAcademyLessonUnlocked(ALL_ACADEMY_LESSONS[0], progress, false), true);
  assert.equal(isAcademyLessonUnlocked(ALL_ACADEMY_LESSONS[1], progress, false), false);
  assert.equal(isAcademyLessonUnlocked(ALL_ACADEMY_LESSONS[1], progress, true), true);

  progress.learnLevels[ALL_ACADEMY_LESSONS[0].id] = {
    completed: true,
    stars: 3,
    bestAttempts: 5,
  };
  assert.equal(isAcademyLessonUnlocked(ALL_ACADEMY_LESSONS[1], progress, false), true);
});

test('Static Arabic audio manifest has vocalized entries and every drill in Ranks 1-6 maps to a valid audioKey', () => {
  assert.ok(ALL_AUDIO_ENTRIES.length >= 32, 'Manifest should contain at least 32 voice clips');
  const tashkeelRegex = /[\u064B-\u0652]/;
  for (const entry of ALL_AUDIO_ENTRIES) {
    assert.ok(
      tashkeelRegex.test(entry.textArVocalized),
      `Audio entry ${entry.key} must include Arabic Tashkeel vocalization`
    );
  }

  // Every handcrafted drill in Ranks 1-5 must have a valid audioKey
  for (const lesson of [
    ...RANK1_LESSONS,
    ...RANK2_LESSONS,
    ...RANK3_LESSONS,
    ...RANK4_LESSONS,
    ...RANK5_LESSONS,
  ]) {
    for (const drill of lesson.drills) {
      assert.ok(drill.audioKey, `${drill.id} must have an audioKey`);
      assert.ok(
        drill.audioKey && drill.audioKey in AUDIO_MANIFEST,
        `${drill.id} audioKey '${drill.audioKey}' must exist in AUDIO_MANIFEST`
      );
    }
  }

  // Every Rank 6 procedural template must emit a valid audioKey
  for (const mode of ['star_hunt', 'best_value', 'escape_check', 'hungry_knight', 'mixed_all'] as const) {
    const drills = generateProceduralSession({ mode, seed: 77, count: 5, selectedPiece: 'b' });
    for (const drill of drills) {
      assert.ok(drill.audioKey, `Procedural drill ${drill.id} must have an audioKey`);
      assert.ok(
        drill.audioKey && drill.audioKey in AUDIO_MANIFEST,
        `Procedural drill ${drill.id} audioKey '${drill.audioKey}' must exist in AUDIO_MANIFEST`
      );
    }
  }
});
