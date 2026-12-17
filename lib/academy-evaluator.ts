import { Chess, type PieceSymbol, type Square } from 'chess.js';
import type { PlayerProgress } from './chess-types';
import { getAttackedSquares } from './chess-helpers';
import {
  ALL_ACADEMY_LESSONS,
  type AcademyDrill,
  type AcademyLesson,
  type DrillMove,
} from '@/src/data/curriculum';

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 100,
};

export type DrillMoveEvaluation =
  | {
      outcome: 'illegal';
    }
  | {
      outcome: 'best';
      completedDrill: boolean;
      nextStepIndex: number;
      afterPlayerFen: string;
      opponentReply?: DrillMove;
      isCapture: boolean;
      isCheck: boolean;
    }
  | {
      outcome: 'suboptimal';
      previewFen: string;
      feedbackAr: string;
      isCapture: boolean;
      dangerArrow?: { from: Square; to: Square };
      dangerAttackers?: Square[];
    };

export function getActiveDrillBestMoves(drill: AcademyDrill, stepIndex: number): DrillMove[] {
  if (drill.goalType === 'multi_step' && drill.steps && drill.steps[stepIndex]) {
    return drill.steps[stepIndex].bestMoves;
  }
  return drill.bestMoves;
}

export function getActiveDrillGoalSquares(drill: AcademyDrill, stepIndex: number): Square[] {
  if (drill.goalType === 'multi_step' && drill.steps && drill.steps[stepIndex]) {
    return drill.steps[stepIndex].goalSquares ?? [];
  }
  return drill.goalSquares ?? [];
}

export function getActiveDrillDangerSquares(drill: AcademyDrill, stepIndex: number): Square[] {
  if (drill.goalType === 'multi_step' && drill.steps && drill.steps[stepIndex]) {
    return drill.steps[stepIndex].dangerSquares ?? drill.dangerSquares ?? [];
  }
  return drill.dangerSquares ?? [];
}

export function getActiveDrillHintMove(drill: AcademyDrill, stepIndex: number): DrillMove | null {
  const best = getActiveDrillBestMoves(drill, stepIndex);
  return best[0] ?? null;
}

export function applyOpponentReply(fen: string, reply: DrillMove): string {
  const chess = new Chess(fen);
  const move = chess.move(
    reply.promotion
      ? { from: reply.from, to: reply.to, promotion: reply.promotion }
      : { from: reply.from, to: reply.to }
  );
  if (!move) return fen;
  return chess.fen();
}

/**
 * Smart Move Evaluator: distinguishes between:
 *  - 'best': exact winning move (or legal checkmate in 1 / target reach)
 *  - 'suboptimal': legal move that is weaker than bestMoves -> returns previewFen + Arabic hint
 *  - 'illegal': illegal chess move
 */
