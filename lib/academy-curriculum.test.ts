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
  RANK_BOSS_LESSONS,
} from '../src/data/curriculum';
import {
  generateProceduralSession,
  squareColorParity,
  validateProceduralDrill,
} from '../src/engine/proceduralDrills';
import {
  ALL_AUDIO_ENTRIES,
  AUDIO_MANIFEST,
  getLessonDemoAudioKey,
} from '../src/data/audioManifest';
import {
  applyOpponentReply,
  evaluateAcademyDrillMove,
  isAcademyLessonUnlocked,
} from './academy-evaluator';
import { createInitialProgress } from './telemetry';

test('Full Academy has 6 Progression Ranks (7 nodes each = 42 total), 300 expanded drills across Ranks 1-5, and 6 Boss Challenges (48 Boss stages)', () => {
  assert.equal(ACADEMY_RANKS.length, 6);
  for (const rank of ACADEMY_RANKS) {
    assert.equal(rank.lessons.length, 7, `Rank ${rank.id} must have 6 lessons + 1 Boss Challenge`);
    const bossNode = rank.lessons[6];
    assert.equal(bossNode.order, 7, `Rank ${rank.id} 7th node must have order 7`);
    assert.equal(bossNode.isBoss, true, `Rank ${rank.id} 7th node must be a Boss Challenge`);
    assert.equal(bossNode.bossHearts, 3, `Rank ${rank.id} Boss must have 3 hearts`);
    assert.equal(bossNode.drills.length, 8, `Rank ${rank.id} Boss must have 8 stages`);
    for (const bd of bossNode.drills) {
      assert.equal(bd.disableHints, true, `Boss drill ${bd.id} must have hints OFF`);
      assert.equal(bd.showLegalDotsByDefault, false, `Boss drill ${bd.id} must hide legal dots`);
    }
  }
  assert.equal(ALL_ACADEMY_LESSONS.length, 42);

  const expandedRanks = [
    RANK1_LESSONS,
    RANK2_LESSONS,
    RANK3_LESSONS,
    RANK4_LESSONS,
    RANK5_LESSONS,
  ];
  let totalDrills = 0;
  for (const lessons of expandedRanks) {
    assert.equal(lessons.length, 6);
    for (const lesson of lessons) {
      assert.equal(lesson.drills.length, 10, `${lesson.id} must have exactly 10 progressive drills`);
      assert.ok(!lesson.isStub, `${lesson.id} must not be a stub`);
      assert.ok(
        lesson.introDemoCaptionAr && lesson.introDemoCaptionAr.trim().length > 0,
        `${lesson.id} must have an Intro Demo caption`
      );
      totalDrills += lesson.drills.length;
    }
  }
  assert.equal(totalDrills, 300, 'Ranks 1-5 must contain exactly 300 progressive drills');
});

test('Rank 1 & Rank 2 Stages 8-10 include verified Multi-Move Path Drills (2 to 4 sequential moves)', () => {
  for (const lesson of [...RANK1_LESSONS, ...RANK2_LESSONS]) {
    const lateStages = lesson.drills.slice(7, 10);
    assert.equal(lateStages.length, 3, `${lesson.id} must have Stages 8-10`);
    const multiCount = lateStages.filter(
      (d) => d.goalType === 'multi_step' && d.steps && d.steps.length >= 2 && d.steps.length <= 4
    ).length;
    assert.ok(
      multiCount >= 2,
      `${lesson.id} Stages 8-10 should include multi-move path drills (got ${multiCount})`
    );
  }
});

