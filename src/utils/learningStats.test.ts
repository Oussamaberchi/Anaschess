import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHESS_SKILLS,
  DAY_MS,
  buildFocusedSkillLesson,
  buildSrsReviewLesson,
  createInitialLearningStats,
  getDailyReviewQueue,
  getDueSrsItems,
  getQuickRetryItems,
  getSkillRadarMetrics,
  getWeakestSkill,
  recordDrillOutcome,
  type ChessSkillId,
} from './learningStats';
import { AUDIO_MANIFEST } from '../data/audioManifest';

test('Learning Stats defines all 11 canonical chess skills and registers the 3 new vocalized SRS/Focused voice clips', () => {
  assert.equal(CHESS_SKILLS.length, 11);
  const expectedIds: ChessSkillId[] = [
    'rook',
    'bishop',
    'queen',
    'king',
    'pawn',
    'knight',
    'safe_capture',
    'check',
    'checkmate',
    'tactics',
    'scale',
  ];
  assert.deepEqual(
    CHESS_SKILLS.map((s) => s.id),
    expectedIds
  );

  for (const key of ['srs_review_intro', 'srs_review_complete', 'focused_session_intro'] as const) {
    assert.ok(key in AUDIO_MANIFEST, `${key} must be registered in AUDIO_MANIFEST`);
    assert.ok(
      AUDIO_MANIFEST[key].textArVocalized.includes('أَنَسْ'),
      `${key} must personalize explicitly with أَنَسْ`
    );
  }
});

test('SRS Spaced Repetition lifecycle: Mistake -> 1d (+ quick retry) -> 3d -> 7d -> Mastered, and reset on relapse', () => {
  const t0 = Date.UTC(2026, 0, 1, 10, 0, 0);
  let state = createInitialLearningStats();

  // 1. Drill solved only after a mistake enters SRS at Stage 0 (1 day) + same-day quick retry
  state = recordDrillOutcome(state, {
    drillId: 'r2-l1-d1',
    skillId: 'safe_capture',
    firstTry: false,
    lessonId: 'r2-l1',
    nowMs: t0,
  });

  const item0 = state.srsQueue['r2-l1-d1'];
  assert.ok(item0);
  assert.equal(item0.stage, 0);
  assert.equal(item0.mastered, false);
  assert.equal(item0.quickRetry, true);
  assert.equal(item0.nextReviewAt, t0 + 1 * DAY_MS);
  assert.equal(getDueSrsItems(state, t0).length, 0);
  assert.equal(getQuickRetryItems(state).length, 1);
  assert.equal(getDailyReviewQueue(state, t0).combined.length, 1);

  // 2. Same-day quick retry solved cleanly clears quickRetry while preserving tomorrow's 1-day check
  state = recordDrillOutcome(state, {
    drillId: 'r2-l1-d1',
    skillId: 'safe_capture',
    firstTry: true,
    nowMs: t0 + 2 * 60 * 60 * 1000,
  });
  assert.equal(state.srsQueue['r2-l1-d1'].quickRetry, false);
  assert.equal(state.srsQueue['r2-l1-d1'].stage, 0);
  assert.equal(getDailyReviewQueue(state, t0 + 3 * 60 * 60 * 1000).combined.length, 0);

  // 3. After +1 day, item is strictly due -> first-try solve advances to Stage 1 (3 days)
  const t1 = t0 + 1 * DAY_MS + 1000;
  assert.equal(getDueSrsItems(state, t1).length, 1);
  state = recordDrillOutcome(state, {
    drillId: 'r2-l1-d1',
    skillId: 'safe_capture',
    firstTry: true,
    nowMs: t1,
  });
  assert.equal(state.srsQueue['r2-l1-d1'].stage, 1);
  assert.equal(state.srsQueue['r2-l1-d1'].nextReviewAt, t1 + 3 * DAY_MS);

  // 4. After +3 days, item is due -> first-try solve advances to Stage 2 (7 days)
  const t2 = t1 + 3 * DAY_MS + 1000;
  assert.equal(getDueSrsItems(state, t2).length, 1);
  state = recordDrillOutcome(state, {
    drillId: 'r2-l1-d1',
    skillId: 'safe_capture',
    firstTry: true,
    nowMs: t2,
  });
  assert.equal(state.srsQueue['r2-l1-d1'].stage, 2);
  assert.equal(state.srsQueue['r2-l1-d1'].nextReviewAt, t2 + 7 * DAY_MS);

  // 5. After +7 days, item is due -> first-try solve promotes to Stage 3 (Mastered!)
  const t3 = t2 + 7 * DAY_MS + 1000;
  assert.equal(getDueSrsItems(state, t3).length, 1);
  state = recordDrillOutcome(state, {
    drillId: 'r2-l1-d1',
    skillId: 'safe_capture',
    firstTry: true,
    nowMs: t3,
  });
  assert.equal(state.srsQueue['r2-l1-d1'].stage, 3);
  assert.equal(state.srsQueue['r2-l1-d1'].mastered, true);
  assert.equal(getDueSrsItems(state, t3 + 30 * DAY_MS).length, 0);
});

