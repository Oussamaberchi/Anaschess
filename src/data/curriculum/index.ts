import type { AcademyDrill, AcademyLesson, AcademyRank, RankId } from './types';
import { RANK1_LESSONS } from './rank1_pieces';
import { RANK2_LESSONS } from './rank2_captures';
import { RANK3_LESSONS } from './rank3_rules_check';
import { RANK4_LESSONS } from './rank4_checkmates';
import { RANK5_LESSONS } from './rank5_tactics';
import { generateProceduralSession } from '../../engine/proceduralDrills';

export * from './types';
export { RANK1_LESSONS } from './rank1_pieces';
export { RANK2_LESSONS } from './rank2_captures';
export { RANK3_LESSONS } from './rank3_rules_check';
export { RANK4_LESSONS } from './rank4_checkmates';
export { RANK5_LESSONS } from './rank5_tactics';

function buildMasteryMixDrills(): AcademyDrill[] {
  return [
    RANK4_LESSONS[0].drills[0],
    RANK5_LESSONS[0].drills[0],
    RANK4_LESSONS[1].drills[0],
    RANK5_LESSONS[1].drills[0],
    RANK5_LESSONS[3].drills[0],
  ];
}

export const RANK6_LESSONS: AcademyLesson[] = [
  {
    id: 'r6-l1',
    rankId: 6,
    order: 1,
    titleAr: 'صيد النجوم العشوائي',
    subtitleAr: 'اختر أي قطعة وتدرّب على 5 نجوم متجددة في كل جلسة',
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
    focusPiece: 'k',
    isEndless: true,
    proceduralMode: 'mixed_all',
    endlessFilter: 'all',
    drills: generateProceduralSession({ mode: 'mixed_all', seed: 6, count: 5 }),
  },
];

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
    lessons: RANK1_LESSONS,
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
    lessons: RANK2_LESSONS,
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
    lessons: RANK3_LESSONS,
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
    lessons: RANK4_LESSONS,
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
    lessons: RANK5_LESSONS,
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
    lessons: RANK6_LESSONS,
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
