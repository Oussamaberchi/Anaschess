import type { PieceSymbol } from 'chess.js';
import type { PlayerProgress } from '@/lib/chess-types';
import { AUDIO_MANIFEST, type AudioKey } from './audioManifest';

export type StoryPieceSlug = 'rook' | 'bishop' | 'queen' | 'king' | 'pawn' | 'knight';

export interface StorySlide {
  slideNumber: 1 | 2 | 3;
  id: string;
  audioKey: AudioKey;
  imageSrc: string;
  headingAr: string;
  bodyAr: string;
  ruleTipAr: string;
}

export interface GridCoord {
  r: number; // 0 = top row, gridSize-1 = bottom row
  c: number; // 0 = left col, gridSize-1 = right col
}

export interface StoryMiniAction {
  gridSize: 3 | 5;
  start: GridCoord;
  validTargets: GridCoord[];
  /** Optional friendly/blocking pieces shown on the mini-board (e.g. Knight jumps over them!) */
  obstacleCells?: GridCoord[];
  /** Optional danger cell the King must avoid */
  dangerCells?: GridCoord[];
  /** Highlight a promotion crown on top row for Pawn */
  promoteOnTarget?: boolean;
  promptAr: string;
  successAr: string;
}

export interface PieceStoryDef {
  piece: PieceSymbol;
  slug: StoryPieceSlug;
  rank1LessonId: string;
  heroNameAr: string;
  titleAr: string;
  nicknameAr: string;
  stickerTitleAr: string;
  valueNumberLabel: string;
  valueBadgeAr: string;
  accentColor: string;
  bgGradient: string;
  slides: [StorySlide, StorySlide, StorySlide];
  miniAction: StoryMiniAction;
}

