import type { Square } from 'chess.js';
import {
  ALL_ACADEMY_LESSONS,
  type AcademyDrill,
  type AcademyLesson,
  type DrillGoalType,
} from '@/src/data/curriculum';
import { CURRICULUM_PUZZLES } from '@/lib/curriculum';
import type { PuzzleLevel } from '@/lib/chess-types';

export const LEARNING_STATS_STORAGE_KEY = 'anaschess_learning_stats_v1';

export type ChessSkillId =
  | 'rook'
  | 'bishop'
  | 'queen'
  | 'king'
  | 'pawn'
  | 'knight'
  | 'safe_capture'
  | 'check'
  | 'checkmate'
  | 'tactics'
  | 'scale';

export interface SkillDefinition {
  id: ChessSkillId;
  labelAr: string;
  labelVocalizedAr: string;
  shortDescAr: string;
}

export const CHESS_SKILLS: SkillDefinition[] = [
  { id: 'rook', labelAr: 'القلعة', labelVocalizedAr: 'القَلْعَة', shortDescAr: 'الحركة المستقيمة للقلعة' },
  { id: 'bishop', labelAr: 'الفيل', labelVocalizedAr: 'الفِيل', shortDescAr: 'الأقطار وحماية اللون' },
  { id: 'queen', labelAr: 'الوزير', labelVocalizedAr: 'الوَزِير', shortDescAr: 'حركة الوزير في كل الاتجاهات' },
  { id: 'king', labelAr: 'الملك', labelVocalizedAr: 'المَلِك', shortDescAr: 'خطوة الملك والأمان والتبييت' },
  { id: 'pawn', labelAr: 'البيدق', labelVocalizedAr: 'البَيْدَق', shortDescAr: 'التقدم والالتقاط والترقية' },
  { id: 'knight', labelAr: 'الحصان', labelVocalizedAr: 'الحِصَان', shortDescAr: 'قفزة حرف L الذكية' },
  { id: 'safe_capture', labelAr: 'الأكل الآمن', labelVocalizedAr: 'الأَكْلُ الآمِن', shortDescAr: 'التقاط القطع وحماية القطع' },
  { id: 'check', labelAr: 'الكش', labelVocalizedAr: 'الكِشّ', shortDescAr: 'إعطاء الكش والهروب منه' },
  { id: 'checkmate', labelAr: 'كش مات', labelVocalizedAr: 'كِشّ مَات', shortDescAr: 'حسم الدور وتجنب التعادل' },
  { id: 'tactics', labelAr: 'التكتيك', labelVocalizedAr: 'التَّكْتِيك', shortDescAr: 'الشوكة والتثبيت والسيخ' },
  { id: 'scale', labelAr: 'الميزان', labelVocalizedAr: 'المِيزَان', shortDescAr: 'قيم القطع والحساب الذهني' },
];

export const SKILL_MAP: Record<ChessSkillId, SkillDefinition> = Object.fromEntries(
  CHESS_SKILLS.map((s) => [s.id, s])
) as Record<ChessSkillId, SkillDefinition>;

/** Spaced Repetition intervals in days: 1 day -> 3 days -> 7 days -> Mastered */
export const SRS_INTERVAL_DAYS = [1, 3, 7] as const;
export const DAY_MS = 24 * 60 * 60 * 1000;

export interface SkillStatRecord {
  attempts: number;
  firstTrySolves: number;
  mistakeOrHintSolves: number;
  lastPracticedAt: number | null;
}

export type SrsSourceType = 'academy' | 'puzzle' | 'quick';

export interface SrsQueueItem {
  drillId: string;
  source: SrsSourceType;
  lessonId?: string;
  skillId: ChessSkillId;
  /** 0 = 1d, 1 = 3d, 2 = 7d, 3 = Mastered */
  stage: 0 | 1 | 2 | 3;
  mastered: boolean;
  /** Same-day quick retry flag for drills missed today */
  quickRetry: boolean;
  nextReviewAt: number;
  lastReviewedAt: number;
  mistakesTotal: number;
}

