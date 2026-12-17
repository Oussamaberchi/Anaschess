import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import {
  ALL_AUDIO_ENTRIES,
  AUDIO_MANIFEST,
  type AudioKey,
} from '../data/audioManifest';
import {
  MIX_NEUTRAL_PROMPT_AR,
  MIX_SESSION_SIZE,
  buildMixModeSession,
  getMixModeAccess,
} from './mixModeEngine';
import {
  computeBodyguardEnemyAttackMap,
  evaluateBodyguardMove,
  generateBodyguardPuzzle,
  getSquaresAttackedByPiece,
  type BodyguardLevel,
} from './bodyguardGame';
import { coordKey } from './safeSquaresGame';

const NEW_DEDUCTION_AUDIO_KEYS: AudioKey[] = [
  'mix_mode_intro',
  'mix_neutral_prompt',
  'mix_complete',
  'minigame_bodyguard_intro',
  'bodyguard_success',
  'bodyguard_retry',
];

test('Audio manifest registers all 6 Master Deduction Pack vocalized voice keys (125 total)', () => {
  assert.equal(ALL_AUDIO_ENTRIES.length, 125);
  const tashkeelRegex = /[\u064B-\u0652]/g;

  for (const key of NEW_DEDUCTION_AUDIO_KEYS) {
    const entry = AUDIO_MANIFEST[key];
    assert.ok(entry, `Missing audioManifest entry: ${key}`);
    assert.ok(
      entry.textArVocalized.includes('أَنَسْ'),
      `${key} must explicitly vocalize أَنَسْ with Sukun`
    );
    const diacriticCount = (entry.textArVocalized.match(tashkeelRegex) ?? []).length;
    assert.ok(
      diacriticCount >= 8,
      `${key} must have full Arabic Tashkeel (found ${diacriticCount})`
    );
    // No mid-sentence exclamation marks
    const exclamations = entry.textArVocalized.split('!').length - 1;
    assert.ok(
      exclamations <= 1 &&
        (exclamations === 0 || entry.textArVocalized.trim().endsWith('!')),
      `${key} must not have mid-sentence exclamation marks`
    );
  }
});

test('Mix Mode unlock gating: locked initially, unlocks per completed Rank, or all 5 Ranks when Unlock All is ON', () => {
  const locked = getMixModeAccess({}, false);
  assert.equal(locked.isUnlocked, false);
  assert.deepEqual(locked.unlockedRanks, []);

  const rank1BossDone = getMixModeAccess({ 'r1-boss': { completed: true } }, false);
  assert.equal(rank1BossDone.isUnlocked, true);
  assert.deepEqual(rank1BossDone.unlockedRanks, [1]);

  const ranks2And4 = getMixModeAccess(
    {
      'r2-boss': { completed: true },
      'r4-boss': { completed: true },
    },
    false
  );
  assert.equal(ranks2And4.isUnlocked, true);
  assert.deepEqual(ranks2And4.unlockedRanks, [2, 4]);

  const unlockAll = getMixModeAccess({}, true);
  assert.equal(unlockAll.isUnlocked, true);
  assert.deepEqual(unlockAll.unlockedRanks, [1, 2, 3, 4, 5]);
});

test('Mix Mode builds an 8-drill Zero-Spoiler interleaved session with Hints OFF and post-solve skill reveals', () => {
  const session = buildMixModeSession({
    unlockedRanks: [1, 2, 3, 4, 5],
    seed: 2026,
  });

  assert.equal(session.lesson.titleAr, 'التحدي المختلط');
  assert.equal(session.lesson.drills.length, MIX_SESSION_SIZE);
  assert.ok(
    session.categoriesIncluded.length >= 4,
    `Expected >= 4 interleaved tactical categories, got ${session.categoriesIncluded.join(', ')}`
  );

  const uniqueIds = new Set<string>();
  for (const drill of session.lesson.drills) {
    assert.ok(!uniqueIds.has(drill.id), `Duplicate drill ID in Mix Mode: ${drill.id}`);
    uniqueIds.add(drill.id);

    // Zero-spoiler invariants
    assert.equal(drill.titleAr, 'التحدي المختلط');
    assert.equal(drill.instructionAr, MIX_NEUTRAL_PROMPT_AR);
    assert.equal(drill.audioKey, 'mix_neutral_prompt');
    assert.equal(drill.disableHints, true);
    assert.equal(drill.showLegalDotsByDefault, false);
    assert.equal(drill.goalSquares, undefined);

    // Valid chess position & reveal metadata
    const chess = new Chess(drill.fen);
    assert.ok(chess.moves().length > 0, `Mix drill ${drill.id} must have legal moves`);
    const reveal = session.revealByDrillId[drill.id];
    assert.ok(reveal, `Missing reveal metadata for ${drill.id}`);
    assert.ok(reveal.badgeAr.length >= 4);
    assert.ok(reveal.praiseAr.includes('أَنَسْ'));
  }
});

test('Bodyguard engine: 30 generated puzzles across Levels 1-3 (6x6 & 8x8) are 100% mathematically safe and solvable', () => {
  const levels: BodyguardLevel[] = [1, 2, 3];

  for (const level of levels) {
    for (let round = 0; round < 10; round++) {
      const puzzle = generateBodyguardPuzzle(level, round, 131);
      assert.equal(puzzle.boardSize, level === 3 ? 8 : 6);
      assert.ok(
        puzzle.validDefenseKeys.length >= 1,
        `Level ${level} round ${round} must have >= 1 valid defending square`
      );

      const allInitial = [puzzle.friend, puzzle.bodyguard, ...puzzle.enemies];
      const occupied = new Set(allInitial.map((p) => coordKey(p.r, p.c)));
      assert.equal(occupied.size, allInitial.length, 'All pieces must sit on distinct squares');

      const friendKey = coordKey(puzzle.friend.r, puzzle.friend.c);

      // 1. Primary attacker must directly attack endangered friend
      const e0Attacks = getSquaresAttackedByPiece(puzzle.boardSize, puzzle.enemies[0], occupied);
      assert.ok(
        e0Attacks.some((sq) => coordKey(sq.r, sq.c) === friendKey),
        `Enemy 0 must directly attack friend in ${puzzle.id}`
      );

      // 2. Bodyguard must NOT already defend friend at start
      const initDef = getSquaresAttackedByPiece(puzzle.boardSize, puzzle.bodyguard, occupied);
      assert.equal(
        initDef.some((sq) => coordKey(sq.r, sq.c) === friendKey),
        false,
        `Bodyguard must not start already defending friend in ${puzzle.id}`
      );

      // 3. Every validDefenseKey must pass evaluateBodyguardMove with outcome === 'success'
      //    AND be completely unattacked by ALL enemies after moving
      for (const validKey of puzzle.validDefenseKeys) {
        const [rStr, cStr] = validKey.split(',');
        const dest = { r: Number(rStr), c: Number(cStr) };
        const evalRes = evaluateBodyguardMove(puzzle, dest);
        assert.equal(evalRes.outcome, 'success', `${puzzle.id} valid square ${validKey} failed`);

        const movedBg = { ...puzzle.bodyguard, r: dest.r, c: dest.c };
        const updatedPieces = [puzzle.friend, movedBg, ...puzzle.enemies];
        const enemyMapAfter = computeBodyguardEnemyAttackMap(
          puzzle.boardSize,
          puzzle.enemies,
          updatedPieces
        );
        assert.equal(
          enemyMapAfter[validKey]?.length ?? 0,
          0,
          `${puzzle.id} valid square ${validKey} must be safe from all enemies`
        );
      }
    }
  }
});