export const PIECE_STORIES_DATA: PieceStoryDef[] = [
  {
    piece: 'r',
    slug: 'rook',
    rank1LessonId: 'r1-l1',
    heroNameAr: 'القلعة',
    titleAr: 'حكاية القلعة القوية',
    nicknameAr: 'قطار الخطوط المستقيمة',
    stickerTitleAr: 'ملصق القلعة الحارس',
    valueNumberLabel: '5',
    valueBadgeAr: 'قيمة القلعة = 5 نقاط',
    accentColor: '#2563EB',
    bgGradient: 'from-sky-100 via-blue-50 to-indigo-100',
    slides: [
      {
        slideNumber: 1,
        id: 'story_rook_1',
        audioKey: 'story_rook_1',
        imageSrc: '/images/stories/story_rook_1.webp',
        headingAr: 'برج المملكة الحجري!',
        bodyAr: AUDIO_MANIFEST.story_rook_1.textArVocalized,
        ruleTipAr: 'القلعة تقف في زوايا الرقعة مثل الأبراج القوية.',
      },
      {
        slideNumber: 2,
        id: 'story_rook_2',
        audioKey: 'story_rook_2',
        imageSrc: '/images/stories/story_rook_2.webp',
        headingAr: 'تسير كالقطار السريع!',
        bodyAr: AUDIO_MANIFEST.story_rook_2.textArVocalized,
        ruleTipAr: 'لأعلى، لأسفل، يميناً، ويساراً — بخط مستقيم فقط.',
      },
      {
        slideNumber: 3,
        id: 'story_rook_3',
        audioKey: 'story_rook_3',
        imageSrc: '/images/stories/story_rook_3.webp',
        headingAr: 'جرّب القلعة واكسب الملصق!',
        bodyAr: AUDIO_MANIFEST.story_rook_3.textArVocalized,
        ruleTipAr: 'قيمة القلعة = 5 نقاط (قطعة ثقيلة وقوية!).',
      },
    ],
    miniAction: {
      gridSize: 3,
      start: { r: 1, c: 1 },
      validTargets: [
        { r: 0, c: 1 },
        { r: 2, c: 1 },
        { r: 1, c: 0 },
        { r: 1, c: 2 },
      ],
      promptAr: 'اضغط على مربع مضيء لتحريك القلعة بخط مستقيم!',
      successAr: 'أحسنت يا أنس! القلعة سارت بخط مستقيم — قيمتها 5 نقاط!',
    },
  },
  {
    piece: 'b',
    slug: 'bishop',
    rank1LessonId: 'r1-l2',
    heroNameAr: 'الفيل',
    titleAr: 'حكاية الفيل الذكي',
    nicknameAr: 'حارس لون مربعه',
    stickerTitleAr: 'ملصق الفيل الذكي',
    valueNumberLabel: '3',
    valueBadgeAr: 'قيمة الفيل = 3 نقاط',
    accentColor: '#7C3AED',
    bgGradient: 'from-violet-100 via-purple-50 to-fuchsia-100',
    slides: [
      {
        slideNumber: 1,
        id: 'story_bishop_1',
        audioKey: 'story_bishop_1',
        imageSrc: '/images/stories/story_bishop_1.webp',
        headingAr: 'صاحب القبعة المدبّبة!',
        bodyAr: AUDIO_MANIFEST.story_bishop_1.textArVocalized,
        ruleTipAr: 'كل لاعب يملك فيلين: فيل للمربعات الفاتحة وفيل للداكنة.',
      },
      {
        slideNumber: 2,
        id: 'story_bishop_2',
        audioKey: 'story_bishop_2',
        imageSrc: '/images/stories/story_bishop_2.webp',
        headingAr: 'يتزحلق على الأقطار فقط!',
        bodyAr: AUDIO_MANIFEST.story_bishop_2.textArVocalized,
        ruleTipAr: 'سرّ ذكي: الفيل لا يغيّر لون مربعه أبداً طوال المباراة!',
      },
      {
        slideNumber: 3,
        id: 'story_bishop_3',
        audioKey: 'story_bishop_3',
        imageSrc: '/images/stories/story_bishop_3.webp',
        headingAr: 'جرّب الفيل واكسب الملصق!',
        bodyAr: AUDIO_MANIFEST.story_bishop_3.textArVocalized,
        ruleTipAr: 'قيمة الفيل = 3 نقاط ذهبية.',
      },
    ],
    miniAction: {
      gridSize: 3,
      start: { r: 1, c: 1 },
      validTargets: [
        { r: 0, c: 0 },
        { r: 0, c: 2 },
        { r: 2, c: 0 },
        { r: 2, c: 2 },
      ],
      promptAr: 'اضغط على مربع مضيء مائل لتحريك الفيل على نفس اللون!',
      successAr: 'ذكي جداً يا أنس! الفيل بقي على نفس اللون — قيمته 3 نقاط!',
    },
  },
  {
    piece: 'q',
    slug: 'queen',
    rank1LessonId: 'r1-l3',
    heroNameAr: 'الوزير',
    titleAr: 'حكاية الوزير الخارق',
    nicknameAr: 'أقوى بطل في المملكة',
    stickerTitleAr: 'ملصق الوزير الخارق',
    valueNumberLabel: '9',
    valueBadgeAr: 'قيمة الوزير = 9 نقاط',
    accentColor: '#DB2777',
    bgGradient: 'from-rose-100 via-pink-50 to-amber-100',
    slides: [
      {
        slideNumber: 1,
        id: 'story_queen_1',
        audioKey: 'story_queen_1',
        imageSrc: '/images/stories/story_queen_1.webp',
        headingAr: 'أقوى بطل على الرقعة!',
        bodyAr: AUDIO_MANIFEST.story_queen_1.textArVocalized,
        ruleTipAr: 'الوزير يرتدي تاج النجوم وهو كنز فريقك الكبير.',
      },
      {
        slideNumber: 2,
        id: 'story_queen_2',
        audioKey: 'story_queen_2',
        imageSrc: '/images/stories/story_queen_2.webp',
        headingAr: 'قوة القلعة + قوة الفيل!',
        bodyAr: AUDIO_MANIFEST.story_queen_2.textArVocalized,
        ruleTipAr: 'معادلة ذكية: الوزير = القلعة (مستقيم) + الفيل (مائل)!',
      },
      {
        slideNumber: 3,
        id: 'story_queen_3',
        audioKey: 'story_queen_3',
        imageSrc: '/images/stories/story_queen_3.webp',
        headingAr: 'جرّب الوزير واكسب الملصق!',
        bodyAr: AUDIO_MANIFEST.story_queen_3.textArVocalized,
        ruleTipAr: 'قيمة الوزير = 9 نقاط (أغلى قطعة بعد الملك!).',
      },
    ],
    miniAction: {
      gridSize: 3,
      start: { r: 1, c: 1 },
      validTargets: [
        { r: 0, c: 0 },
        { r: 0, c: 1 },
        { r: 0, c: 2 },
        { r: 1, c: 0 },
        { r: 1, c: 2 },
        { r: 2, c: 0 },
        { r: 2, c: 1 },
        { r: 2, c: 2 },
      ],
      promptAr: 'اضغط على أي مربع مضيء حول الوزير لينطلق بقوة!',
      successAr: 'رائع يا أنس! الوزير ينطلق في كل الاتجاهات — قيمته 9 نقاط!',
    },
  },
  {
    piece: 'k',
    slug: 'king',
    rank1LessonId: 'r1-l4',
    heroNameAr: 'الملك',
    titleAr: 'حكاية الملك الحكيم',
    nicknameAr: 'قائد المملكة الأغلى',
    stickerTitleAr: 'ملصق الملك الحكيم',
    valueNumberLabel: '∞',
    valueBadgeAr: 'قيمة الملك = لا تُقدّر بثمن ∞',
    accentColor: '#D97706',
    bgGradient: 'from-amber-100 via-yellow-50 to-orange-100',
    slides: [
      {
        slideNumber: 1,
        id: 'story_king_1',
        audioKey: 'story_king_1',
        imageSrc: '/images/stories/story_king_1.webp',
        headingAr: 'قائد المملكة الأغلى!',
        bodyAr: AUDIO_MANIFEST.story_king_1.textArVocalized,
        ruleTipAr: 'كل قطع الشطرنج تتعاون لحماية الملك من الخطر.',
      },
      {
        slideNumber: 2,
        id: 'story_king_2',
        audioKey: 'story_king_2',
        imageSrc: '/images/stories/story_king_2.webp',
        headingAr: 'خطوة واحدة آمنة فقط!',
        bodyAr: AUDIO_MANIFEST.story_king_2.textArVocalized,
        ruleTipAr: 'الملك يمشي مربعاً واحداً فقط ولا يدخل مربعاً فيه كشّ.',
      },
      {
        slideNumber: 3,
        id: 'story_king_3',
        audioKey: 'story_king_3',
        imageSrc: '/images/stories/story_king_3.webp',
        headingAr: 'احمِ الملك واكسب الملصق!',
        bodyAr: AUDIO_MANIFEST.story_king_3.textArVocalized,
        ruleTipAr: 'قيمة الملك = لا تُقدّر بثمن ∞ (حمايته سرّ الفوز!).',
      },
    ],
    miniAction: {
      gridSize: 3,
      start: { r: 1, c: 1 },
      validTargets: [
        { r: 0, c: 1 },
        { r: 1, c: 2 },
        { r: 2, c: 1 },
        { r: 2, c: 2 },
      ],
      dangerCells: [
        { r: 0, c: 0 },
        { r: 1, c: 0 },
      ],
      promptAr: 'اضغط على مربع أخضر آمن (بعيد عن الخطر الأحمر) لتحريك الملك!',
      successAr: 'بطل يا أنس! اخترت خطوة آمنة للملك — قيمته لا تُقدّر بثمن ∞!',
    },
  },
  {
    piece: 'p',
    slug: 'pawn',
    rank1LessonId: 'r1-l5',
    heroNameAr: 'البيدق',
    titleAr: 'حكاية البيدق الشجاع',
    nicknameAr: 'الجندي الصغير الحالم',
    stickerTitleAr: 'ملصق البيدق الشجاع',
    valueNumberLabel: '1',
    valueBadgeAr: 'قيمة البيدق = 1 نقطة',
    accentColor: '#16A34A',
    bgGradient: 'from-emerald-100 via-green-50 to-teal-100',
    slides: [
      {
        slideNumber: 1,
        id: 'story_pawn_1',
        audioKey: 'story_pawn_1',
        imageSrc: '/images/stories/story_pawn_1.webp',
        headingAr: 'الجندي الصغير الشجاع!',
        bodyAr: AUDIO_MANIFEST.story_pawn_1.textArVocalized,
        ruleTipAr: 'يبدأ 8 بيادق في الصف الأمامي ولا يعود البيدق للخلف أبداً.',
      },
      {
        slideNumber: 2,
        id: 'story_pawn_2',
        audioKey: 'story_pawn_2',
        imageSrc: '/images/stories/story_pawn_2.webp',
        headingAr: 'حلم الترقية إلى وزير!',
        bodyAr: AUDIO_MANIFEST.story_pawn_2.textArVocalized,
        ruleTipAr: 'يمشي للأمام، يصطاد مائلاً، ويترقّى لوزير في آخر صف!',
      },
      {
        slideNumber: 3,
        id: 'story_pawn_3',
        audioKey: 'story_pawn_3',
        imageSrc: '/images/stories/story_pawn_3.webp',
        headingAr: 'قدّم البيدق واكسب الملصق!',
        bodyAr: AUDIO_MANIFEST.story_pawn_3.textArVocalized,
        ruleTipAr: 'قيمة البيدق = 1 نقطة — لكنه يصبح وزيراً (9 نقاط) بالترقية!',
      },
    ],
    miniAction: {
      gridSize: 3,
      start: { r: 1, c: 1 },
      validTargets: [{ r: 0, c: 1 }],
      promoteOnTarget: true,
      promptAr: 'اضغط على المربع الأمامي المضيء ليصل البيدق لصف الترقية!',
      successAr: 'ممتاز يا أنس! وصل البيدق للترقية — قيمته 1 نقطة ويصبح وزيراً!',
    },
  },
  {
    piece: 'n',
    slug: 'knight',
    rank1LessonId: 'r1-l6',
    heroNameAr: 'الحصان',
    titleAr: 'حكاية الحصان القافز',
    nicknameAr: 'بطل قفزة حرف L',
    stickerTitleAr: 'ملصق الحصان القافز',
    valueNumberLabel: '3',
    valueBadgeAr: 'قيمة الحصان = 3 نقاط',
    accentColor: '#EA580C',
    bgGradient: 'from-orange-100 via-amber-50 to-yellow-100',
    slides: [
      {
        slideNumber: 1,
        id: 'story_knight_1',
        audioKey: 'story_knight_1',
        imageSrc: '/images/stories/story_knight_1.webp',
        headingAr: 'البطل القافز الوحيد!',
        bodyAr: AUDIO_MANIFEST.story_knight_1.textArVocalized,
        ruleTipAr: 'الحصان هو القطعة الوحيدة التي تقفز فوق القطع الأخرى!',
      },
      {
        slideNumber: 2,
        id: 'story_knight_2',
        audioKey: 'story_knight_2',
        imageSrc: '/images/stories/story_knight_2.webp',
        headingAr: 'قفزة حرف L السحرية!',
        bodyAr: AUDIO_MANIFEST.story_knight_2.textArVocalized,
        ruleTipAr: 'سرّ رياضي: 2 للأمام + 1 للجانب — ولون المربع يتبدل كل قفزة!',
      },
      {
        slideNumber: 3,
        id: 'story_knight_3',
        audioKey: 'story_knight_3',
        imageSrc: '/images/stories/story_knight_3.webp',
        headingAr: 'اقفز بالحصان واكسب الملصق!',
        bodyAr: AUDIO_MANIFEST.story_knight_3.textArVocalized,
        ruleTipAr: 'قيمة الحصان = 3 نقاط رائعة.',
      },
    ],
    miniAction: {
      gridSize: 5,
      start: { r: 2, c: 2 },
      obstacleCells: [
        { r: 1, c: 2 },
        { r: 2, c: 1 },
        { r: 2, c: 3 },
        { r: 3, c: 2 },
      ],
      validTargets: [
        { r: 0, c: 1 },
        { r: 0, c: 3 },
        { r: 1, c: 0 },
        { r: 1, c: 4 },
        { r: 3, c: 0 },
        { r: 3, c: 4 },
        { r: 4, c: 1 },
        { r: 4, c: 3 },
      ],
      promptAr: 'اقفز بالحصان فوق البيادق إلى أحد المربعات المضيئة بحرف L!',
      successAr: 'عبقري يا أنس! قفزة حرف L مثالية — قيمة الحصان 3 نقاط!',
    },
  },
];