export interface LearningStatsState {
  version: 1;
  skills: Record<ChessSkillId, SkillStatRecord>;
  srsQueue: Record<string, SrsQueueItem>;
  totalReviewsCompleted: number;
  lastReviewCompletedAt: number | null;
}

export interface SkillRadarItem {
  skillId: ChessSkillId;
  labelAr: string;
  labelVocalizedAr: string;
  shortDescAr: string;
  attempts: number;
  firstTrySolves: number;
  accuracyPct: number | null;
  isWeakest: boolean;
}

export function createInitialLearningStats(): LearningStatsState {
  const skills = {} as Record<ChessSkillId, SkillStatRecord>;
  for (const s of CHESS_SKILLS) {
    skills[s.id] = {
      attempts: 0,
      firstTrySolves: 0,
      mistakeOrHintSolves: 0,
      lastPracticedAt: null,
    };
  }
  return {
    version: 1,
    skills,
    srsQueue: {},
    totalReviewsCompleted: 0,
    lastReviewCompletedAt: null,
  };
}

export function loadLearningStats(): LearningStatsState {
  const base = createInitialLearningStats();
  if (typeof window === 'undefined') return base;
  try {
    const raw = window.localStorage.getItem(LEARNING_STATS_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<LearningStatsState>;
    const mergedSkills = { ...base.skills };
    if (parsed.skills && typeof parsed.skills === 'object') {
      for (const s of CHESS_SKILLS) {
        const rec = parsed.skills[s.id];
        if (rec && typeof rec.attempts === 'number') {
          mergedSkills[s.id] = {
            attempts: Math.max(0, rec.attempts),
            firstTrySolves: Math.max(0, rec.firstTrySolves ?? 0),
            mistakeOrHintSolves: Math.max(0, rec.mistakeOrHintSolves ?? 0),
            lastPracticedAt: typeof rec.lastPracticedAt === 'number' ? rec.lastPracticedAt : null,
          };
        }
      }
    }
    return {
      version: 1,
      skills: mergedSkills,
      srsQueue:
        parsed.srsQueue && typeof parsed.srsQueue === 'object' ? parsed.srsQueue : {},
      totalReviewsCompleted:
        typeof parsed.totalReviewsCompleted === 'number' ? parsed.totalReviewsCompleted : 0,
      lastReviewCompletedAt:
        typeof parsed.lastReviewCompletedAt === 'number' ? parsed.lastReviewCompletedAt : null,
    };
  } catch {
    return base;
  }
}

export function saveLearningStats(stats: LearningStatsState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LEARNING_STATS_STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore quota errors cleanly in offline mode
  }
}

export function resetLearningStats(): LearningStatsState {
  const fresh = createInitialLearningStats();
  saveLearningStats(fresh);
  return fresh;
}

/**
 * Infers one of the 11 canonical chess skills from any Academy lesson/drill.
 */
