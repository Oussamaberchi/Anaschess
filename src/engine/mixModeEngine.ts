import {
  ALL_ACADEMY_LESSONS,
  type AcademyDrill,
  type AcademyLesson,
  type RankId,
} from '@/src/data/curriculum';
import {
  inferSkillFromAcademy,
  type ChessSkillId,
} from '@/src/utils/learningStats';

export type MixCategory =
  | 'piece_movement'
  | 'free_capture'
  | 'best_value'
  | 'escape_danger'
  | 'check'
  | 'mate_in_1'
  | 'tactics';

export interface MixSkillRevealMeta {
  drillId: string;
  sourceLessonId: string;
  rankId: RankId;
  category: MixCategory;
  skillId: ChessSkillId;
  badgeAr: string;
  praiseAr: string;
}

export interface MixModeAccess {
  isUnlocked: boolean;
  completedRanks: RankId[];
  unlockedRanks: RankId[];
}

export interface MixModeSession {
  lesson: AcademyLesson;
  revealByDrillId: Record<string, MixSkillRevealMeta>;
  categoriesIncluded: MixCategory[];
}

export const MIX_NEUTRAL_PROMPT_AR = 'ابْحَثْ عَنْ أَفْضَلِ نَقْلَةٍ يَا أَنَسْ!';
export const MIX_SESSION_SIZE = 8;

const REGULAR_RANKS: readonly RankId[] = [1, 2, 3, 4, 5] as const;

export function isRankCompletedForMix(
  rankId: RankId,
  completedAcademyLessons: Record<string, { completed?: boolean }>
): boolean {
  if (completedAcademyLessons[`r${rankId}-boss`]?.completed) {
    return true;
  }
  const rankLessons = ALL_ACADEMY_LESSONS.filter(
    (l) => l.rankId === rankId && !l.isBoss
  );
  if (rankLessons.length === 0) return false;
  return rankLessons.every((l) => Boolean(completedAcademyLessons[l.id]?.completed));
}

/**
 * Computes which Ranks are unlocked for Mix Mode:
 * - Unlocked per completed Rank (Ranks 1–5)
 * - Or ALL Ranks (1–5) when Parent Gate "Unlock All" is ON.
 */
export function getMixModeAccess(
  completedAcademyLessons: Record<string, { completed?: boolean }> | undefined,
  unlockAllLevels: boolean
): MixModeAccess {
  const map = completedAcademyLessons ?? {};
  const completedRanks = REGULAR_RANKS.filter((r) => isRankCompletedForMix(r, map));

  if (unlockAllLevels) {
    return {
      isUnlocked: true,
      completedRanks,
      unlockedRanks: [...REGULAR_RANKS],
    };
  }

  return {
    isUnlocked: completedRanks.length > 0,
    completedRanks,
    unlockedRanks: completedRanks,
  };
}

