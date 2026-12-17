import type { AcademyDrill, AcademyLesson, AcademyRank, RankId } from './types';
import {
  getPieceInstructionAudioKey,
  type AudioKey,
} from '../audioManifest';
import { RANK1_LESSONS as RAW_RANK1_LESSONS } from './rank1_pieces';
import { RANK2_LESSONS as RAW_RANK2_LESSONS } from './rank2_captures';
import { RANK3_LESSONS as RAW_RANK3_LESSONS } from './rank3_rules_check';
import { RANK4_LESSONS as RAW_RANK4_LESSONS } from './rank4_checkmates';
import { RANK5_LESSONS as RAW_RANK5_LESSONS } from './rank5_tactics';
import { generateProceduralSession } from '../../engine/proceduralDrills';
import {
  buildRankBossLesson,
  expandLessonToTenDrills,
} from '../../engine/lessonExpander';

export * from './types';

/**
 * Resolves the exact semantic pre-generated Arabic audio key for any drill across Ranks 1–6,
 * falling back to a sensible piece- or goal-appropriate default if not explicitly set.
 */
export function resolveDrillAudioKey(drill: AcademyDrill, lessonId?: string): AudioKey {
  if (drill.audioKey) return drill.audioKey;

  const id = drill.id;
  // Rank 1 fine-grained per-drill mapping
  if (id === 'r1-l1-d1') return 'rook_reach';
  if (id === 'r1-l1-d2') return 'rook_blocked_path';
  if (id === 'r1-l1-d3') return 'capture_free';
  if (id === 'r1-l1-d4') return 'safe_attack';
  if (id === 'r1-l1-d5') return 'rook_path';
  if (id.startsWith('r1-l1-') || lessonId === 'r1-l1') return 'rook_path';

  if (id === 'r1-l2-d1' || id === 'r1-l2-d2') return 'bishop_same_color';
  if (id === 'r1-l2-d3') return 'bishop_diag';
  if (id === 'r1-l2-d4') return 'capture_free';
  if (id === 'r1-l2-d5') return 'capture_best';
  if (id.startsWith('r1-l2-') || lessonId === 'r1-l2') return 'bishop_diag';

  if (id === 'r1-l3-d1' || id === 'r1-l3-d2' || id === 'r1-l3-d5') return 'queen_move';
  if (id === 'r1-l3-d3') return 'capture_free';
  if (id === 'r1-l3-d4') return 'safe_attack';
  if (id.startsWith('r1-l3-') || lessonId === 'r1-l3') return 'queen_move';

  if (id.startsWith('r1-l4-') || lessonId === 'r1-l4') return 'king_safe';

  if (id === 'r1-l5-d1') return 'pawn_advance';
  if (id === 'r1-l5-d2') return 'pawn_double_step';
  if (id === 'r1-l5-d3' || id === 'r1-l5-d4') return 'pawn_capture';
  if (id === 'r1-l5-d5') return 'pawn_promote';
  if (id.startsWith('r1-l5-') || lessonId === 'r1-l5') return 'pawn_capture';

  if (id === 'r1-l6-d2') return 'knight_jump_over';
  if (id.startsWith('r1-l6-') || lessonId === 'r1-l6') return 'knight_jump';

  // Rank 2 captures & piece values
  if (id.startsWith('r2-l1-') || id === 'r2-l6-d1' || lessonId === 'r2-l1') return 'capture_free';
  if (id.startsWith('r2-l2-') || id === 'r2-l6-d2' || lessonId === 'r2-l2') return 'capture_best';
  if (id.startsWith('r2-l3-') || id === 'r2-l6-d3' || lessonId === 'r2-l3') return 'safe_attack';
  if (id.startsWith('r2-l4-') || id === 'r2-l6-d4' || lessonId === 'r2-l4') return 'escape_danger';
  if (id.startsWith('r2-l5-') || id === 'r2-l6-d5' || lessonId === 'r2-l5') return 'defend_piece';
  if (id.startsWith('r2-l6-') || lessonId === 'r2-l6') return 'capture_best';

  // Rank 3 check & special rules
  if (id.startsWith('r3-l1-') || lessonId === 'r3-l1') return 'give_check';
  if (id.startsWith('r3-l2-') || lessonId === 'r3-l2') return 'escape_check';
  if (id.startsWith('r3-l3-') || lessonId === 'r3-l3') return 'block_check';
  if (id.startsWith('r3-l4-') || lessonId === 'r3-l4') return 'capture_checker';
  if (id.startsWith('r3-l5-') || lessonId === 'r3-l5') return 'pawn_promote';
  if (id.startsWith('r3-l6-') || lessonId === 'r3-l6') return 'castling';

  // Rank 4 checkmates in 1
  if (id.startsWith('r4-l5-') || lessonId === 'r4-l5') return 'avoid_stalemate';
  if (id.startsWith('r4-') || drill.goalType === 'checkmate_in_1') return 'mate_in_1';

  // Rank 5 tactics (Fork vs Pin/Skewer)
  if (id === 'r5-l3-d3') return 'pawn_double_step';
  if (
    id.startsWith('r5-l4-') ||
    id.startsWith('r5-l5-') ||
    id === 'r5-l6-d4' ||
    id === 'r5-l6-d5' ||
    lessonId === 'r5-l4' ||
    lessonId === 'r5-l5'
  ) {
    return 'tactic_pin_skewer';
  }
  if (id.startsWith('r5-')) return 'tactic_fork_pin';

  // Sensible fallback by goal / focus piece
  if (drill.requirePromotionPicker) return 'pawn_promote';
  if (drill.focusPiece) return getPieceInstructionAudioKey(drill.focusPiece);
  return 'capture_best';
}