export function inferSkillFromAcademy(
  lesson: Pick<AcademyLesson, 'id' | 'rankId' | 'focusPiece'>,
  drill?: Pick<AcademyDrill, 'goalType' | 'audioKey'>
): ChessSkillId {
  // Exact lesson mappings first
  if (lesson.id === 'r1-l1') return 'rook';
  if (lesson.id === 'r1-l2') return 'bishop';
  if (lesson.id === 'r1-l3') return 'queen';
  if (lesson.id === 'r1-l4') return 'king';
  if (lesson.id === 'r1-l5') return 'pawn';
  if (lesson.id === 'r1-l6') return 'knight';

  if (lesson.id === 'r2-l2') return 'scale'; // قيمة القطع
  if (lesson.rankId === 2) return 'safe_capture';

  if (lesson.id === 'r3-l5') return 'pawn'; // ترقية البيدق
  if (lesson.id === 'r3-l6') return 'king'; // التبييت الآمن
  if (lesson.rankId === 3) return 'check';

  if (lesson.rankId === 4) return 'checkmate';
  if (lesson.rankId === 5) return 'tactics';

  // Synthetic focused lessons carry their target skill id inside `focused-<skillId>`
  if (lesson.id.startsWith('focused-')) {
    const candidate = lesson.id.replace('focused-', '') as ChessSkillId;
    if (candidate in SKILL_MAP) return candidate;
  }

  // Fallback by drill goalType, audioKey, or focusPiece
  const goal: DrillGoalType | undefined = drill?.goalType;
  if (goal === 'checkmate_in_1' || drill?.audioKey === 'mate_in_1') return 'checkmate';
  if (
    drill?.audioKey === 'give_check' ||
    drill?.audioKey === 'escape_check' ||
    drill?.audioKey === 'block_check' ||
    drill?.audioKey === 'capture_checker'
  ) {
    return 'check';
  }
  if (goal === 'capture_target') return 'safe_capture';

  if (lesson.focusPiece === 'r') return 'rook';
  if (lesson.focusPiece === 'b') return 'bishop';
  if (lesson.focusPiece === 'q') return 'queen';
  if (lesson.focusPiece === 'k') return 'king';
  if (lesson.focusPiece === 'p') return 'pawn';
  if (lesson.focusPiece === 'n') return 'knight';

  return 'tactics';
}

/**
 * Infers one of the 11 canonical skills from an Adventure Map / Quick Drill PuzzleLevel.
 */
export function inferSkillFromPuzzle(puzzle: PuzzleLevel): ChessSkillId {
  if (
    puzzle.goalType === 'mate-in-1' ||
    puzzle.goalType === 'ladder-mate' ||
    puzzle.goalType === 'mate-avoid-stalemate'
  ) {
    return 'checkmate';
  }
  if (puzzle.goalType === 'check-escape') return 'check';
  if (puzzle.goalType === 'promotion') return 'pawn';
  if (puzzle.goalType === 'castling') return 'king';
  if (puzzle.goalType === 'safe-capture' || puzzle.goalType === 'defend-or-escape') {
    return 'safe_capture';
  }
  if (
    puzzle.goalType === 'fork' ||
    puzzle.goalType === 'pin' ||
    puzzle.goalType === 'center-development'
  ) {
    return 'tactics';
  }
  if (puzzle.world === 4) return 'checkmate';
  if (puzzle.world === 3) return 'check';
  if (puzzle.world >= 5) return 'tactics';
  return 'safe_capture';
}

export interface RecordDrillOutcomeInput {
  drillId: string;
  skillId: ChessSkillId;
  firstTry: boolean;
  /** Whether this drill can be queued into SRS (board drills & puzzles = true; procedural scale math = false) */
  enqueueInSrs?: boolean;
  source?: SrsSourceType;
  lessonId?: string;
  nowMs?: number;
}

/**
 * Pure state transition: records a completed drill/round outcome into skill accuracy stats
 * AND updates the Spaced Repetition (SRS) queue (1d -> 3d -> 7d -> Mastered + same-day quick retry).
 */