export function evaluateAcademyDrillMove(
  drill: AcademyDrill,
  currentFen: string,
  stepIndex: number,
  from: Square,
  to: Square,
  promotionChoice?: 'q' | 'r' | 'b' | 'n'
): DrillMoveEvaluation {
  const chess = new Chess(currentFen);
  const movingPiece = chess.get(from);
  if (!movingPiece) return { outcome: 'illegal' };

  const targetBefore = chess.get(to);
  const isPawnPromo =
    movingPiece.type === 'p' &&
    ((movingPiece.color === 'w' && to[1] === '8') || (movingPiece.color === 'b' && to[1] === '1'));
  const resolvedPromo = isPawnPromo ? (promotionChoice ?? 'q') : undefined;

  let played;
  try {
    played = chess.move({
      from,
      to,
      promotion: resolvedPromo,
    });
  } catch {
    return { outcome: 'illegal' };
  }

  if (!played) return { outcome: 'illegal' };

  const afterPlayerFen = chess.fen();
  const activeBestMoves = getActiveDrillBestMoves(drill, stepIndex);
  const activeGoalSquares = getActiveDrillGoalSquares(drill, stepIndex);
  const activeStep =
    drill.goalType === 'multi_step' && drill.steps ? drill.steps[stepIndex] : undefined;

  const matchesExactBest = activeBestMoves.some(
    (m) =>
      m.from === from &&
      m.to === to &&
      (!m.promotion || !resolvedPromo || m.promotion === resolvedPromo)
  );
  const matchesCheckmateIn1 = drill.goalType === 'checkmate_in_1' && chess.isCheckmate();
  const matchesReachGoal =
    drill.goalType === 'reach_squares' &&
    activeGoalSquares.includes(to) &&
    (activeBestMoves.length === 0 ||
      activeBestMoves.some(
        (m) => m.from === from && (!m.promotion || !resolvedPromo || m.promotion === resolvedPromo)
      ));

  if (matchesExactBest || matchesCheckmateIn1 || matchesReachGoal) {
    if (drill.goalType === 'multi_step' && drill.steps && stepIndex + 1 < drill.steps.length) {
      return {
        outcome: 'best',
        completedDrill: false,
        nextStepIndex: stepIndex + 1,
        afterPlayerFen,
        opponentReply: activeStep?.opponentReply,
        isCapture: Boolean(played.captured),
        isCheck: chess.isCheck(),
      };
    }

    return {
      outcome: 'best',
      completedDrill: true,
      nextStepIndex: stepIndex,
      afterPlayerFen,
      isCapture: Boolean(played.captured),
      isCheck: chess.isCheck(),
    };
  }

  // Legal but suboptimal move -> determine crisp Arabic feedback
  const moveKey = `${from}-${to}`;
  const promoKey = resolvedPromo ? `${from}-${to}=${resolvedPromo}` : null;
  const customStepMsg =
    (promoKey ? activeStep?.suboptimalFeedback?.[promoKey] : undefined) ??
    activeStep?.suboptimalFeedback?.[moveKey] ??
    activeStep?.suboptimalFeedback?.[to];
  const customDrillMsg =
    (promoKey ? drill.suboptimalFeedback?.[promoKey] : undefined) ??
    drill.suboptimalFeedback?.[moveKey] ??
    drill.suboptimalFeedback?.[to];

  let feedbackAr = customStepMsg ?? customDrillMsg;

  const enemyAttackers = chess.attackers(to, 'b');
  const sortByLowestAttackerValue = (sqs: Square[]) =>
    [...sqs].sort((a, b) => {
      const pa = chess.get(a)?.type;
      const pb = chess.get(b)?.type;
      return (pa ? PIECE_VALUES[pa] : 99) - (pb ? PIECE_VALUES[pb] : 99);
    });

  let dangerArrow: { from: Square; to: Square } | undefined;
  let dangerAttackers: Square[] = [];

  if (enemyAttackers.length > 0) {
    const sorted = sortByLowestAttackerValue(enemyAttackers);
    dangerArrow = { from: sorted[0], to };
    dangerAttackers = sorted;
  } else {
    // Also detect if a suboptimal move left another valuable White piece hanging / newly attacked
    const beforeBoard = new Chess(currentFen);
    const afterBoardGrid = chess.board();
    let bestExposed: { sq: Square; val: number; attackers: Square[] } | null = null;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const cell = afterBoardGrid[r][c];
        if (!cell || cell.color !== 'w' || cell.type === 'k') continue;
        const sq = cell.square;
        const attackersAfter = chess.attackers(sq, 'b');
        if (attackersAfter.length === 0) continue;
        const defendersAfter = chess.attackers(sq, 'w');
        const wasAttackedBefore = beforeBoard.attackers(sq, 'b').length > 0;
        const val = PIECE_VALUES[cell.type];
        // Exposed if undefended (hanging) or newly attacked by a cheaper piece
        const sortedAtt = sortByLowestAttackerValue(attackersAfter);
        const lowestAttVal = PIECE_VALUES[chess.get(sortedAtt[0])?.type ?? 'p'];
        if ((defendersAfter.length === 0 || lowestAttVal < val) && (!wasAttackedBefore || defendersAfter.length === 0)) {
          if (!bestExposed || val > bestExposed.val) {
            bestExposed = { sq, val, attackers: sortedAtt };
          }
        }
      }
    }
    if (bestExposed) {
      dangerArrow = { from: bestExposed.attackers[0], to: bestExposed.sq };
      dangerAttackers = bestExposed.attackers;
    }
  }

  if (!feedbackAr) {
    // Detect accidental stalemate and explain gently in Arabic!
    if (chess.isStalemate()) {
      feedbackAr = 'أوه! هذا تعادل لأن الملك الأسود لا يملك أي نقلة! ابحث عن نقلة كش مات.';
    } else {
      // Dynamic smart analysis comparing child's legal move against bestMoves
      const originalChess = new Chess(currentFen);
      const bestCaptureValues = activeBestMoves.map((m) => {
        const target = originalChess.get(m.to);
        return target ? PIECE_VALUES[target.type] : 0;
      });
      const maxBestCaptureVal = Math.max(0, ...bestCaptureValues);
      const playedCaptureVal = targetBefore ? PIECE_VALUES[targetBefore.type] : 0;
      const landedInDanger = enemyAttackers.length > 0 || getAttackedSquares(chess, 'b').has(to);

      if (landedInDanger && playedCaptureVal < PIECE_VALUES[movingPiece.type]) {
        feedbackAr = 'حركة صحيحة، لكن هذا المربع محمي بالخصم! اختر حركة أكثر أماناً.';
      } else if (maxBestCaptureVal > playedCaptureVal && maxBestCaptureVal >= 3) {
        feedbackAr = 'حركة صحيحة، لكن هناك قطعة أثمن يمكنك أكلها بأمان!';
      } else if (drill.defaultSuboptimalAr) {
        feedbackAr = drill.defaultSuboptimalAr;
      } else {
        feedbackAr = 'حركة صحيحة، لكن هناك نقلة أفضل! جرّب مرة أخرى.';
      }
    }
  }

  return {
    outcome: 'suboptimal',
    previewFen: afterPlayerFen,
    feedbackAr,
    isCapture: Boolean(played.captured),
    dangerArrow,
    dangerAttackers: dangerAttackers.length > 0 ? dangerAttackers : undefined,
  };
}

export function isAcademyLessonUnlocked(
  lesson: AcademyLesson,
  progress: PlayerProgress,
  unlockAllLevels: boolean
): boolean {
  if (unlockAllLevels) return true;
  if (lesson.rankId === 1 && lesson.order === 1) return true;
  // Also allow Rank 6 endless nodes once any Rank 1 lesson is mastered or previous lesson completed
  const idx = ALL_ACADEMY_LESSONS.findIndex((l) => l.id === lesson.id);
  if (idx <= 0) return true;
  const prevLesson = ALL_ACADEMY_LESSONS[idx - 1];
  return Boolean(progress.learnLevels[prevLesson.id]?.completed);
}

export function getRankCompletedCount(
  lessons: AcademyLesson[],
  progress: PlayerProgress
): number {
  return lessons.filter((l) => Boolean(progress.learnLevels[l.id]?.completed)).length;
}
