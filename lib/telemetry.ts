import type { PieceSymbol } from 'chess.js';
import type {
  BotLevel,
  MatchMode,
  MatchRecord,
  PlayerProgress,
  PlayerSettings,
  PuzzleLevel,
  SessionRecord,
  TelemetryData,
  WorldId,
} from './chess-types';
import { PIECE_NAMES_AR } from './chess-helpers';
import { CURRICULUM_PUZZLES, WORLDS } from './curriculum';
import { LEARN_STAGES } from './learn-curriculum';
import type { LearnStage } from './learn-engine';

const STORAGE_KEYS = {
  progress: 'chess_kingdom_progress_v1',
  settings: 'chess_kingdom_settings_v1',
  telemetry: 'chess_kingdom_telemetry_v1',
} as const;

export function createInitialProgress(): PlayerProgress {
  return {
    levels: {},
    learnLevels: {},
    masteryBadges: [],
    completedStories: [],
    seenStoryPrompts: [],
    gems: 0,
    drillStreak: 0,
    bestDrillStreak: 0,
    totalDrillsSolved: 0,
    dailyDate: '',
    dailyLessonsCompleted: 0,
  };
}

export function createInitialSettings(): PlayerSettings {
  return {
    soundEnabled: true,
    voiceCoachEnabled: true,
    visionHelperEnabled: true,
    blunderGuardEnabled: true,
    showCoordinates: true,
    unlockAllLevels: false,
  };
}

export function createInitialTelemetry(): TelemetryData {
  return {
    sessionHistory: [],
    pieceStats: {
      p: { totalMoves: 0, correctPuzzleMoves: 0, errors: 0, hangingPieceBlunders: 0 },
      n: { totalMoves: 0, correctPuzzleMoves: 0, errors: 0, hangingPieceBlunders: 0 },
      b: { totalMoves: 0, correctPuzzleMoves: 0, errors: 0, hangingPieceBlunders: 0 },
      r: { totalMoves: 0, correctPuzzleMoves: 0, errors: 0, hangingPieceBlunders: 0 },
      q: { totalMoves: 0, correctPuzzleMoves: 0, errors: 0, hangingPieceBlunders: 0 },
      k: { totalMoves: 0, correctPuzzleMoves: 0, errors: 0, hangingPieceBlunders: 0 },
    },
    errorTaxonomy: {
      hangingPieceBlunders: 0,
      missedFreeCaptures: 0,
      checkIgnoredAttempts: 0,
      impulsiveErrors: 0,
    },
    decisionStats: {
      correctCount: 0,
      correctTotalMs: 0,
      wrongCount: 0,
      wrongTotalMs: 0,
    },
    struggledPuzzles: [],
    matchHistory: [],
  };
}

function safeReadJson<T>(key: string, fallback: () => T): T {
  if (typeof window === 'undefined') return fallback();
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback();
    return JSON.parse(raw) as T;
  } catch {
    return fallback();
  }
}