export function recordDrillOutcome(
  prev: LearningStatsState,
  input: RecordDrillOutcomeInput
): LearningStatsState {
  const now = input.nowMs ?? Date.now();
  const prevSkill = prev.skills[input.skillId] ?? {
    attempts: 0,
    firstTrySolves: 0,
    mistakeOrHintSolves: 0,
    lastPracticedAt: null,
  };

  const nextSkill: SkillStatRecord = {
    attempts: prevSkill.attempts + 1,
    firstTrySolves: prevSkill.firstTrySolves + (input.firstTry ? 1 : 0),
    mistakeOrHintSolves: prevSkill.mistakeOrHintSolves + (input.firstTry ? 0 : 1),
    lastPracticedAt: now,
  };

  const nextSrsQueue = { ...prev.srsQueue };
  const existingItem = nextSrsQueue[input.drillId];
  const allowSrs = input.enqueueInSrs ?? true;

  if (!input.firstTry && allowSrs) {
    // Any drill solved only after a mistake or hint enters/resets at Stage 0 (1-day interval + quick retry)
    nextSrsQueue[input.drillId] = {
      drillId: input.drillId,
      source: input.source ?? existingItem?.source ?? 'academy',
      lessonId: input.lessonId ?? existingItem?.lessonId,
      skillId: input.skillId,
      stage: 0,
      mastered: false,
      quickRetry: true,
      nextReviewAt: now + SRS_INTERVAL_DAYS[0] * DAY_MS,
      lastReviewedAt: now,
      mistakesTotal: (existingItem?.mistakesTotal ?? 0) + 1,
    };
  } else if (input.firstTry && existingItem && !existingItem.mastered) {
    // Solved cleanly on first try while tracked in SRS!
    const isScheduledDue = now >= existingItem.nextReviewAt;

    if (isScheduledDue) {
      // Promote along the 1d -> 3d -> 7d -> Mastered ladder
      if (existingItem.stage === 0) {
        nextSrsQueue[input.drillId] = {
          ...existingItem,
          stage: 1,
          mastered: false,
          quickRetry: false,
          nextReviewAt: now + SRS_INTERVAL_DAYS[1] * DAY_MS, // 3 days
          lastReviewedAt: now,
        };
      } else if (existingItem.stage === 1) {
        nextSrsQueue[input.drillId] = {
          ...existingItem,
          stage: 2,
          mastered: false,
          quickRetry: false,
          nextReviewAt: now + SRS_INTERVAL_DAYS[2] * DAY_MS, // 7 days
          lastReviewedAt: now,
        };
      } else {
        // Stage 2 -> Mastered!
        nextSrsQueue[input.drillId] = {
          ...existingItem,
          stage: 3,
          mastered: true,
          quickRetry: false,
          nextReviewAt: now,
          lastReviewedAt: now,
        };
      }
    } else if (existingItem.quickRetry) {
      // Cleared from same-day quick retry list, while preserving its scheduled 1-day SRS check
      nextSrsQueue[input.drillId] = {
        ...existingItem,
        quickRetry: false,
        lastReviewedAt: now,
      };
    }
  }

  return {
    ...prev,
    skills: {
      ...prev.skills,
      [input.skillId]: nextSkill,
    },
    srsQueue: nextSrsQueue,
  };
}

/**
 * Convenience helper that loads -> updates -> persists to localStorage in one call.
 */
export function trackDrillOutcomeOffline(input: RecordDrillOutcomeInput): LearningStatsState {
  const current = loadLearningStats();
  const updated = recordDrillOutcome(current, input);
  saveLearningStats(updated);
  return updated;
}

export function markSrsReviewSessionFinished(
  prev: LearningStatsState,
  nowMs = Date.now()
): LearningStatsState {
  return {
    ...prev,
    totalReviewsCompleted: prev.totalReviewsCompleted + 1,
    lastReviewCompletedAt: nowMs,
  };
}

/** Returns strictly due SRS items (nextReviewAt <= nowMs and not yet mastered). */
export function getDueSrsItems(
  stats: LearningStatsState,
  nowMs = Date.now()
): SrsQueueItem[] {
  return Object.values(stats.srsQueue)
    .filter((item) => !item.mastered && item.nextReviewAt <= nowMs)
    .sort((a, b) => a.nextReviewAt - b.nextReviewAt);
}

/** Returns optional same-day quick retry items (missed today, not yet retried cleanly). */
export function getQuickRetryItems(stats: LearningStatsState): SrsQueueItem[] {
  return Object.values(stats.srsQueue)
    .filter((item) => !item.mastered && item.quickRetry)
    .sort((a, b) => b.lastReviewedAt - a.lastReviewedAt);
}

/**
 * Combined Daily Review Queue shown on "مراجعة اليوم":
 * prioritizes strictly due SRS items first, then optional same-day quick retries.
 */