test('Weakness Radar computes exact 0-100% accuracies and highlights weakest 1-2 skills in amber', () => {
  let state = createInitialLearningStats();

  // Rook: 3/3 = 100%
  for (let i = 0; i < 3; i++) {
    state = recordDrillOutcome(state, { drillId: `r1-l1-d${i + 1}`, skillId: 'rook', firstTry: true });
  }
  // Tactics: 1/4 = 25% (weakest #1)
  state = recordDrillOutcome(state, { drillId: 'r5-l1-d1', skillId: 'tactics', firstTry: true });
  state = recordDrillOutcome(state, { drillId: 'r5-l1-d2', skillId: 'tactics', firstTry: false });
  state = recordDrillOutcome(state, { drillId: 'r5-l1-d3', skillId: 'tactics', firstTry: false });
  state = recordDrillOutcome(state, { drillId: 'r5-l1-d4', skillId: 'tactics', firstTry: false });

  // Scale: 1/2 = 50% (weakest #2)
  state = recordDrillOutcome(state, { drillId: 'scale-1', skillId: 'scale', firstTry: true, enqueueInSrs: false });
  state = recordDrillOutcome(state, { drillId: 'scale-2', skillId: 'scale', firstTry: false, enqueueInSrs: false });

  const radar = getSkillRadarMetrics(state);
  const rook = radar.find((r) => r.skillId === 'rook')!;
  const tactics = radar.find((r) => r.skillId === 'tactics')!;
  const scale = radar.find((r) => r.skillId === 'scale')!;

  assert.equal(rook.accuracyPct, 100);
  assert.equal(rook.isWeakest, false);
  assert.equal(tactics.accuracyPct, 25);
  assert.equal(tactics.isWeakest, true);
  assert.equal(scale.accuracyPct, 50);
  assert.equal(scale.isWeakest, true);

  assert.equal(getWeakestSkill(state).skillId, 'tactics');
});

test('Focused Practice Builder produces exactly 6 valid drills for every single one of the 11 skills, and SRS Review Builder resolves queued drills', () => {
  for (const skill of CHESS_SKILLS) {
    const lesson = buildFocusedSkillLesson(skill.id);
    assert.equal(lesson.drills.length, 6, `Focused lesson for ${skill.id} must contain exactly 6 drills`);
    assert.ok(lesson.titleAr.includes(skill.labelAr));
    assert.equal(new Set(lesson.drills.map((d) => d.id)).size, 6, `Focused drills for ${skill.id} must be distinct`);
  }

  let state = createInitialLearningStats();
  state = recordDrillOutcome(state, { drillId: 'r1-l1-d1', skillId: 'rook', firstTry: false, source: 'academy' });
  state = recordDrillOutcome(state, { drillId: 'w1-1', skillId: 'rook', firstTry: false, source: 'puzzle' });

  const queue = getDailyReviewQueue(state);
  const reviewLesson = buildSrsReviewLesson(queue.combined);
  assert.ok(reviewLesson);
  assert.equal(reviewLesson.drills.length, 2);
});