function resolveMixMetaForLesson(lesson: AcademyLesson, drill: AcademyDrill): MixSkillRevealMeta {
  const skillId = inferSkillFromAcademy(lesson, drill);
  const id = lesson.id;

  let category: MixCategory = 'piece_movement';
  let badgeAr = 'نقلة ذكية';
  let praiseAr = 'أَحْسَنْتَ يَا أَنَسْ! هَذِهِ كَانَتْ نَقْلَةً ذَكِيَّةً!';

  if (id === 'r1-l1') {
    category = 'piece_movement';
    badgeAr = 'حركة القلعة';
    praiseAr = 'أَحْسَنْتَ يَا أَنَسْ! هَذِهِ كَانَتْ نَقْلَةَ الْقَلْعَةِ الْمُسْتَقِيمَةَ!';
  } else if (id === 'r1-l2') {
    category = 'piece_movement';
    badgeAr = 'حركة الفيل';
    praiseAr = 'أَحْسَنْتَ يَا أَنَسْ! هَذِهِ كَانَتْ نَقْلَةَ الْفِيلِ الْمَائِلَةَ!';
  } else if (id === 'r1-l3') {
    category = 'piece_movement';
    badgeAr = 'حركة الوزير';
    praiseAr = 'أَحْسَنْتَ يَا أَنَسْ! هَذِهِ كَانَتْ نَقْلَةَ الْوَزِيرِ الْقَوِيَّةَ!';
  } else if (id === 'r1-l4') {
    category = 'escape_danger';
    badgeAr = 'أمان الملك';
    praiseAr = 'أَحْسَنْتَ يَا أَنَسْ! هَذِهِ كَانَتْ خُطْوَةً آمِنَةً لِلْمَلِكْ!';
  } else if (id === 'r1-l5') {
    category = 'piece_movement';
    badgeAr = 'حركة البيدق';
    praiseAr = 'أَحْسَنْتَ يَا أَنَسْ! هَذِهِ كَانَتْ نَقْلَةَ الْبَيْدَقِ الصَّحِيحَةَ!';
  } else if (id === 'r1-l6') {
    category = 'piece_movement';
    badgeAr = 'قفزة الحصان';
    praiseAr = 'أَحْسَنْتَ يَا أَنَسْ! هَذِهِ كَانَتْ قَفْزَةَ الْحِصَانِ الذَّكِيَّةَ!';
  } else if (id === 'r2-l1' || id === 'r2-l3') {
    category = 'free_capture';
    badgeAr = 'أكل قطعة مجانية';
    praiseAr = 'أَحْسَنْتَ يَا أَنَسْ! هَذِهِ كَانَتْ قِطْعَةً مَجَّانِيَّةً غَيْرَ مَحْمِيَّةٍ!';
  } else if (id === 'r2-l2') {
    category = 'best_value';
    badgeAr = 'أكل القطعة الأثمن';
    praiseAr = 'أَحْسَنْتَ يَا أَنَسْ! اخْتَرْتَ الْقِطْعَةَ الْأَثْمَنَ بِذَكَاءْ!';
  } else if (id === 'r2-l4' || id === 'r2-l5') {
    category = 'escape_danger';
    badgeAr = id === 'r2-l4' ? 'الهروب من الخطر' : 'حماية الصديق';
    praiseAr =
      id === 'r2-l4'
        ? 'أَحْسَنْتَ يَا أَنَسْ! هَذَا كَانَ هُرُوباً آمِناً مِنَ الْخَطَرْ!'
        : 'أَحْسَنْتَ يَا أَنَسْ! هَذِهِ كَانَتْ حِمَايَةً ذَكِيَّةً لِقِطْعَتِكْ!';
  } else if (id === 'r2-l6') {
    category = drill.audioKey === 'capture_best' ? 'best_value' : 'free_capture';
    badgeAr = drill.audioKey === 'capture_best' ? 'أكل القطعة الأثمن' : 'صَيد آمِن';
    praiseAr = 'أَحْسَنْتَ يَا أَنَسْ! هَذَا كَانَ صَيْداً آمِناً وَذَكِيّاً!';
  } else if (id === 'r3-l1') {
    category = 'check';
    badgeAr = 'إعطاء كشّ';
    praiseAr = 'أَحْسَنْتَ يَا أَنَسْ! هَذَا كَانَ كِشّ مُبَاشِرٌ لِلْمَلِكْ!';
  } else if (id === 'r3-l2' || id === 'r3-l3' || id === 'r3-l4') {
    category = 'check';
    badgeAr = 'الهروب من الكشّ';
    praiseAr = 'أَحْسَنْتَ يَا أَنَسْ! أَنْقَذْتَ الْمَلِكَ مِنَ الْكِشّ بِذَكَاءْ!';
  } else if (id === 'r3-l5') {
    category = 'best_value';
    badgeAr = 'ترقية البيدق';
    praiseAr = 'أَحْسَنْتَ يَا أَنَسْ! هَذِهِ كَانَتْ تَرْقِيَةً رَائِعَةً لِلْبَيْدَقْ!';
  } else if (id === 'r3-l6') {
    category = 'escape_danger';
    badgeAr = 'التبييت الآمن';
    praiseAr = 'أَحْسَنْتَ يَا أَنَسْ! هَذَا كَانَ تَبْيِيتاً آمِناً لِحِمَايَةِ الْمَلِكْ!';
  } else if (lesson.rankId === 4) {
    category = 'mate_in_1';
    badgeAr = id === 'r4-l1' ? 'حصار الوزير' : 'كشّ مات في نقلة';
    praiseAr =
      id === 'r4-l1'
        ? 'أَحْسَنْتَ يَا أَنَسْ! هَذَا كَانَ حِصَارُ الْوَزِيرِ بِكِشّ مَاتْ!'
        : 'أَحْسَنْتَ يَا أَنَسْ! هَذِهِ كَانَتْ كِشّ مَاتْ فِي نَقْلَةٍ وَاحِدَةٍ!';
  } else if (id === 'r5-l1') {
    category = 'tactics';
    badgeAr = 'شوكة بالحصان';
    praiseAr = 'أَحْسَنْتَ يَا أَنَسْ! هَذِهِ كَانَتْ شَوْكَةً بِالْحِصَانْ!';
  } else if (id === 'r5-l2') {
    category = 'tactics';
    badgeAr = 'شوكة بالوزير';
    praiseAr = 'أَحْسَنْتَ يَا أَنَسْ! هَذِهِ كَانَتْ شَوْكَةً بِالْوَزِيرْ!';
  } else if (id === 'r5-l3') {
    category = 'tactics';
    badgeAr = 'شوكة ذكية';
    praiseAr = 'أَحْسَنْتَ يَا أَنَسْ! هَذِهِ كَانَتْ شَوْكَةً ذَكِيَّةً!';
  } else if (id === 'r5-l4') {
    category = 'tactics';
    badgeAr = 'التثبيت التكتيكي';
    praiseAr = 'أَحْسَنْتَ يَا أَنَسْ! هَذَا كَانَ تَثْبِيتاً تَكْتِيكِيّاً ذَكِيّاً!';
  } else if (id === 'r5-l5') {
    category = 'tactics';
    badgeAr = 'هجوم السيخ';
    praiseAr = 'أَحْسَنْتَ يَا أَنَسْ! هَذَا كَانَ هُجُومَ السِّيخِ الْعَبْقَرِيّ!';
  } else if (id === 'r5-l6') {
    category = 'tactics';
    badgeAr = 'تكتيك ذكي';
    praiseAr = 'أَحْسَنْتَ يَا أَنَسْ! هَذَا كَانَ تَكْتِيكاً عَبْقَرِيّاً!';
  }

  return {
    drillId: drill.id,
    sourceLessonId: lesson.id,
    rankId: lesson.rankId,
    category,
    skillId,
    badgeAr,
    praiseAr,
  };
}

function createRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Strips all spoiler metadata (skill title, goal square highlights, hints, and piece-specific audio)
 * so the child analyzes the board using pure logical deduction (Dutch Steps Method Mix Mode).
 */
function stripSpoilersFromDrill(drill: AcademyDrill): AcademyDrill {
  return {
    ...drill,
    titleAr: 'التحدي المختلط',
    instructionAr: MIX_NEUTRAL_PROMPT_AR,
    audioKey: 'mix_neutral_prompt',
    disableHints: true,
    showLegalDotsByDefault: false,
    goalSquares: undefined,
    dangerSquares: undefined,
  };
}

/**
 * Builds an 8-drill Zero-Spoiler interleaved Mix Mode session across all unlocked Ranks.
 * Round-robins across tactical categories (Free Capture, Best Value, Escape Danger, Check,
 * Mate-in-1, Tactics) so consecutive drills require genuine cognitive switching.
 */
export function buildMixModeSession(params: {
  unlockedRanks: RankId[];
  seed?: number;
}): MixModeSession {
  const rng = createRng(params.seed ?? Date.now());
  const effectiveRanks: RankId[] =
    params.unlockedRanks.length > 0 ? params.unlockedRanks : [1];
  const rankSet = new Set<RankId>(effectiveRanks);

  // Exclude pure single-step target-only drills when higher tactical ranks (2..5) are unlocked,
  // since Ranks 2-5 contain all 6 core tactical categories (Free Capture, Best Value, Escape Danger, Check, Mate-in-1, Tactics).
  const hasTacticalRanks = effectiveRanks.some((r) => r >= 2);

  type Candidate = { drill: AcademyDrill; meta: MixSkillRevealMeta };
  const buckets = new Map<MixCategory, Candidate[]>();

  for (const lesson of ALL_ACADEMY_LESSONS) {
    if (lesson.isBoss || lesson.rankId === 6) continue;
    if (!rankSet.has(lesson.rankId)) continue;
    if (hasTacticalRanks && lesson.rankId === 1) continue;

    for (const drill of lesson.drills) {
      // Skip reach_squares drills in tactical mix since goalSquares are stripped for zero spoilers
      if (hasTacticalRanks && drill.goalType === 'reach_squares') continue;
      const meta = resolveMixMetaForLesson(lesson, drill);
      const list = buckets.get(meta.category) ?? [];
      list.push({ drill, meta });
      buckets.set(meta.category, list);
    }
  }

  // Fallback if only Rank 1 is unlocked: include Rank 1 capture/check/movement drills cleanly
  if (buckets.size === 0) {
    for (const lesson of ALL_ACADEMY_LESSONS) {
      if (lesson.isBoss || lesson.rankId !== 1) continue;
      for (const drill of lesson.drills) {
        const meta = resolveMixMetaForLesson(lesson, drill);
        const list = buckets.get(meta.category) ?? [];
        list.push({ drill, meta });
        buckets.set(meta.category, list);
      }
    }
  }

  // Shuffle each category bucket and the category order
  const categoryOrder = shuffle(Array.from(buckets.keys()), rng);
  for (const cat of categoryOrder) {
    buckets.set(cat, shuffle(buckets.get(cat) ?? [], rng));
  }

  const picked: Candidate[] = [];
  const usedIds = new Set<string>();
  let pass = 0;

  while (picked.length < MIX_SESSION_SIZE && pass < 20) {
    let addedInPass = false;
    for (const cat of categoryOrder) {
      if (picked.length >= MIX_SESSION_SIZE) break;
      const bucket = buckets.get(cat) ?? [];
      const nextItem = bucket.find((item) => !usedIds.has(item.drill.id));
      if (nextItem) {
        // Avoid repeating same category back-to-back if possible
        const prevCat = picked.length > 0 ? picked[picked.length - 1].meta.category : null;
        if (prevCat === cat && categoryOrder.length > 1 && pass < 10) {
          continue;
        }
        usedIds.add(nextItem.drill.id);
        picked.push(nextItem);
        addedInPass = true;
      }
    }
    if (!addedInPass) break;
    pass += 1;
  }

  // Final fill if still short of 8 (e.g., single category unlocked)
  if (picked.length < MIX_SESSION_SIZE) {
    for (const cat of categoryOrder) {
      for (const item of buckets.get(cat) ?? []) {
        if (picked.length >= MIX_SESSION_SIZE) break;
        if (!usedIds.has(item.drill.id)) {
          usedIds.add(item.drill.id);
          picked.push(item);
        }
      }
    }
  }

  const revealByDrillId: Record<string, MixSkillRevealMeta> = {};
  const sanitizedDrills: AcademyDrill[] = picked.map(({ drill, meta }) => {
    revealByDrillId[drill.id] = meta;
    // If only Rank 1 is unlocked and it's a reach_squares drill, preserve goalSquares so it stays solvable!
    if (!hasTacticalRanks && drill.goalType === 'reach_squares') {
      return {
        ...stripSpoilersFromDrill(drill),
        goalSquares: drill.goalSquares,
      };
    }
    return stripSpoilersFromDrill(drill);
  });

  const highestRank = Math.max(...effectiveRanks) as RankId;

  const lesson: AcademyLesson = {
    id: `mix-mode-${highestRank}-${Math.floor(rng() * 100000)}`,
    rankId: highestRank,
    order: 1,
    titleAr: 'التحدي المختلط',
    subtitleAr: '8 تحديات عشوائية بدون تلميحات لتنمية التفكير المنطقي',
    drills: sanitizedDrills,
    introDemoCaptionAr: MIX_NEUTRAL_PROMPT_AR,
  };

  const categoriesIncluded = Array.from(new Set(picked.map((p) => p.meta.category)));

  return {
    lesson,
    revealByDrillId,
    categoriesIncluded,
  };
}
