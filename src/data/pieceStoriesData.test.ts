import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_AUDIO_ENTRIES,
  AUDIO_MANIFEST,
  exportAudioManifestJsonPayload,
} from './audioManifest';
import {
  PIECE_STORIES_DATA,
  getPieceStoryByRank1LessonId,
  shouldAutoOfferStoryForLesson,
} from './pieceStoriesData';
import { BOT_PROFILES } from '../engine/botAI';

test('Interactive Piece Stories define all 6 pieces with 3 slides each, Nano Banana 3 paths, and vocalized audio keys', () => {
  assert.equal(PIECE_STORIES_DATA.length, 6);

  const expectedSlugs = ['rook', 'bishop', 'queen', 'king', 'pawn', 'knight'];
  assert.deepEqual(
    PIECE_STORIES_DATA.map((s) => s.slug),
    expectedSlugs
  );

  for (const story of PIECE_STORIES_DATA) {
    assert.equal(story.slides.length, 3, `${story.slug} must have 3 slides`);
    assert.ok(story.miniAction.validTargets.length >= 1, `${story.slug} needs interactive targets`);

    for (const slide of story.slides) {
      const expectedKey = `story_${story.slug}_${slide.slideNumber}`;
      const expectedImg = `/images/stories/story_${story.slug}_${slide.slideNumber}.webp`;
      assert.equal(slide.audioKey, expectedKey);
      assert.equal(slide.imageSrc, expectedImg);
      assert.ok(expectedKey in AUDIO_MANIFEST, `${expectedKey} missing from AUDIO_MANIFEST`);
      assert.equal(slide.bodyAr, AUDIO_MANIFEST[slide.audioKey].textArVocalized);
      // Enforce masculine الوزير (never الملكة)
      const plain = slide.bodyAr.replace(/[\u064B-\u065F]/g, '');
      assert.equal(plain.includes('الملكة'), false, `${expectedKey} must use masculine الوزير`);
    }
  }
});

test('Auto-offer logic triggers once on first visit to Rank 1 lessons (r1-l1..r1-l6) and respects Skip/Completion', () => {
  for (let i = 1; i <= 6; i++) {
    const lessonId = `r1-l${i}`;
    const story = getPieceStoryByRank1LessonId(lessonId);
    assert.ok(story, `${lessonId} must map to a piece story`);

    // Fresh progress -> auto-offer
    const offered = shouldAutoOfferStoryForLesson(lessonId, {
      completedStories: [],
      seenStoryPrompts: [],
    });
    assert.equal(offered?.piece, story.piece);

    // After skipping -> do not nag again
    const afterSkip = shouldAutoOfferStoryForLesson(lessonId, {
      completedStories: [],
      seenStoryPrompts: [story.piece],
    });
    assert.equal(afterSkip, null);

    // After completing -> do not auto-offer again
    const afterComplete = shouldAutoOfferStoryForLesson(lessonId, {
      completedStories: [story.piece],
      seenStoryPrompts: [],
    });
    assert.equal(afterComplete, null);
  }

  // Rank 2+ and Boss nodes never auto-offer Rank 1 piece stories
  assert.equal(
    shouldAutoOfferStoryForLesson('r2-l1', { completedStories: [], seenStoryPrompts: [] }),
    null
  );
  assert.equal(
    shouldAutoOfferStoryForLesson('r1-boss', { completedStories: [], seenStoryPrompts: [] }),
    null
  );
});

test('Parent Gate JSON export outputs [{ key, category, text }] with 100% vocalized text for all 125 entries', () => {
  const exported = exportAudioManifestJsonPayload();
  assert.equal(exported.length, ALL_AUDIO_ENTRIES.length);
  assert.equal(exported.length, 125);

  for (const item of exported) {
    assert.ok(item.key in AUDIO_MANIFEST);
    assert.equal(item.text, AUDIO_MANIFEST[item.key].textArVocalized);
    assert.equal(item.category, AUDIO_MANIFEST[item.key].category);
  }
});

test('All 4 Bot Profiles expose static Nano Banana 3 character avatar paths', () => {
  assert.deepEqual(
    BOT_PROFILES.map((b) => b.avatarSrc),
    [
      '/images/characters/bot_cat.webp',
      '/images/characters/bot_robot.webp',
      '/images/characters/bot_knight.webp',
      '/images/characters/bot_sage.webp',
    ]
  );
});
