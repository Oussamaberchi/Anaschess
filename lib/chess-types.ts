import type { PieceSymbol, Square, Color } from 'chess.js';

export type WorldId = 1 | 2 | 3 | 4 | 5 | 6;

export type AppTab = 'learn' | 'map' | 'match' | 'drill' | 'parent';

export type BotLevel = 'cat' | 'robot' | 'knight' | 'champion' | 'fox' | 'owl';

export type MatchMode = 'pawns' | 'rooks' | 'minors' | 'full';

export type PuzzleGoalType =
  | 'safe-capture'
  | 'defend-or-escape'
  | 'check-escape'
  | 'mate-in-1'
  | 'ladder-mate'
  | 'promotion'
  | 'castling'
  | 'mate-avoid-stalemate'
  | 'fork'
  | 'pin'
  | 'center-development';

export interface SimpleMove {
  from: Square;
  to: Square;
  promotion?: 'q' | 'r' | 'b' | 'n';
}

export interface LadderStep {
  acceptedMoves: SimpleMove[];
  botReply?: SimpleMove;
}

export interface PuzzleLevel {
  id: string;
  world: WorldId;
  order: number;
  titleAr: string;
  goalAr: string;
  hintAr: string;
  fen: string;
  goalType: PuzzleGoalType;
  /** Primary accepted first moves. For multi-step ladder mates, use steps[0]. */
  acceptedMoves: SimpleMove[];
  /** Optional multi-step sequence (e.g., 2-move Ladder Mate in World 4). */
  steps?: LadderStep[];
  /** Whether this puzzle can appear in the Quick Drill tab. */
  drillEligible?: boolean;
}

export interface WorldMeta {
  id: WorldId;
  titleAr: string;
  subtitleAr: string;
  badgeIcon: 'target' | 'shield' | 'crown' | 'swords' | 'sparkles' | 'trophy';
  accentColor: string;
  bgGradient: string;
  castleColor: string;
}

export interface LevelProgress {
  completed: boolean;
  stars: number; // 0 to 3
  bestAttempts: number;
}

export interface PlayerProgress {
  levels: Record<string, LevelProgress>;
  learnLevels: Record<string, LevelProgress>;
  masteryBadges: PieceSymbol[];
  /** Piece stories where Anas completed Slide 3 and earned the Hero Sticker */
  completedStories?: PieceSymbol[];
  /** Rank 1 pieces where the first-time auto-offered story prompt has already been seen/skipped */
  seenStoryPrompts?: PieceSymbol[];
  gems: number;
  drillStreak: number;
  bestDrillStreak: number;
  totalDrillsSolved: number;
  dailyDate?: string;
  dailyLessonsCompleted?: number;
}

export interface PlayerSettings {
  soundEnabled: boolean;
  voiceCoachEnabled: boolean;
  visionHelperEnabled: boolean; // Red warning shields & green legal moves
  blunderGuardEnabled: boolean; // "حارس التسرع"
  showCoordinates: boolean; // a-h / 1-8
  unlockAllLevels: boolean;
}

export interface PieceStat {
  totalMoves: number;
  correctPuzzleMoves: number;
  errors: number;
  hangingPieceBlunders: number;
}

export interface ErrorTaxonomy {
  hangingPieceBlunders: number;
  missedFreeCaptures: number;
  checkIgnoredAttempts: number;
  impulsiveErrors: number;
}

export interface StruggledPuzzleRecord {
  levelId: string;
  world: WorldId;
  title: string;
  fen: string;
  attempts: number;
  hintsUsed: number;
  lastDate: string;
}

export interface SessionRecord {
  id: string;
  date: string;
  durationMinutes: number;
  mode: 'puzzle' | 'match' | 'drill';
}

export interface MatchRecord {
  id: string;
  date: string;
  mode: MatchMode;
  botLevel: BotLevel;
  result: 'win' | 'loss' | 'draw';
  totalMoves: number;
  blundersTriggered: number;
  pgn: string;
}

export interface TelemetryData {
  sessionHistory: SessionRecord[];
  pieceStats: Record<PieceSymbol, PieceStat>;
  errorTaxonomy: ErrorTaxonomy;
  decisionStats: {
    correctCount: number;
    correctTotalMs: number;
    wrongCount: number;
    wrongTotalMs: number;
  };
  struggledPuzzles: StruggledPuzzleRecord[];
  matchHistory: MatchRecord[];
}

export interface BlunderCheckResult {
  isBlunder: boolean;
  attackers: Square[];
  reasonAr: string;
}

export interface PieceVisualInfo {
  type: PieceSymbol;
  color: Color;
  nameAr: string;
}