function withAudioKeys(lessons: AcademyLesson[]): AcademyLesson[] {
  return lessons.map((lesson) => ({
    ...lesson,
    drills: lesson.drills.map((drill) => ({
      ...drill,
      audioKey: resolveDrillAudioKey(drill, lesson.id),
    })),
  }));
}

// Pre-seed globalUsedFens with all 150 handcrafted Stages 1–5 so Stages 6–10 never duplicate any FEN
const GLOBAL_USED_FENS = new Set<string>(
  [
    ...RAW_RANK1_LESSONS,
    ...RAW_RANK2_LESSONS,
    ...RAW_RANK3_LESSONS,
    ...RAW_RANK4_LESSONS,
    ...RAW_RANK5_LESSONS,
  ].flatMap((lesson) => lesson.drills.map((d) => d.fen))
);

function expandRankLessons(rawLessons: AcademyLesson[]): AcademyLesson[] {
  return withAudioKeys(
    rawLessons.map((lesson) => expandLessonToTenDrills(lesson, GLOBAL_USED_FENS))
  );
}

export const RANK1_LESSONS: AcademyLesson[] = expandRankLessons(RAW_RANK1_LESSONS);
export const RANK2_LESSONS: AcademyLesson[] = expandRankLessons(RAW_RANK2_LESSONS);
export const RANK3_LESSONS: AcademyLesson[] = expandRankLessons(RAW_RANK3_LESSONS);
export const RANK4_LESSONS: AcademyLesson[] = expandRankLessons(RAW_RANK4_LESSONS);
export const RANK5_LESSONS: AcademyLesson[] = expandRankLessons(RAW_RANK5_LESSONS);

function buildMasteryMixDrills(): AcademyDrill[] {
  return [
    RANK4_LESSONS[0].drills[0],
    RANK5_LESSONS[0].drills[0],
    RANK4_LESSONS[1].drills[0],
    RANK5_LESSONS[1].drills[0],
    RANK5_LESSONS[3].drills[0],
  ].map((d, i) => ({
    ...d,
    id: `r6-l5-d${i + 1}`,
  }));
}

