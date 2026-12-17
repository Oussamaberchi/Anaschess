export type ScalePieceType = 'p' | 'n' | 'b' | 'r' | 'q';
export type ScaleLevel = 1 | 2 | 3;
export type ScaleAnswer = 'left' | 'right' | 'equal';

export const SCALE_PIECE_VALUES: Record<ScalePieceType, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
};

export const SCALE_PIECE_LABELS_AR: Record<ScalePieceType, string> = {
  p: 'البيدق',
  n: 'الحصان',
  b: 'الفيل',
  r: 'القلعة',
  q: 'الوزير',
};

export interface ScaleLevelMeta {
  level: ScaleLevel;
  titleAr: string;
  shortAr: string;
  maxSum: number;
  descriptionAr: string;
}

export const SCALE_LEVELS: ScaleLevelMeta[] = [
  {
    level: 1,
    titleAr: 'المستوى 1',
    shortAr: 'حتى 10',
    maxSum: 10,
    descriptionAr: 'قطعة واحدة مقابل قطعة أو قطعتين',
  },
  {
    level: 2,
    titleAr: 'المستوى 2',
    shortAr: 'حتى 12',
    maxSum: 12,
    descriptionAr: 'قطعتان إلى ثلاث قطع مع حالات التساوي',
  },
  {
    level: 3,
    titleAr: 'المستوى 3',
    shortAr: 'حتى 18',
    maxSum: 18,
    descriptionAr: 'تركيبات ذكية مثل الوزير مقابل قلعتين',
  },
];

export interface ScaleRound {
  id: string;
  level: ScaleLevel;
  leftPieces: ScalePieceType[];
  rightPieces: ScalePieceType[];
  leftSum: number;
  rightSum: number;
  correctAnswer: ScaleAnswer;
  /** Visual math equation aligned left-to-right under the Left Pan and Right Pan */
  equationText: string;
  leftExpression: string;
  rightExpression: string;
  operatorSymbol: '>' | '<' | '=';
}

export interface ScaleEvaluationResult {
  isCorrect: boolean;
  audioKey: 'scale_heavier_win' | 'scale_equal_win' | 'scale_retry';
  feedbackTitleAr: string;
  feedbackTextAr: string;
}

interface RawPairTemplate {
  a: ScalePieceType[];
  b: ScalePieceType[];
}

// Level 1: 1 piece vs 1–2 pieces, sums <= 10
const LEVEL_1_TEMPLATES: RawPairTemplate[] = [
  { a: ['r'], b: ['n', 'p'] },       // 5 vs 4
  { a: ['r'], b: ['b', 'p'] },       // 5 vs 4
  { a: ['n', 'b'], b: ['r'] },       // 6 vs 5
  { a: ['q'], b: ['r', 'b'] },       // 9 vs 8
  { a: ['r', 'r'], b: ['q'] },       // 10 vs 9
  { a: ['b'], b: ['p', 'p'] },       // 3 vs 2
  { a: ['n'], b: ['p', 'p'] },       // 3 vs 2
  { a: ['r'], b: ['n'] },            // 5 vs 3
  { a: ['q'], b: ['r', 'p'] },       // 9 vs 6
  { a: ['b'], b: ['n'] },            // 3 = 3 (intro equal)
  { a: ['r'], b: ['b', 'n'] },       // 5 vs 6
  { a: ['q'], b: ['n', 'b'] },       // 9 vs 6
];

// Level 2: 2–3 pieces per side, sums <= 12, rich equal balances (=)
const LEVEL_2_TEMPLATES: RawPairTemplate[] = [
  { a: ['r', 'p'], b: ['n', 'b'] },          // 6 = 6
  { a: ['r', 'n'], b: ['b', 'b', 'p'] },     // 8 vs 7
  { a: ['r', 'p', 'p'], b: ['b', 'n', 'p'] },// 7 = 7
  { a: ['q', 'p'], b: ['r', 'r'] },          // 10 = 10
  { a: ['r', 'b', 'p'], b: ['n', 'n', 'n'] },// 9 = 9
  { a: ['r', 'r'], b: ['b', 'b', 'n'] },     // 10 vs 9
  { a: ['q', 'n'], b: ['r', 'r', 'p'] },     // 12 vs 11
  { a: ['r', 'r', 'p'], b: ['q', 'p', 'p'] },// 11 = 11
  { a: ['q', 'p', 'p'], b: ['r', 'n', 'b'] },// 11 = 11
  { a: ['r', 'b'], b: ['n', 'p', 'p'] },     // 8 vs 5
  { a: ['b', 'n', 'p'], b: ['r', 'b'] },     // 7 vs 8
  { a: ['q', 'b'], b: ['r', 'n', 'b'] },     // 12 vs 11
];