function safeWriteJson<T>(key: string, data: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

export function loadProgress(): PlayerProgress {
  const base = createInitialProgress();
  const parsed = safeReadJson<Partial<PlayerProgress>>(STORAGE_KEYS.progress, () => ({}));
  return {
    ...base,
    ...parsed,
    levels: { ...base.levels, ...(parsed.levels ?? {}) },
    learnLevels: { ...base.learnLevels, ...(parsed.learnLevels ?? {}) },
    masteryBadges: parsed.masteryBadges ?? base.masteryBadges,
    completedStories: parsed.completedStories ?? base.completedStories,
    seenStoryPrompts: parsed.seenStoryPrompts ?? base.seenStoryPrompts,
  };
}

export function saveProgress(progress: PlayerProgress): void {
  safeWriteJson(STORAGE_KEYS.progress, progress);
}

export function loadSettings(): PlayerSettings {
  const base = createInitialSettings();
  const parsed = safeReadJson<Partial<PlayerSettings>>(STORAGE_KEYS.settings, () => ({}));
  return { ...base, ...parsed };
}

export function saveSettings(settings: PlayerSettings): void {
  safeWriteJson(STORAGE_KEYS.settings, settings);
}

export function loadTelemetry(): TelemetryData {
  const base = createInitialTelemetry();
  const parsed = safeReadJson<Partial<TelemetryData>>(STORAGE_KEYS.telemetry, () => ({}));
  return {
    sessionHistory: parsed.sessionHistory ?? base.sessionHistory,
    pieceStats: { ...base.pieceStats, ...(parsed.pieceStats ?? {}) },
    errorTaxonomy: { ...base.errorTaxonomy, ...(parsed.errorTaxonomy ?? {}) },
    decisionStats: { ...base.decisionStats, ...(parsed.decisionStats ?? {}) },
    struggledPuzzles: parsed.struggledPuzzles ?? base.struggledPuzzles,
    matchHistory: parsed.matchHistory ?? base.matchHistory,
  };
}

export function saveTelemetry(telemetry: TelemetryData): void {
  safeWriteJson(STORAGE_KEYS.telemetry, telemetry);
}

export function resetAllStoredData(): {
  progress: PlayerProgress;
  settings: PlayerSettings;
  telemetry: TelemetryData;
} {
  const progress = createInitialProgress();
  const settings = createInitialSettings();
  const telemetry = createInitialTelemetry();
  saveProgress(progress);
  saveSettings(settings);
  saveTelemetry(telemetry);
  return { progress, settings, telemetry };
}

export function isLevelUnlocked(
  puzzle: PuzzleLevel,
  progress: PlayerProgress,
  unlockAllLevels: boolean
): boolean {
  if (unlockAllLevels) return true;
  if (puzzle.world === 1 && puzzle.order === 1) return true;

  const idx = CURRICULUM_PUZZLES.findIndex((p) => p.id === puzzle.id);
  if (idx <= 0) return true;
  const prev = CURRICULUM_PUZZLES[idx - 1];
  return Boolean(progress.levels[prev.id]?.completed);
}

export function isLearnStageUnlocked(
  stage: LearnStage,
  progress: PlayerProgress,
  unlockAllLevels: boolean
): boolean {
  if (unlockAllLevels) return true;
  if (stage.chapterOrder === 1 && stage.stageNumber === 1) return true;

  const idx = LEARN_STAGES.findIndex((s) => s.id === stage.id);
  if (idx <= 0) return true;
  const prev = LEARN_STAGES[idx - 1];
  return Boolean(progress.learnLevels[prev.id]?.completed);
}

export function getTotalStars(progress: PlayerProgress): number {
  const puzzleStars = Object.values(progress.levels).reduce((sum, lvl) => sum + (lvl.stars || 0), 0);
  const learnStars = Object.values(progress.learnLevels).reduce((sum, lvl) => sum + (lvl.stars || 0), 0);
  return puzzleStars + learnStars;
}

export function getDailyLessonsToday(
  progress: PlayerProgress,
  todayStr: string = new Date().toISOString().slice(0, 10)
): number {
  if (progress.dailyDate !== todayStr) return 0;
  return progress.dailyLessonsCompleted ?? 0;
}

export function recordDailyLessonProgress(
  progress: PlayerProgress,
  todayStr: string = new Date().toISOString().slice(0, 10)
): Pick<PlayerProgress, 'dailyDate' | 'dailyLessonsCompleted'> {
  const prevCount = getDailyLessonsToday(progress, todayStr);
  return {
    dailyDate: todayStr,
    dailyLessonsCompleted: prevCount + 1,
  };
}

export interface PuzzleAttemptEvent {
  puzzle: PuzzleLevel;
  piece: PieceSymbol;
  isCorrect: boolean;
  decisionTimeMs: number;
  isHangingBlunder?: boolean;
  missedFreeCapture?: boolean;
  checkIgnored?: boolean;
  totalAttemptsOnPuzzle: number;
  hintsUsedOnPuzzle: number;
  dateIso?: string;
}

export function recordPuzzleAttempt(
  telemetry: TelemetryData,
  event: PuzzleAttemptEvent
): TelemetryData {
  const next: TelemetryData = structuredClone(telemetry);
  const ps = next.pieceStats[event.piece];
  ps.totalMoves += 1;

  if (event.isCorrect) {
    ps.correctPuzzleMoves += 1;
    next.decisionStats.correctCount += 1;
    next.decisionStats.correctTotalMs += Math.max(200, Math.min(event.decisionTimeMs, 120000));
  } else {
    ps.errors += 1;
    next.decisionStats.wrongCount += 1;
    next.decisionStats.wrongTotalMs += Math.max(200, Math.min(event.decisionTimeMs, 120000));

    if (event.isHangingBlunder) {
      ps.hangingPieceBlunders += 1;
      next.errorTaxonomy.hangingPieceBlunders += 1;
    }
    if (event.missedFreeCapture) {
      next.errorTaxonomy.missedFreeCaptures += 1;
    }
    if (event.checkIgnored) {
      next.errorTaxonomy.checkIgnoredAttempts += 1;
    }
    if (event.decisionTimeMs < 3000) {
      next.errorTaxonomy.impulsiveErrors += 1;
    }

    if (event.totalAttemptsOnPuzzle >= 2) {
      const today = (event.dateIso ?? new Date().toISOString()).slice(0, 10);
      const existingIdx = next.struggledPuzzles.findIndex((s) => s.levelId === event.puzzle.id);
      const record = {
        levelId: event.puzzle.id,
        world: event.puzzle.world,
        title: event.puzzle.titleAr,
        fen: event.puzzle.fen,
        attempts: event.totalAttemptsOnPuzzle,
        hintsUsed: event.hintsUsedOnPuzzle,
        lastDate: today,
      };
      if (existingIdx >= 0) {
        next.struggledPuzzles[existingIdx] = {
          ...record,
          attempts: Math.max(next.struggledPuzzles[existingIdx].attempts, event.totalAttemptsOnPuzzle),
          hintsUsed: Math.max(next.struggledPuzzles[existingIdx].hintsUsed, event.hintsUsedOnPuzzle),
        };
      } else {
        next.struggledPuzzles.push(record);
      }
    }
  }

  return next;
}

export function recordMatchMove(
  telemetry: TelemetryData,
  piece: PieceSymbol,
  options: {
    decisionTimeMs: number;
    blunderGuardTriggered?: boolean;
    missedFreeCapture?: boolean;
    checkIgnored?: boolean;
  }
): TelemetryData {
  const next: TelemetryData = structuredClone(telemetry);
  const ps = next.pieceStats[piece];
  ps.totalMoves += 1;

  if (options.blunderGuardTriggered) {
    ps.hangingPieceBlunders += 1;
    next.errorTaxonomy.hangingPieceBlunders += 1;
    if (options.decisionTimeMs < 3000) {
      next.errorTaxonomy.impulsiveErrors += 1;
    }
  }
  if (options.missedFreeCapture) {
    next.errorTaxonomy.missedFreeCaptures += 1;
  }
  if (options.checkIgnored) {
    next.errorTaxonomy.checkIgnoredAttempts += 1;
  }
  return next;
}

export function recordCompletedMatch(
  telemetry: TelemetryData,
  match: Omit<MatchRecord, 'id' | 'date'>
): TelemetryData {
  const next: TelemetryData = structuredClone(telemetry);
  next.matchHistory.unshift({
    id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    date: new Date().toISOString().slice(0, 10),
    ...match,
  });
  // Keep last 50 matches
  if (next.matchHistory.length > 50) {
    next.matchHistory = next.matchHistory.slice(0, 50);
  }
  return next;
}

export function recordSessionDuration(
  telemetry: TelemetryData,
  mode: SessionRecord['mode'],
  durationMinutes: number
): TelemetryData {
  if (durationMinutes <= 0.05) return telemetry;
  const next: TelemetryData = structuredClone(telemetry);
  const today = new Date().toISOString().slice(0, 10);
  const last = next.sessionHistory[0];
  if (last && last.date === today && last.mode === mode) {
    last.durationMinutes = Number((last.durationMinutes + durationMinutes).toFixed(2));
  } else {
    next.sessionHistory.unshift({
      id: `s_${Date.now()}`,
      date: today,
      durationMinutes: Number(durationMinutes.toFixed(2)),
      mode,
    });
  }
  return next;
}

export interface ParentAnalyticsSummary {
  totalPlaytimeMinutes: number;
  accuracyPercent: number;
  avgCorrectSeconds: number;
  avgWrongSeconds: number;
  avgDecisionSeconds: number;
  weakestPiece: PieceSymbol | null;
  weakestPieceLabelAr: string;
  mostFrequentMistakeKey: keyof TelemetryData['errorTaxonomy'] | null;
  mostFrequentMistakeLabelAr: string;
  completedLevelsCount: number;
  totalStars: number;
}

const MISTAKE_LABELS_AR: Record<keyof TelemetryData['errorTaxonomy'], string> = {
  hangingPieceBlunders: 'وضع قطعة في مربع مكشوف',
  missedFreeCaptures: 'تجاهل صيد قطعة مجانية',
  checkIgnoredAttempts: 'محاولة اللعب أثناء الكش',
  impulsiveErrors: 'التسرع في أقل من 3 ثوانٍ',
};

export function computeParentSummary(
  telemetry: TelemetryData,
  progress: PlayerProgress
): ParentAnalyticsSummary {
  const totalPlaytimeMinutes = Number(
    telemetry.sessionHistory.reduce((acc, s) => acc + s.durationMinutes, 0).toFixed(1)
  );

  const { correctCount, correctTotalMs, wrongCount, wrongTotalMs } = telemetry.decisionStats;
  const totalAttempts = correctCount + wrongCount;
  const accuracyPercent = totalAttempts > 0 ? Math.round((correctCount / totalAttempts) * 100) : 0;

  const avgCorrectSeconds = correctCount > 0 ? Number((correctTotalMs / correctCount / 1000).toFixed(1)) : 0;
  const avgWrongSeconds = wrongCount > 0 ? Number((wrongTotalMs / wrongCount / 1000).toFixed(1)) : 0;
  const avgDecisionSeconds =
    totalAttempts > 0
      ? Number(((correctTotalMs + wrongTotalMs) / totalAttempts / 1000).toFixed(1))
      : 0;

  // Weakest piece (highest error+blunder rate among pieces with >= 1 move)
  let weakestPiece: PieceSymbol | null = null;
  let worstScore = -1;
  (Object.keys(telemetry.pieceStats) as PieceSymbol[]).forEach((piece) => {
    const st = telemetry.pieceStats[piece];
    if (st.totalMoves === 0) return;
    const mistakeRate = (st.errors + st.hangingPieceBlunders) / st.totalMoves;
    if (mistakeRate > worstScore && st.errors + st.hangingPieceBlunders > 0) {
      worstScore = mistakeRate;
      weakestPiece = piece;
    }
  });

  // Most frequent mistake type
  let mostFrequentMistakeKey: keyof TelemetryData['errorTaxonomy'] | null = null;
  let maxMistakeCount = 0;
  (Object.keys(telemetry.errorTaxonomy) as Array<keyof TelemetryData['errorTaxonomy']>).forEach((k) => {
    if (telemetry.errorTaxonomy[k] > maxMistakeCount) {
      maxMistakeCount = telemetry.errorTaxonomy[k];
      mostFrequentMistakeKey = k;
    }
  });

  const completedLevelsCount = Object.values(progress.levels).filter((l) => l.completed).length;

  return {
    totalPlaytimeMinutes,
    accuracyPercent,
    avgCorrectSeconds,
    avgWrongSeconds,
    avgDecisionSeconds,
    weakestPiece,
    weakestPieceLabelAr: weakestPiece ? PIECE_NAMES_AR[weakestPiece] : 'لا يوجد حتى الآن',
    mostFrequentMistakeKey,
    mostFrequentMistakeLabelAr: mostFrequentMistakeKey
      ? MISTAKE_LABELS_AR[mostFrequentMistakeKey]
      : 'ممتاز — لا أخطاء متكررة',
    completedLevelsCount,
    totalStars: getTotalStars(progress),
  };
}

const MATCH_MODE_LABELS: Record<MatchMode, string> = {
  pawns: 'حرب الجنود والملوك',
  rooks: 'معركة القلاع',
  minors: 'معركة الفرسان والأفيال',
  full: 'المباراة الحقيقية الكاملة',
};

const BOT_LABELS: Record<BotLevel, string> = {
  cat: 'القط المشاكس (~250 Elo)',
  robot: 'الروبوت اللطيف (~500 Elo)',
  knight: 'الفارس الشجاع (~800 Elo)',
  champion: 'البطل الحكيم (~1100 Elo)',
  fox: 'الفارس الشجاع (~800 Elo)',
  owl: 'البطل الحكيم (~1100 Elo)',
};

export function generateMarkdownReport(
  telemetry: TelemetryData,
  progress: PlayerProgress,
  dateStr: string = new Date().toISOString().slice(0, 10)
): string {
  const summary = computeParentSummary(telemetry, progress);
  const { errorTaxonomy } = telemetry;

  const worldRows = WORLDS.map((w) => {
    const worldPuzzles = CURRICULUM_PUZZLES.filter((p) => p.world === w.id);
    const done = worldPuzzles.filter((p) => progress.levels[p.id]?.completed).length;
    const stars = worldPuzzles.reduce((s, p) => s + (progress.levels[p.id]?.stars ?? 0), 0);
    return `| العالم ${w.id}: ${w.titleAr} | ${done}/6 | ${stars}/18 ⭐ |`;
  }).join('\n');

  const pieceRows = (Object.keys(telemetry.pieceStats) as PieceSymbol[])
    .map((p) => {
      const st = telemetry.pieceStats[p];
      return `| ${PIECE_NAMES_AR[p]} (${p.toUpperCase()}) | ${st.totalMoves} | ${st.correctPuzzleMoves} | ${st.errors} | ${st.hangingPieceBlunders} |`;
    })
    .join('\n');

  const struggledLines =
    telemetry.struggledPuzzles.length > 0
      ? telemetry.struggledPuzzles
          .map(
            (s) =>
              `- **${s.title}** (${s.levelId} · العالم ${s.world}) — محاولات: ${s.attempts} · تلميحات: ${s.hintsUsed} · آخر تاريخ: ${s.lastDate}\n  \`FEN: ${s.fen}\``
          )
          .join('\n')
      : '- لا توجد ألغاز متعثرة (فشل مرتين فأكثر) حتى الآن.';

  const last5Matches = telemetry.matchHistory.slice(0, 5);
  const matchLines =
    last5Matches.length > 0
      ? last5Matches
          .map(
            (m, i) =>
              `### ${i + 1}. ${MATCH_MODE_LABELS[m.mode]} ضد ${BOT_LABELS[m.botLevel]} (${m.date})\n- النتيجة: **${m.result === 'win' ? 'فوز' : m.result === 'loss' ? 'خسارة' : 'تعادل'}** | النقلات: ${m.totalMoves} | تنبيهات حارس التسرع: ${m.blundersTriggered}\n\`\`\`pgn\n${m.pgn || '(لا توجد نقلات مسجلة)'}\n\`\`\``
          )
          .join('\n\n')
      : 'لا توجد مباريات مكتملة مسجلة بعد.';

  const impulsivityRatio =
    telemetry.decisionStats.wrongCount > 0
      ? Math.round((errorTaxonomy.impulsiveErrors / telemetry.decisionStats.wrongCount) * 100)
      : 0;

  return `# تقرير تقدم البطل في الشطرنج (${dateStr})
# Chess Learning Progress Report

## 1. نظرة عامة (Player Overview)
- **المراحل المكتملة**: ${summary.completedLevelsCount} / 36 مرحلة
- **مجموع النجوم**: ${summary.totalStars} / 108 ⭐
- **الجواهر المكتسبة**: ${progress.gems} 💎 (أفضل سلسلة تحدي سريع: ${progress.bestDrillStreak})
- **إجمالي وقت اللعب المسجل**: ${summary.totalPlaytimeMinutes} دقيقة
- **دقة حل الألغاز**: ${summary.accuracyPercent}%
- **متوسط وقت التفكير**: ${summary.avgDecisionSeconds} ثانية (الصحيحة: ${summary.avgCorrectSeconds} ث · الخاطئة: ${summary.avgWrongSeconds} ث)
- **أضعف قطعة تحتاج لتدريب**: ${summary.weakestPieceLabelAr}
- **أكثر خطأ متكرر**: ${summary.mostFrequentMistakeLabelAr}

## 2. التقدم عبر العوالم الستة (Curriculum Progress)
| العالم | المراحل المكتملة | النجوم |
| --- | :---: | :---: |
${worldRows}

## 3. إتقان القطع (Piece Mastery Table)
| القطعة | إجمالي النقلات | نقلات ألغاز صحيحة | الأخطاء | أخطاء المربع المكشوف |
| --- | :---: | :---: | :---: | :---: |
${pieceRows}

## 4. تصنيف الأخطاء وتحليل التسرع (Error Breakdown & Impulsivity)
- **نقلات لمربعات مكشوفة (Hanging Piece Blunders)**: ${errorTaxonomy.hangingPieceBlunders}
- **تجاهل صيد قطعة مجانية (Missed Free Captures)**: ${errorTaxonomy.missedFreeCaptures}
- **محاولة اللعب مع تجاهل الكش (Check Ignored)**: ${errorTaxonomy.checkIgnoredAttempts}
- **أخطاء التسرع (< 3 ثوانٍ) (Impulsive Errors)**: ${errorTaxonomy.impulsiveErrors} (${impulsivityRatio}% من إجمالي الأخطاء)

## 5. الألغاز التي تطلبت محاولات إضافية (Struggled FENs)
${struggledLines}

## 6. آخر 5 مباريات حقيقية (Last 5 Match PGNs)
${matchLines}

---

## 7. موجه جاهز للذكاء الاصطناعي (Ready-Made AI Coaching Prompt)
> انسخ هذا الملف كاملاً والصقه في مساعدك الذكي مع الرسالة التالية:

\`\`\`text
أنت مدرب شطرنج محترف للأطفال (تخصص عمر 5–6 سنوات).
البيانات أعلاه تمثل أداء طفلي الحقيقي على رقعة 8×8.
المطلوب منك:
1. تحليل نقاط القوة والضعف بناءً على جدول القطع وتصنيف الأخطاء ومعدل التسرع (< 3 ثوانٍ).
2. وضع خطة تدريب أسبوعية عملية وممتعة (10 دقائق يومياً لمدة 7 أيام) تركز على أضعف قطعة وأكثر خطأ متكرر.
3. اقتراح 3 تمارين تطبيقية على الرقعة الحقيقية (أو عبر الألغاز ذات الـ FEN المتعثر أعلاه) مع نصائح تربوية للأب لتشجيع الطفل دون ضغط.
\`\`\`
`;
}

export function generateJsTelemetryExport(
  telemetry: TelemetryData,
  progress: PlayerProgress,
  dateStr: string = new Date().toISOString().slice(0, 10)
): string {
  const payload = {
    exportedAt: dateStr,
    summary: computeParentSummary(telemetry, progress),
    progress,
    telemetry,
  };
  return `// Chess Kingdom Telemetry Export (${dateStr})\nexport const chessPlayerData = ${JSON.stringify(payload, null, 2)};\n`;
}

export function getWorldIdList(): WorldId[] {
  return [1, 2, 3, 4, 5, 6];
}