test('All 300 regular drills + 48 Boss stages have zero duplicate IDs, unique regular FENs, legal 8x8 positions, same-color Bishops, and valid moves', () => {
  const seenIds = new Set<string>();
  const seenRegularFens = new Set<string>();

  const regularLessons = [
    ...RANK1_LESSONS,
    ...RANK2_LESSONS,
    ...RANK3_LESSONS,
    ...RANK4_LESSONS,
    ...RANK5_LESSONS,
  ];
  const bossLessons = Object.values(RANK_BOSS_LESSONS);

  const verifyLessonDrills = (lesson: (typeof regularLessons)[number], checkUniqueFen: boolean) => {
    for (const drill of lesson.drills) {
      assert.equal(seenIds.has(drill.id), false, `Duplicate drill id ${drill.id}`);
      seenIds.add(drill.id);

      if (checkUniqueFen) {
        assert.equal(
          seenRegularFens.has(drill.fen),
          false,
          `Duplicate FEN in ${drill.id}: ${drill.fen}`
        );
        seenRegularFens.add(drill.fen);
      }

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
  };

  for (const lesson of regularLessons) {
    verifyLessonDrills(lesson, true);
  }
  for (const boss of bossLessons) {
    verifyLessonDrills(boss, false);
  }
});

test('Rank 3 special rules hold across all 10 stages per lesson (Check, Escape/Block/Capture, Promotion Picker, Castling O-O & O-O-O)', () => {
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

  for (const lesson of [RANK3_LESSONS[1], RANK3_LESSONS[2], RANK3_LESSONS[3]]) {
    for (const drill of lesson.drills) {
      const start = new Chess(drill.fen);
      assert.equal(start.isCheck(), true, `${drill.id} must start with White King in check`);
    }
  }

  for (const drill of RANK3_LESSONS[4].drills) {
    assert.equal(drill.requirePromotionPicker, true, `${drill.id} must enable promotion picker`);
  }

  const castlingTargets = RANK3_LESSONS[5].drills.map((d) => d.bestMoves[0].to);
  assert.ok(castlingTargets.includes('g1'), 'Rank 3 Lesson 6 must include Kingside castling (O-O)');
  assert.ok(castlingTargets.includes('c1'), 'Rank 3 Lesson 6 must include Queenside castling (O-O-O)');
  assert.equal(RANK3_LESSONS[5].drills.length, 10);
});

test('Rank 4 Checkmates: All 60 drills are true Mate-in-1, Lesson 5 stalemate traps are true stalemate, and Lesson 6 has hints OFF', () => {
  for (const lesson of RANK4_LESSONS) {
    assert.equal(lesson.drills.length, 10);
    for (const drill of lesson.drills) {
      assert.equal(drill.goalType, 'checkmate_in_1', `${drill.id} must be checkmate_in_1`);
    }
  }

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

  for (const drill of RANK4_LESSONS[5].drills) {
    assert.equal(drill.disableHints, true, `${drill.id} must have hints OFF`);
    assert.equal(drill.showLegalDotsByDefault, false);
  }
});

test('Audit Ranks 3, 4, and 5: Every lesson has 10 distinct, tactically safe drills with no hanging bestMoves', () => {
  const PIECE_VAL: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
  const auditedLessons = [...RANK3_LESSONS, ...RANK4_LESSONS, ...RANK5_LESSONS];
  assert.equal(auditedLessons.length, 18, 'Ranks 3-5 must contain 18 lessons');

  for (const lesson of auditedLessons) {
    assert.equal(lesson.drills.length, 10, `${lesson.id} must have 10 drills`);
    assert.equal(
      new Set(lesson.drills.map((d) => d.fen)).size,
      10,
      `${lesson.id} must have 10 distinct FENs`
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
    assert.notDeepEqual(s1.map((d) => d.fen), s2.map((d) => d.fen));
    for (const d of [...s1, ...s2]) {
      assert.equal(validateProceduralDrill(d), true, `${d.id} failed procedural validator`);
    }
  }

  for (const mode of ['best_value', 'escape_check', 'hungry_knight', 'mixed_all'] as const) {
    const s1 = generateProceduralSession({ mode, seed: 21, count: 5 });
    const s2 = generateProceduralSession({ mode, seed: 22, count: 5 });
    assert.equal(s1.length, 5);
    assert.equal(new Set(s1.map((d) => d.fen)).size, 5);
    assert.notDeepEqual(s1.map((d) => d.fen), s2.map((d) => d.fen));
    for (const d of [...s1, ...s2]) {
      assert.equal(validateProceduralDrill(d), true, `${d.id} failed procedural validator`);
    }
  }
});

test('Academy progression unlocks Rank Boss after Lesson 6 and next Rank after clearing Rank Boss', () => {
  const progress = createInitialProgress();
  assert.equal(isAcademyLessonUnlocked(ALL_ACADEMY_LESSONS[0], progress, false), true);
  assert.equal(isAcademyLessonUnlocked(ALL_ACADEMY_LESSONS[1], progress, false), false);
  assert.equal(isAcademyLessonUnlocked(RANK_BOSS_LESSONS[1], progress, false), false);
  assert.equal(isAcademyLessonUnlocked(RANK_BOSS_LESSONS[1], progress, true), true);

  // Clearing Rank 1 Lesson 6 unlocks Rank 1 Boss
  progress.learnLevels['r1-l6'] = { completed: true, stars: 3, bestAttempts: 1 };
  assert.equal(isAcademyLessonUnlocked(RANK_BOSS_LESSONS[1], progress, false), true);
  // Rank 2 Lesson 1 stays locked until Rank 1 Boss is cleared!
  assert.equal(isAcademyLessonUnlocked(RANK2_LESSONS[0], progress, false), false);

  progress.learnLevels['r1-boss'] = { completed: true, stars: 3, bestAttempts: 1 };
  assert.equal(isAcademyLessonUnlocked(RANK2_LESSONS[0], progress, false), true);
});

test('Static Arabic audio manifest has 125 vocalized entries (30 demos, 8 mini-games, 19 story clips, SRS/focused, Mix/Bodyguard, granular drills) and every drill across all 42 Academy nodes maps to a valid audioKey', () => {
  assert.equal(ALL_AUDIO_ENTRIES.length, 125, 'Manifest must contain exactly 125 voice clips');
  const demoEntries = ALL_AUDIO_ENTRIES.filter((e) => e.category === 'demo');
  assert.equal(demoEntries.length, 30, 'Manifest must contain 30 Lesson Intro Demo clips');
  const miniGameEntries = ALL_AUDIO_ENTRIES.filter((e) => e.category === 'minigame');
  assert.equal(miniGameEntries.length, 8, 'Manifest must contain 8 Mini-Game Intro clips');
  const storyEntries = ALL_AUDIO_ENTRIES.filter((e) => e.category === 'story');
  assert.equal(storyEntries.length, 19, 'Manifest must contain 19 Interactive Piece Story clips');

  const tashkeelRegex = /[\u064B-\u0652]/g;
  const arabicLetterRegex = /[\u0621-\u064A]/g;
  const stripDiacritics = (s: string) => s.replace(/[\u064B-\u065F]/g, '');

  for (const entry of ALL_AUDIO_ENTRIES) {
    const text = entry.textArVocalized;
    const letters = text.match(arabicLetterRegex) ?? [];
    const marks = text.match(tashkeelRegex) ?? [];
    assert.ok(
      marks.length > 0,
      `Audio entry ${entry.key} must include Arabic Tashkeel vocalization`
    );
    const ratio = marks.length / Math.max(1, letters.length);
    assert.ok(
      ratio >= 0.55,
      `Audio entry ${entry.key} must be fully vocalized (Tashkeel ratio ${ratio.toFixed(2)} < 0.55): ${text}`
    );

    // Every mention of أنس must be explicitly vocalized as أَنَسْ
    if (stripDiacritics(text).includes('أنس')) {
      assert.ok(
        text.includes('أَنَسْ'),
        `Audio entry ${entry.key} must vocalize the child's name explicitly as أَنَسْ: ${text}`
      );
    }

    // Smooth cadence: zero mid-sentence exclamation marks, max one internal pause
    const withoutFinalPunct = text.replace(/[.!؟]$/, '');
    assert.equal(
      withoutFinalPunct.includes('!'),
      false,
      `Audio entry ${entry.key} must not contain mid-sentence exclamation marks: ${text}`
    );
    const internalPauses = (withoutFinalPunct.match(/[،؛؟]/g) ?? []).length;
    assert.ok(
      internalPauses <= 1,
      `Audio entry ${entry.key} has too many internal pauses (${internalPauses}): ${text}`
    );
  }

  // Every Rank 1–5 lesson maps to its exact demo_rX_lY clip
  for (let r = 1; r <= 5; r++) {
    for (let l = 1; l <= 6; l++) {
      const expected = `demo_r${r}_l${l}`;
      assert.equal(getLessonDemoAudioKey(`r${r}-l${l}`), expected);
      assert.ok(expected in AUDIO_MANIFEST, `${expected} must exist in AUDIO_MANIFEST`);
    }
  }

  // Granular drill keys wired to exact drills
  assert.equal(RANK1_LESSONS[0].drills[1].audioKey, 'rook_blocked_path');
  assert.equal(RANK1_LESSONS[1].drills[0].audioKey, 'bishop_same_color');
  assert.equal(RANK1_LESSONS[4].drills[1].audioKey, 'pawn_double_step');
  assert.equal(RANK1_LESSONS[5].drills[1].audioKey, 'knight_jump_over');
  assert.equal(RANK5_LESSONS[3].drills[0].audioKey, 'tactic_pin_skewer');
  assert.equal(RANK5_LESSONS[4].drills[0].audioKey, 'tactic_pin_skewer');

  for (const lesson of ALL_ACADEMY_LESSONS) {
    for (const drill of lesson.drills) {
      assert.ok(drill.audioKey, `${drill.id} must have an audioKey`);
      assert.ok(
        drill.audioKey && drill.audioKey in AUDIO_MANIFEST,
        `${drill.id} audioKey '${drill.audioKey}' must exist in AUDIO_MANIFEST`
      );
    }
  }
});