export const RANK6_LESSONS: AcademyLesson[] = withAudioKeys([
  {
    id: 'r6-l1',
    rankId: 6,
    order: 1,
    titleAr: 'صيد النجوم العشوائي',
    subtitleAr: 'اختر أي قطعة وتدرّب على 5 نجوم متجددة في كل جلسة',
    introDemoCaptionAr: 'شاهد هدف النجمة ثم اختر قطعتك المفضلة لاصطيادها!',
    focusPiece: 'r',
    isEndless: true,
    proceduralMode: 'star_hunt',
    endlessFilter: 'pieces',
    drills: generateProceduralSession({ mode: 'star_hunt', seed: 1, count: 5, selectedPiece: 'r' }),
  },
  {
    id: 'r6-l2',
    rankId: 6,
    order: 2,
    titleAr: 'أكل القطعة الأثمن',
    subtitleAr: 'وضعيات مقارنة قيمة عشوائية متجددة في كل جولة',
    introDemoCaptionAr: 'قارن القطع واختر دائماً القطعة الأعلى قيمة بأمان!',
    focusPiece: 'q',
    isEndless: true,
    proceduralMode: 'best_value',
    endlessFilter: 'captures',
    drills: generateProceduralSession({ mode: 'best_value', seed: 2, count: 5 }),
  },
  {
    id: 'r6-l3',
    rankId: 6,
    order: 3,
    titleAr: 'الهروب من الكش العشوائي',
    subtitleAr: 'أنقذ ملكك من الكش في وضعيات متجددة بلا توقف',
    introDemoCaptionAr: 'ملكك في كش! حركه فوراً إلى المربع الآمن.',
    focusPiece: 'k',
    isEndless: true,
    proceduralMode: 'escape_check',
    endlessFilter: 'check',
    drills: generateProceduralSession({ mode: 'escape_check', seed: 3, count: 5 }),
  },
  {
    id: 'r6-l4',
    rankId: 6,
    order: 4,
    titleAr: 'تحدي الحصان الجائع',
    subtitleAr: 'سلسلة قفزتين بالحصان لاصطياد الأهداف المتجددة',
    introDemoCaptionAr: 'قفزتان متتاليتان بحرف L لالتقاط النجمتين!',
    focusPiece: 'n',
    isEndless: true,
    proceduralMode: 'hungry_knight',
    endlessFilter: 'pieces',
    drills: generateProceduralSession({ mode: 'hungry_knight', seed: 4, count: 5 }),
  },
  {
    id: 'r6-l5',
    rankId: 6,
    order: 5,
    titleAr: 'تحدي المات والتكتيك',
    subtitleAr: 'مزيج سريع من الكش مات والشوكات والتثبيت للأبطال',
    introDemoCaptionAr: 'اعثر على النقلة الفائزة بين الكش مات والتكتيكات!',
    focusPiece: 'b',
    isEndless: true,
    endlessFilter: 'tactics',
    drills: buildMasteryMixDrills(),
  },
  {
    id: 'r6-l6',
    rankId: 6,
    order: 6,
    titleAr: 'ماراثون الملك الخارق',
    subtitleAr: 'جلسات متجددة تجمع كل التحديات العشوائية للأبطال',
    introDemoCaptionAr: 'جولة متنوعة تختبر كل مهاراتك الشطرنجية!',
    focusPiece: 'k',
    isEndless: true,
    proceduralMode: 'mixed_all',
    endlessFilter: 'all',
    drills: generateProceduralSession({ mode: 'mixed_all', seed: 6, count: 5 }),
  },
]);

export const RANK_BOSS_LESSONS: Record<RankId, AcademyLesson> = {
  1: withAudioKeys([buildRankBossLesson(1, RANK1_LESSONS)])[0],
  2: withAudioKeys([buildRankBossLesson(2, RANK2_LESSONS)])[0],
  3: withAudioKeys([buildRankBossLesson(3, RANK3_LESSONS)])[0],
  4: withAudioKeys([buildRankBossLesson(4, RANK4_LESSONS)])[0],
  5: withAudioKeys([buildRankBossLesson(5, RANK5_LESSONS)])[0],
  6: withAudioKeys([buildRankBossLesson(6, RANK6_LESSONS)])[0],
};