// Level 3: Smart combinations up to 18 (e.g. الوزير vs قلعتان and multi-piece chess math)
const LEVEL_3_TEMPLATES: RawPairTemplate[] = [
  { a: ['q'], b: ['r', 'r'] },                     // 9 vs 10 (الوزير مقابل قلعتين!)
  { a: ['q', 'p'], b: ['r', 'r'] },                // 10 = 10
  { a: ['q', 'b'], b: ['r', 'r', 'p', 'p'] },      // 12 = 12
  { a: ['q', 'r'], b: ['r', 'r', 'n', 'p'] },      // 14 = 14
  { a: ['q', 'r'], b: ['r', 'r', 'r'] },           // 14 vs 15
  { a: ['q', 'n', 'p'], b: ['r', 'r', 'b'] },      // 13 = 13
  { a: ['q', 'b', 'n'], b: ['r', 'r', 'r'] },      // 15 = 15
  { a: ['q', 'r', 'p'], b: ['r', 'r', 'n', 'b'] }, // 15 vs 16
  { a: ['q', 'r', 'b'], b: ['r', 'r', 'r', 'p', 'p'] }, // 17 = 17
  { a: ['q', 'q'], b: ['r', 'r', 'r', 'n'] },      // 18 = 18
  { a: ['q', 'r', 'n'], b: ['q', 'b', 'b', 'p'] }, // 17 vs 16
  { a: ['q', 'q'], b: ['r', 'r', 'r', 'p', 'p'] }, // 18 vs 17
];

export function sumScalePieces(pieces: ScalePieceType[]): number {
  return pieces.reduce((acc, p) => acc + SCALE_PIECE_VALUES[p], 0);
}

export function formatSideExpression(pieces: ScalePieceType[]): string {
  const values = pieces.map((p) => SCALE_PIECE_VALUES[p]);
  if (values.length <= 1) {
    return `${values[0] ?? 0}`;
  }
  const total = values.reduce((a, b) => a + b, 0);
  return `${values.join(' + ')} = ${total}`;
}

export function formatScaleEquation(
  leftPieces: ScalePieceType[],
  rightPieces: ScalePieceType[]
): {
  leftExpression: string;
  rightExpression: string;
  operatorSymbol: '>' | '<' | '=';
  equationText: string;
} {
  const leftSum = sumScalePieces(leftPieces);
  const rightSum = sumScalePieces(rightPieces);
  const operatorSymbol: '>' | '<' | '=' =
    leftSum > rightSum ? '>' : leftSum < rightSum ? '<' : '=';

  const leftExpression = formatSideExpression(leftPieces);
  const rightExpression = formatSideExpression(rightPieces);
  const equationText = `${leftExpression} ${operatorSymbol} ${rightExpression}`;

  return {
    leftExpression,
    rightExpression,
    operatorSymbol,
    equationText,
  };
}

function deterministicHash(n: number): number {
  let x = (n ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return (x ^ (x >>> 16)) >>> 0;
}

export function generateScaleRound(
  level: ScaleLevel,
  roundIndex: number,
  seed = 42
): ScaleRound {
  const pool =
    level === 1
      ? LEVEL_1_TEMPLATES
      : level === 2
      ? LEVEL_2_TEMPLATES
      : LEVEL_3_TEMPLATES;

  // Deterministic shuffled index across each cycle so rounds never repeat consecutively
  const cycle = Math.floor(roundIndex / pool.length);
  const posInCycle = roundIndex % pool.length;
  const stride = pool.length === 12 ? 5 : 1; // coprime to 12
  const offset = deterministicHash(seed + level * 97 + cycle * 31) % pool.length;
  const templateIndex = (offset + posInCycle * stride) % pool.length;
  const template = pool[templateIndex];

  // Deterministically swap left/right pans so the heavier side alternates naturally
  const shouldSwap = (deterministicHash(seed + level * 131 + roundIndex * 17) & 1) === 1;
  const leftPieces: ScalePieceType[] = [...(shouldSwap ? template.b : template.a)];
  const rightPieces: ScalePieceType[] = [...(shouldSwap ? template.a : template.b)];

  const leftSum = sumScalePieces(leftPieces);
  const rightSum = sumScalePieces(rightPieces);
  const correctAnswer: ScaleAnswer =
    leftSum > rightSum ? 'left' : rightSum > leftSum ? 'right' : 'equal';

  const { leftExpression, rightExpression, operatorSymbol, equationText } =
    formatScaleEquation(leftPieces, rightPieces);

  return {
    id: `scale-l${level}-r${roundIndex}-${templateIndex}`,
    level,
    leftPieces,
    rightPieces,
    leftSum,
    rightSum,
    correctAnswer,
    equationText,
    leftExpression,
    rightExpression,
    operatorSymbol,
  };
}

export function evaluateScaleChoice(
  round: ScaleRound,
  choice: ScaleAnswer
): ScaleEvaluationResult {
  if (choice === round.correctAnswer) {
    if (round.correctAnswer === 'equal') {
      return {
        isCorrect: true,
        audioKey: 'scale_equal_win',
        feedbackTitleAr: 'متساويان تماماً!',
        feedbackTextAr: `رائع يا أنس! الكفتان متساويتان: ${round.leftSum} = ${round.rightSum}`,
      };
    }
    return {
      isCorrect: true,
      audioKey: 'scale_heavier_win',
      feedbackTitleAr: 'حساب عبقري يا أنس!',
      feedbackTextAr: `أحسنت! الكفة الأثقل تساوي ${Math.max(round.leftSum, round.rightSum)} مقابل ${Math.min(round.leftSum, round.rightSum)}`,
    };
  }

  return {
    isCorrect: false,
    audioKey: 'scale_retry',
    feedbackTitleAr: 'احسبها مرة أخرى!',
    feedbackTextAr: 'اجمع نقاط كل قطعة في الكفتين ثم اختر الأثقل أو متساويان.',
  };
}
