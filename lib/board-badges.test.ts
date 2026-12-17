import test from 'node:test';
import assert from 'node:assert/strict';
import { computeSolveBadges } from './board-badges';
import { ALL_ACADEMY_LESSONS } from '../src/data/curriculum';
import { AUDIO_MANIFEST } from '../src/data/audioManifest';
import { CURRICULUM_PUZZLES } from './curriculum';
import { LEARN_STAGES } from './learn-curriculum';
import { MATCH_MODES } from './chess-bot';
import { PIECE_STORIES } from './piece-stories';

test('computeSolveBadges assigns check, crown, and mate on checkmate position', () => {
  // After Qa7-e7# with White King on e6 and Black King on e8
  const mateFen = '4k3/4Q3/4K3/8/8/8/8/8 b - - 1 1';
  const badges = computeSolveBadges(mateFen, 'e7', 'w');
  assert.equal(badges.e7, 'check');
  assert.equal(badges.e6, 'crown');
  assert.equal(badges.e8, 'mate');
});

test('computeSolveBadges assigns check and crown (no mate) on non-mate drill solve', () => {
  const normalFen = '4k3/8/8/8/7R/8/8/4K3 b - - 1 1';
  const badges = computeSolveBadges(normalFen, 'h4', 'w');
  assert.equal(badges.h4, 'check');
  assert.equal(badges.e1, 'crown');
  assert.equal(badges.e8, undefined);
});

test('computeSolveBadges handles King move wins without duplicating crown on moved King', () => {
  const kingMoveFen = '4k3/8/8/8/8/8/4K3/8 b - - 1 1';
  const badges = computeSolveBadges(kingMoveFen, 'e2', 'w');
  assert.equal(badges.e2, 'check');
  assert.equal(Object.keys(badges).length, 1);
});

test('global Arabic terminology uses masculine الوزير and حِصَارُ الوَزِير with zero forbidden phrases', () => {
  const forbidden = /وزيرة|وَزِيرَة|وزيرتين|وزيرتك|قبلة|قُبْلَ|البطلة الخارقة|جولة الملكة/;

  for (const lesson of ALL_ACADEMY_LESSONS) {
    assert.ok(!forbidden.test(lesson.titleAr), `Lesson title forbidden: ${lesson.id}`);
    assert.ok(!forbidden.test(lesson.subtitleAr), `Lesson subtitle forbidden: ${lesson.id}`);
    if (lesson.introDemoCaptionAr) {
      assert.ok(!forbidden.test(lesson.introDemoCaptionAr), `Demo caption forbidden: ${lesson.id}`);
    }
    for (const drill of lesson.drills) {
      assert.ok(!forbidden.test(drill.titleAr), `Drill title forbidden: ${drill.id}`);
      assert.ok(!forbidden.test(drill.instructionAr), `Drill instruction forbidden: ${drill.id}`);
      if (drill.hintAr) {
        assert.ok(!forbidden.test(drill.hintAr), `Drill hint forbidden: ${drill.id}`);
      }
      if (drill.defaultSuboptimalAr) {
        assert.ok(!forbidden.test(drill.defaultSuboptimalAr), `Drill suboptimal forbidden: ${drill.id}`);
      }
    }
  }

  for (const puzzle of CURRICULUM_PUZZLES) {
    assert.ok(!forbidden.test(puzzle.titleAr), `Puzzle title forbidden: ${puzzle.id}`);
    assert.ok(!forbidden.test(puzzle.goalAr), `Puzzle goal forbidden: ${puzzle.id}`);
    assert.ok(!forbidden.test(puzzle.hintAr), `Puzzle hint forbidden: ${puzzle.id}`);
  }

  for (const stage of LEARN_STAGES) {
    assert.ok(!forbidden.test(stage.titleAr), `Stage title forbidden: ${stage.id}`);
    assert.ok(!forbidden.test(stage.instructionAr), `Stage instruction forbidden: ${stage.id}`);
    assert.ok(!forbidden.test(stage.hintAr), `Stage hint forbidden: ${stage.id}`);
  }

  for (const mode of MATCH_MODES) {
    assert.ok(!forbidden.test(mode.titleAr), `Match mode title forbidden: ${mode.id}`);
    assert.ok(!forbidden.test(mode.subtitleAr), `Match mode subtitle forbidden: ${mode.id}`);
  }

  for (const story of Object.values(PIECE_STORIES)) {
    assert.ok(!forbidden.test(story.nameAr), `Story name forbidden: ${story.piece}`);
    assert.ok(!forbidden.test(story.nicknameAr), `Story nickname forbidden: ${story.piece}`);
    assert.ok(!forbidden.test(story.shortRuleAr), `Story shortRule forbidden: ${story.piece}`);
  }

  for (const clip of Object.values(AUDIO_MANIFEST)) {
    assert.ok(!forbidden.test(clip.textArVocalized), `Audio clip forbidden: ${clip.key}`);
  }

  const r4l1 = ALL_ACADEMY_LESSONS.find((l) => l.id === 'r4-l1');
  assert.ok(r4l1);
  assert.equal(r4l1.titleAr, 'حِصَارُ الوَزِير');
});