export const ACADEMY_RANKS: AcademyRank[] = [
  {
    id: 1,
    titleAr: 'رتبة الجندي',
    subtitleAr: 'حركة القطع',
    castleLabelAr: 'قلعة البداية',
    emblemPiece: 'p',
    bannerGradient: 'from-emerald-600 via-emerald-500 to-teal-600',
    accentBorder: 'border-emerald-300',
    nodeBg: 'bg-emerald-500',
    nodeBorder: 'border-emerald-700',
    badgeBg: 'bg-emerald-100 text-emerald-950',
    lessons: [...RANK1_LESSONS, RANK_BOSS_LESSONS[1]],
  },
  {
    id: 2,
    titleAr: 'رتبة الحصان',
    subtitleAr: 'الالتقاط وقيمة القطع',
    castleLabelAr: 'قلعة الفرسان',
    emblemPiece: 'n',
    bannerGradient: 'from-sky-600 via-sky-500 to-cyan-600',
    accentBorder: 'border-sky-300',
    nodeBg: 'bg-sky-500',
    nodeBorder: 'border-sky-700',
    badgeBg: 'bg-sky-100 text-sky-950',
    lessons: [...RANK2_LESSONS, RANK_BOSS_LESSONS[2]],
  },
  {
    id: 3,
    titleAr: 'رتبة الفيل',
    subtitleAr: 'الكش والقواعد الخاصة',
    castleLabelAr: 'قلعة الحراس',
    emblemPiece: 'b',
    bannerGradient: 'from-teal-600 via-emerald-600 to-cyan-700',
    accentBorder: 'border-teal-300',
    nodeBg: 'bg-teal-500',
    nodeBorder: 'border-teal-700',
    badgeBg: 'bg-teal-100 text-teal-950',
    lessons: [...RANK3_LESSONS, RANK_BOSS_LESSONS[3]],
  },
  {
    id: 4,
    titleAr: 'رتبة القلعة',
    subtitleAr: 'الكش مات في نقلة',
    castleLabelAr: 'قلعة النصر',
    emblemPiece: 'r',
    bannerGradient: 'from-amber-600 via-amber-500 to-orange-500',
    accentBorder: 'border-amber-300',
    nodeBg: 'bg-amber-500',
    nodeBorder: 'border-amber-700',
    badgeBg: 'bg-amber-100 text-amber-950',
    lessons: [...RANK4_LESSONS, RANK_BOSS_LESSONS[4]],
  },
  {
    id: 5,
    titleAr: 'رتبة الوزير',
    subtitleAr: 'التكتيكات الذكية',
    castleLabelAr: 'قلعة العباقرة',
    emblemPiece: 'q',
    bannerGradient: 'from-violet-600 via-purple-600 to-indigo-600',
    accentBorder: 'border-violet-300',
    nodeBg: 'bg-violet-500',
    nodeBorder: 'border-violet-700',
    badgeBg: 'bg-violet-100 text-violet-950',
    lessons: [...RANK5_LESSONS, RANK_BOSS_LESSONS[5]],
  },
  {
    id: 6,
    titleAr: 'رتبة الملك الخارق',
    subtitleAr: 'تحديات لا نهائية',
    castleLabelAr: 'القصر الملكي',
    emblemPiece: 'k',
    bannerGradient: 'from-rose-600 via-amber-500 to-yellow-500',
    accentBorder: 'border-rose-300',
    nodeBg: 'bg-rose-500',
    nodeBorder: 'border-rose-700',
    badgeBg: 'bg-rose-100 text-rose-950',
    lessons: [...RANK6_LESSONS, RANK_BOSS_LESSONS[6]],
  },
];

export const ALL_ACADEMY_LESSONS: AcademyLesson[] = ACADEMY_RANKS.flatMap((r) => r.lessons);

export function getAcademyRankById(rankId: RankId): AcademyRank | undefined {
  return ACADEMY_RANKS.find((r) => r.id === rankId);
}

export function getAcademyLessonById(lessonId: string): AcademyLesson | undefined {
  return ALL_ACADEMY_LESSONS.find((l) => l.id === lessonId);
}

export function getNextAcademyLesson(lessonId: string): AcademyLesson | null {
  const idx = ALL_ACADEMY_LESSONS.findIndex((l) => l.id === lessonId);
  if (idx < 0 || idx >= ALL_ACADEMY_LESSONS.length - 1) return null;
  return ALL_ACADEMY_LESSONS[idx + 1];
}