export function getDailyReviewQueue(
  stats: LearningStatsState,
  nowMs = Date.now(),
  maxItems = 8
): {
  dueItems: SrsQueueItem[];
  quickRetryItems: SrsQueueItem[];
  combined: SrsQueueItem[];
} {
  const dueItems = getDueSrsItems(stats, nowMs);
  const dueIds = new Set(dueItems.map((i) => i.drillId));
  const quickRetryItems = getQuickRetryItems(stats).filter((i) => !dueIds.has(i.drillId));
  const combined = [...dueItems, ...quickRetryItems].slice(0, maxItems);
  return { dueItems, quickRetryItems, combined };
}

/**
 * Computes 0-100% accuracy per skill and highlights the weakest 1-2 practiced skills in amber.
 */
export function getSkillRadarMetrics(stats: LearningStatsState): SkillRadarItem[] {
  const raw = CHESS_SKILLS.map((def) => {
    const rec = stats.skills[def.id] ?? {
      attempts: 0,
      firstTrySolves: 0,
      mistakeOrHintSolves: 0,
      lastPracticedAt: null,
    };
    const accuracyPct =
      rec.attempts > 0 ? Math.round((rec.firstTrySolves / rec.attempts) * 100) : null;
    return {
      skillId: def.id,
      labelAr: def.labelAr,
      labelVocalizedAr: def.labelVocalizedAr,
      shortDescAr: def.shortDescAr,
      attempts: rec.attempts,
      firstTrySolves: rec.firstTrySolves,
      accuracyPct,
      isWeakest: false,
    };
  });

  // Identify weakest 1-2 practiced skills (sorted by lowest accuracy, then most attempts)
  const practiced = raw
    .filter((item) => item.attempts > 0 && item.accuracyPct !== null)
    .sort((a, b) => {
      if ((a.accuracyPct ?? 100) !== (b.accuracyPct ?? 100)) {
        return (a.accuracyPct ?? 100) - (b.accuracyPct ?? 100);
      }
      return b.attempts - a.attempts;
    });

  const weakCount = practiced.length >= 2 ? 2 : practiced.length;
  const weakIds = new Set(practiced.slice(0, weakCount).map((p) => p.skillId));

  return raw.map((item) => ({
    ...item,
    isWeakest: weakIds.has(item.skillId),
  }));
}

/**
 * Picks the single lowest-accuracy skill for the 1-tap "إنشاء جلسة مركّزة لأضعف مهارة" button.
 */
export function getWeakestSkill(stats: LearningStatsState): SkillRadarItem {
  const radar = getSkillRadarMetrics(stats);
  const practiced = radar
    .filter((item) => item.attempts > 0 && item.accuracyPct !== null)
    .sort((a, b) => {
      if ((a.accuracyPct ?? 100) !== (b.accuracyPct ?? 100)) {
        return (a.accuracyPct ?? 100) - (b.accuracyPct ?? 100);
      }
      return b.attempts - a.attempts;
    });

  if (practiced.length > 0) {
    return practiced[0];
  }
  return radar.find((r) => r.skillId === 'safe_capture') ?? radar[0];
}

// ==================== RESOLVING & BUILDING PRACTICE SESSIONS ====================

function convertPuzzleToAcademyDrill(puzzle: PuzzleLevel): AcademyDrill {
  const bestMoves = puzzle.acceptedMoves.map((m) => ({
    from: m.from as Square,
    to: m.to as Square,
    promotion: m.promotion as 'q' | 'r' | 'b' | 'n' | undefined,
  }));
  const isMate =
    puzzle.goalType === 'mate-in-1' ||
    puzzle.goalType === 'ladder-mate' ||
    puzzle.goalType === 'mate-avoid-stalemate';
  const isCheck = puzzle.goalType === 'check-escape';
  const isCapture =
    puzzle.goalType === 'safe-capture' || puzzle.goalType === 'defend-or-escape';

  return {
    id: puzzle.id,
    titleAr: puzzle.titleAr,
    fen: puzzle.fen,
    goalType: isMate ? 'checkmate_in_1' : isCapture ? 'capture_target' : 'best_move',
    instructionAr: puzzle.goalAr,
    hintAr: puzzle.hintAr,
    audioKey: isCheck ? 'escape_check' : isMate ? 'mate_in_1' : 'capture_free',
    bestMoves,
    showLegalDotsByDefault: true,
  };
}

