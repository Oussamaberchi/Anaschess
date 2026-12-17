import type { PieceSymbol, Square } from 'chess.js';
import type { AudioKey } from '../audioManifest';

export type RankId = 1 | 2 | 3 | 4 | 5 | 6;

export type DrillGoalType =
  | 'reach_squares'
  | 'capture_target'
  | 'multi_step'
  | 'best_move'
  | 'checkmate_in_1';

export interface DrillMove {
  from: Square;
  to: Square;
  promotion?: 'q' | 'r' | 'b' | 'n';
}

export interface MultiStepStage {
  /** Accepted winning moves for this step */
  bestMoves: DrillMove[];
  /** Optional teal highlight squares for this step (e.g., stepping stone targets) */
  goalSquares?: Square[];
  /** Optional red danger squares guarded by enemy pieces */
  dangerSquares?: Square[];
  /** Optional opponent reply move played automatically after child's move */
  opponentReply?: DrillMove;
  /** Optional step-specific suboptimal feedback map keyed by "from-to" or "to" */
  suboptimalFeedback?: Record<string, string>;
}

export interface AcademyDrill {
  id: string;
  titleAr: string;
  instructionAr: string;
  hintAr: string;
  fen: string;
  goalType: DrillGoalType;
  /** Exact winning moves for single-step drills (or step 1 of multi_step) */
  bestMoves: DrillMove[];
  /** Optional teal-highlighted target squares on the 8x8 board */
  goalSquares?: Square[];
  /** Optional red danger squares guarded by enemy pieces (e.g., King safety drills) */
  dangerSquares?: Square[];
  /**
   * Optional map of legal-but-suboptimal moves to short Arabic feedback.
   * Key format: "e4-d5" (exact from-to) or "d5" (any legal move landing on d5).
   */
  suboptimalFeedback?: Record<string, string>;
  /** Optional fallback Arabic explanation when child plays another legal-but-weaker move */
  defaultSuboptimalAr?: string;
  /** Multi-step sequence when goalType === 'multi_step' */
  steps?: MultiStepStage[];
  /** Show legal move dots automatically (true only for intro drills; fading scaffolding) */
  showLegalDotsByDefault?: boolean;
  /** Require visual Queen/Rook promotion picker when pawn reaches 8th rank */
  requirePromotionPicker?: boolean;
  /** Hide hint button and disable auto-hints (e.g., Checkmate Mastery test) */
  disableHints?: boolean;
  /** Featured chess piece for story & telemetry */
  focusPiece?: PieceSymbol;
  /** Pre-generated static Arabic audio clip key (/audio/${audioKey}.mp3) */
  audioKey?: AudioKey;
}

export type ProceduralMode =
  | 'star_hunt'
  | 'best_value'
  | 'escape_check'
  | 'hungry_knight'
  | 'mixed_all';

export interface AcademyLesson {
  id: string;
  rankId: RankId;
  order: number; // 1..7 within rank (7 = Rank Boss Challenge)
  titleAr: string;
  subtitleAr: string;
  focusPiece?: PieceSymbol;
  /** Short Arabic caption displayed during the 2.5s Show-Then-Do Intro Demo before Drill 1 */
  introDemoCaptionAr?: string;
  /** True for the 7th Golden Crown Boss Challenge node at the end of every Rank */
  isBoss?: boolean;
  /** Live hearts count for Boss Challenges (defaults to 3) */
  bossHearts?: number;
  /** True when the lesson is a starter stub to be expanded with additional drills */
  isStub?: boolean;
  /** True for Rank 6 infinite procedural practice nodes */
  isEndless?: boolean;
  /** Procedural generator mode for Rank 6 */
  proceduralMode?: ProceduralMode;
  /** Legacy endless filter tag */
  endlessFilter?: 'all' | 'pieces' | 'captures' | 'check' | 'checkmate' | 'tactics';
  drills: AcademyDrill[];
}

export interface AcademyRank {
  id: RankId;
  titleAr: string;
  subtitleAr: string;
  castleLabelAr: string;
  emblemPiece: PieceSymbol;
  /** Tailwind gradient classes for the Castle/Banner card */
  bannerGradient: string;
  /** Border and accent tokens */
  accentBorder: string;
  nodeBg: string;
  nodeBorder: string;
  badgeBg: string;
  lessons: AcademyLesson[];
}