export const PIECE_STORY_BY_SYMBOL: Record<PieceSymbol, PieceStoryDef> = PIECE_STORIES_DATA.reduce(
  (acc, item) => {
    acc[item.piece] = item;
    return acc;
  },
  {} as Record<PieceSymbol, PieceStoryDef>
);

export function getPieceStoryByPiece(piece: PieceSymbol): PieceStoryDef {
  return PIECE_STORY_BY_SYMBOL[piece];
}

export function getPieceStoryByRank1LessonId(lessonId: string): PieceStoryDef | null {
  return PIECE_STORIES_DATA.find((story) => story.rank1LessonId === lessonId) ?? null;
}

/**
 * Returns the piece story to auto-offer the FIRST time the child enters a Rank 1 lesson
 * (`r1-l1` through `r1-l6`). Returns null once the child has completed or skipped that story.
 */
export function shouldAutoOfferStoryForLesson(
  lessonId: string,
  progress: Pick<PlayerProgress, 'completedStories' | 'seenStoryPrompts'>
): PieceStoryDef | null {
  const story = getPieceStoryByRank1LessonId(lessonId);
  if (!story) return null;
  const completed = progress.completedStories ?? [];
  const seen = progress.seenStoryPrompts ?? [];
  if (completed.includes(story.piece) || seen.includes(story.piece)) {
    return null;
  }
  return story;
}