const DRILL_LOOKUP: Map<string, AcademyDrill> = (() => {
  const map = new Map<string, AcademyDrill>();
  for (const lesson of ALL_ACADEMY_LESSONS) {
    for (const drill of lesson.drills) {
      if (!map.has(drill.id)) {
        map.set(drill.id, drill);
      }
    }
  }
  for (const puzzle of CURRICULUM_PUZZLES) {
    if (!map.has(puzzle.id)) {
      map.set(puzzle.id, convertPuzzleToAcademyDrill(puzzle));
    }
  }
  return map;
})();

export function resolveSrsDrillById(drillId: string): AcademyDrill | null {
  return DRILL_LOOKUP.get(drillId) ?? null;
}

/**
 * Builds a playable Daily SRS Review AcademyLesson from queued SRS / quick-retry items.
 */
export function buildSrsReviewLesson(items: SrsQueueItem[]): AcademyLesson | null {
  const resolvedDrills: AcademyDrill[] = [];
  for (const item of items) {
    const drill = resolveSrsDrillById(item.drillId);
    if (drill) {
      resolvedDrills.push(drill);
    }
  }
  if (resolvedDrills.length === 0) return null;

  return {
    id: 'srs-daily-review',
    rankId: 1,
    order: 1,
    titleAr: 'مراجعة اليوم الذكية',
    subtitleAr: `تثبيت ${resolvedDrills.length} تحديات في الذاكرة طويلة المدى`,
    drills: resolvedDrills,
    introDemoCaptionAr: 'هيا يا أنس نراجع التحديات السابقة بذكاء!',
  };
}

/**
 * Builds a 6-drill Focused Practice Session targeting the chosen weakest skill.
 */
export function buildFocusedSkillLesson(skillId: ChessSkillId): AcademyLesson {
  const skillDef = SKILL_MAP[skillId];
  const matched: AcademyDrill[] = [];

  // Collect drills matching this exact skill from Ranks 1-5 regular lessons
  for (const lesson of ALL_ACADEMY_LESSONS) {
    if (lesson.isBoss || lesson.rankId === 6) continue;
    const inferred = inferSkillFromAcademy(lesson);
    if (inferred === skillId) {
      for (const drill of lesson.drills) {
        if (!matched.some((d) => d.id === drill.id)) {
          matched.push(drill);
        }
      }
    }
  }

  // Spread selection across difficulty (early, mid, advanced) up to exactly 6 drills
  let picked: AcademyDrill[] = [];
  if (matched.length >= 6) {
    const step = Math.max(1, Math.floor(matched.length / 6));
    for (let i = 0; i < matched.length && picked.length < 6; i += step) {
      picked.push(matched[i]);
    }
    for (const d of matched) {
      if (picked.length >= 6) break;
      if (!picked.some((p) => p.id === d.id)) picked.push(d);
    }
  } else {
    picked = [...matched];
    // Pad from Rank 2 safe capture drills if ever fewer than 6
    const fallbackLesson = ALL_ACADEMY_LESSONS.find((l) => l.id === 'r2-l1') ?? ALL_ACADEMY_LESSONS[0];
    for (const d of fallbackLesson.drills) {
      if (picked.length >= 6) break;
      if (!picked.some((p) => p.id === d.id)) picked.push(d);
    }
  }

  const finalDrills = picked.slice(0, 6);

  return {
    id: `focused-${skillId}`,
    rankId: 2,
    order: 1,
    titleAr: `جلسة مركّزة: ${skillDef.labelAr}`,
    subtitleAr: `6 تدريبات ذكية لتقوية مهارة ${skillDef.labelAr}`,
    drills: finalDrills,
    introDemoCaptionAr: `جلسة مركّزة لتقوية مهارة ${skillDef.labelAr} يا أنس!`,
  };
}
