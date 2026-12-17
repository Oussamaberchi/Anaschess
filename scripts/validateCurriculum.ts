import { Chess, type PieceSymbol, type Square } from 'chess.js';
import {
  RANK1_LESSONS,
  RANK2_LESSONS,
  RANK3_LESSONS,
  RANK4_LESSONS,
  RANK5_LESSONS,
  RANK_BOSS_LESSONS,
  type AcademyDrill,
  type AcademyLesson,
  type DrillMove,
  type ProceduralMode,
} from '../src/data/curriculum';
import {
  applyOpponentReply,
  evaluateAcademyDrillMove,
} from '../lib/academy-evaluator';
import {
  generateProceduralSession,
  squareColorParity,
} from '../src/engine/proceduralDrills';

const PIECE_VALUE: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 100,
};

interface ValidationFailure {
  scope: string;
  drillId: string;
  rule: string;
  detail: string;
}

function findKingSquare(chess: Chess, color: 'w' | 'b'): Square | null {
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const p = board[r][f];
      if (p && p.type === 'k' && p.color === color) {
        return p.square;
      }
    }
  }
  return null;
}

function hasNoSlidingObstacle(chess: Chess, from: Square, to: Square): boolean {
  const piece = chess.get(from);
  if (!piece || (piece.type !== 'r' && piece.type !== 'b' && piece.type !== 'q')) {
    return true;
  }
  const f0 = from.charCodeAt(0) - 97;
  const r0 = Number(from[1]) - 1;
  const f1 = to.charCodeAt(0) - 97;
  const r1 = Number(to[1]) - 1;
  const df = Math.sign(f1 - f0);
  const dr = Math.sign(r1 - r0);
  let cf = f0 + df;
  let cr = r0 + dr;
  while (cf !== f1 || cr !== r1) {
    const sq = `${String.fromCharCode(97 + cf)}${cr + 1}` as Square;
    if (chess.get(sq)) return false;
    cf += df;
    cr += dr;
  }
  return true;
}

function validateMoveLegalityAndSafety(
  scope: string,
  rankId: number,
  lessonId: string,
  drill: AcademyDrill,
  fen: string,
  stepIndex: number,
  bm: DrillMove,
  failures: ValidationFailure[]
): string | null {
  let before: Chess;
  try {
    before = new Chess(fen);
  } catch {
    failures.push({
      scope,
      drillId: drill.id,
      rule: 'R1_LEGALITY',
      detail: `Invalid FEN at step ${stepIndex}: ${fen}`,
    });
    return null;
  }

  const movingPiece = before.get(bm.from);
  if (!movingPiece) {
    failures.push({
      scope,
      drillId: drill.id,
      rule: 'R1_LEGALITY',
      detail: `No piece at ${bm.from} (step ${stepIndex})`,
    });
    return null;
  }

  // Sliding obstacle check
  if (!hasNoSlidingObstacle(before, bm.from, bm.to)) {
    failures.push({
      scope,
      drillId: drill.id,
      rule: 'R1_LEGALITY',
      detail: `Sliding piece ${movingPiece.type} jumps obstacle on ${bm.from}->${bm.to}`,
    });
  }

  // Bishop same-color square check
  if (movingPiece.type === 'b' && squareColorParity(bm.from) !== squareColorParity(bm.to)) {
    failures.push({
      scope,
      drillId: drill.id,
      rule: 'R1_LEGALITY',
      detail: `Bishop changes square color on ${bm.from}->${bm.to}`,
    });
  }

  // Pawn move/capture & promotion legality check
  if (movingPiece.type === 'p') {
    const targetSq = before.get(bm.to);
    const sameFile = bm.from[0] === bm.to[0];
    if (sameFile && targetSq) {
      failures.push({
        scope,
        drillId: drill.id,
        rule: 'R1_LEGALITY',
        detail: `Pawn attempts straight capture on ${bm.from}->${bm.to}`,
      });
    }
    if (!sameFile && !targetSq) {
      // Only legal if en passant; verify via chess.js below
      const legalEp = before
        .moves({ square: bm.from, verbose: true })
        .some((m) => m.to === bm.to && m.flags.includes('e'));
      if (!legalEp) {
        failures.push({
          scope,
          drillId: drill.id,
          rule: 'R1_LEGALITY',
          detail: `Pawn moves diagonally without capture on ${bm.from}->${bm.to}`,
        });
      }
    }
  }

  // Validate against actual move engine (evaluateAcademyDrillMove)
  const evalRes = evaluateAcademyDrillMove(
    drill,
    fen,
    stepIndex,
    bm.from,
    bm.to,
    bm.promotion
  );
  if (evalRes.outcome !== 'best') {
    failures.push({
      scope,
      drillId: drill.id,
      rule: 'R1_LEGALITY',
      detail: `Engine rejected bestMove ${bm.from}->${bm.to}${bm.promotion ? `=${bm.promotion}` : ''} at step ${stepIndex} with outcome='${evalRes.outcome}'`,
    });
    return null;
  }

  const after = new Chess(evalRes.afterPlayerFen);

  // Rule 2: Rank 4 checkmate_in_1 — Black King in check AND zero legal moves
  if (rankId === 4 || drill.goalType === 'checkmate_in_1') {
    const blackInCheck = after.inCheck();
    const blackLegalMoves = after.moves();
    if (!blackInCheck || blackLegalMoves.length !== 0 || !after.isCheckmate()) {
      failures.push({
        scope,
        drillId: drill.id,
        rule: 'R2_CHECKMATE_IN_1',
        detail: `Move ${bm.from}->${bm.to} failed mate-in-1: inCheck=${blackInCheck}, blackLegalMoves=${blackLegalMoves.length}, isCheckmate=${after.isCheckmate()}`,
      });
    }
  }

  // Rule 3: Rank 3 Run/Block/Capture from Check (r3-l2, r3-l3, r3-l4)
  if (lessonId === 'r3-l2' || lessonId === 'r3-l3' || lessonId === 'r3-l4') {
    if (!before.inCheck()) {
      failures.push({
        scope,
        drillId: drill.id,
        rule: 'R3_ESCAPE_CHECK',
        detail: `White King does not start in check on FEN ${fen}`,
      });
    }
    const wkAfter = findKingSquare(after, 'w');
    if (!wkAfter || after.isAttacked(wkAfter, 'b')) {
      failures.push({
        scope,
        drillId: drill.id,
        rule: 'R3_ESCAPE_CHECK',
        detail: `White King is still in check after ${bm.from}->${bm.to}`,
      });
    }
  }

  // Rule 4 (safety part): Rank 2 & Rank 5 — winning piece must not land on an undefended square
  // attacked by enemy (or any square attacked by a lower-value enemy piece) unless checkmate
  if ((rankId === 2 || rankId === 5) && !after.isCheckmate()) {
    const landed = after.get(bm.to);
    if (landed) {
      const enemyCaptures = after
        .moves({ verbose: true })
        .filter((m) => m.to === bm.to);
      for (const cap of enemyCaptures) {
        const afterCap = new Chess(after.fen());
        afterCap.move(cap);
        const whiteRecaptures = afterCap
          .moves({ verbose: true })
          .filter((m) => m.to === bm.to);
        const isUndefended = whiteRecaptures.length === 0;
        const attackerLowerValue = PIECE_VALUE[cap.piece] < PIECE_VALUE[landed.type];
        if (isUndefended || attackerLowerValue) {
          failures.push({
            scope,
            drillId: drill.id,
            rule: 'R4_SAFE_LANDING',
            detail: `Piece ${landed.type}@${bm.to} (val=${PIECE_VALUE[landed.type]}) on ${bm.from}->${bm.to} is ${isUndefended ? 'undefended and ' : ''}attacked by ${cap.piece}@${cap.from} (val=${PIECE_VALUE[cap.piece]})`,
          });
        }
      }
    }
  }

  return evalRes.afterPlayerFen;
}

function validateSuboptimalMap(
  scope: string,
  drillId: string,
  fen: string,
  suboptimalFeedback: Record<string, string> | undefined,
  failures: ValidationFailure[]
) {
  if (!suboptimalFeedback) return;
  for (const key of Object.keys(suboptimalFeedback)) {
    const [movePart, promoPart] = key.split('=');
    const chess = new Chess(fen);
    if (movePart.includes('-')) {
      const [from, to] = movePart.split('-') as [Square, Square];
      let mv = null;
      try {
        mv = chess.move({
          from,
          to,
          promotion: (promoPart as 'q' | 'r' | 'b' | 'n' | undefined) ?? 'q',
        });
      } catch {
        mv = null;
      }
      if (!mv) {
        failures.push({
          scope,
          drillId,
          rule: 'R4_SUBOPTIMAL_LEGALITY',
          detail: `suboptimalFeedback key '${key}' is ILLEGAL on FEN ${fen}`,
        });
      }
    } else {
      // Destination-square key: at least one legal move must land on this square
      const legalTo = chess.moves({ verbose: true }).some((m) => m.to === movePart);
      if (!legalTo) {
        failures.push({
          scope,
          drillId,
          rule: 'R4_SUBOPTIMAL_LEGALITY',
          detail: `suboptimalFeedback square key '${key}' has no legal move on FEN ${fen}`,
        });
      }
    }
  }
}

function validateDrill(
  scope: string,
  rankId: number,
  lessonId: string,
  drill: AcademyDrill,
  seenIds: Set<string>,
  failures: ValidationFailure[]
) {
  // Rule 5: Duplicate IDs and non-empty Arabic instructions
  if (!drill.id || drill.id.trim().length === 0) {
    failures.push({
      scope,
      drillId: drill.id || '(missing)',
      rule: 'R5_ID_AND_TEXT',
      detail: 'Empty drill ID',
    });
  } else if (seenIds.has(drill.id)) {
    failures.push({
      scope,
      drillId: drill.id,
      rule: 'R5_ID_AND_TEXT',
      detail: `Duplicate drill ID: ${drill.id}`,
    });
  } else {
    seenIds.add(drill.id);
  }

  if (!drill.instructionAr || drill.instructionAr.trim().length === 0) {
    failures.push({
      scope,
      drillId: drill.id,
      rule: 'R5_ID_AND_TEXT',
      detail: 'Empty Arabic instruction (instructionAr)',
    });
  }

  // Validate suboptimalFeedback keys at drill level (strictly for Ranks 2 & 5, and all ranks)
  validateSuboptimalMap(scope, drill.id, drill.fen, drill.suboptimalFeedback, failures);

  if (drill.goalType === 'multi_step') {
    if (!drill.steps || drill.steps.length === 0) {
      failures.push({
        scope,
        drillId: drill.id,
        rule: 'R1_LEGALITY',
        detail: 'multi_step drill has no steps',
      });
      return;
    }

    let stepFen = drill.fen;
    for (let s = 0; s < drill.steps.length; s++) {
      const step = drill.steps[s];
      validateSuboptimalMap(scope, drill.id, stepFen, step.suboptimalFeedback, failures);

      if (!step.bestMoves || step.bestMoves.length === 0) {
        failures.push({
          scope,
          drillId: drill.id,
          rule: 'R1_LEGALITY',
          detail: `multi_step drill step ${s} has empty bestMoves`,
        });
        break;
      }

      let nextFenFromFirst: string | null = null;
      for (let mIdx = 0; mIdx < step.bestMoves.length; mIdx++) {
        const afterFen = validateMoveLegalityAndSafety(
          scope,
          rankId,
          lessonId,
          drill,
          stepFen,
          s,
          step.bestMoves[mIdx],
          failures
        );
        if (mIdx === 0) nextFenFromFirst = afterFen;
      }

      if (!nextFenFromFirst) break;

      if (s + 1 < drill.steps.length) {
        if (!step.opponentReply) {
          failures.push({
            scope,
            drillId: drill.id,
            rule: 'R1_LEGALITY',
            detail: `multi_step drill step ${s} missing opponentReply`,
          });
          break;
        }
        const beforeReply = new Chess(nextFenFromFirst);
        let replyOk = false;
        try {
          replyOk = Boolean(
            beforeReply.move(
              step.opponentReply.promotion
                ? {
                    from: step.opponentReply.from,
                    to: step.opponentReply.to,
                    promotion: step.opponentReply.promotion,
                  }
                : { from: step.opponentReply.from, to: step.opponentReply.to }
            )
          );
        } catch {
          replyOk = false;
        }
        if (!replyOk) {
          failures.push({
            scope,
            drillId: drill.id,
            rule: 'R1_LEGALITY',
            detail: `multi_step drill step ${s} has illegal opponentReply ${step.opponentReply.from}->${step.opponentReply.to}`,
          });
          break;
        }
        stepFen = applyOpponentReply(nextFenFromFirst, step.opponentReply);
      }
    }
    return;
  }

  // Single-step drill
  if (!drill.bestMoves || drill.bestMoves.length === 0) {
    failures.push({
      scope,
      drillId: drill.id,
      rule: 'R1_LEGALITY',
      detail: 'Single-step drill has empty bestMoves',
    });
    return;
  }

  for (const bm of drill.bestMoves) {
    validateMoveLegalityAndSafety(scope, rankId, lessonId, drill, drill.fen, 0, bm, failures);
  }
}

function runValidation() {
  const rankGroups: Array<{ rankId: number; lessons: AcademyLesson[] }> = [
    { rankId: 1, lessons: RANK1_LESSONS },
    { rankId: 2, lessons: RANK2_LESSONS },
    { rankId: 3, lessons: RANK3_LESSONS },
    { rankId: 4, lessons: RANK4_LESSONS },
    { rankId: 5, lessons: RANK5_LESSONS },
  ];

  const handcraftedIds = new Set<string>();
  const handcraftedFailures: ValidationFailure[] = [];
  let handcraftedTotal = 0;
  let handcraftedPassed = 0;
  const perRankStats: Record<number, { total: number; passed: number; failed: number }> = {};

  for (const group of rankGroups) {
    perRankStats[group.rankId] = { total: 0, passed: 0, failed: 0 };
    for (const lesson of group.lessons) {
      for (const drill of lesson.drills) {
        handcraftedTotal++;
        perRankStats[group.rankId].total++;
        const beforeCount = handcraftedFailures.length;
        validateDrill(
          `Rank ${group.rankId} / ${lesson.id}`,
          group.rankId,
          lesson.id,
          drill,
          handcraftedIds,
          handcraftedFailures
        );
        if (handcraftedFailures.length === beforeCount) {
          handcraftedPassed++;
          perRankStats[group.rankId].passed++;
        } else {
          perRankStats[group.rankId].failed++;
        }
      }
    }
  }

  for (const boss of Object.values(RANK_BOSS_LESSONS)) {
    for (const drill of boss.drills) {
      handcraftedTotal++;
      const beforeCount = handcraftedFailures.length;
      validateDrill(
        `Boss / ${boss.id}`,
        boss.rankId,
        boss.id,
        drill,
        handcraftedIds,
        handcraftedFailures
      );
      if (handcraftedFailures.length === beforeCount) {
        handcraftedPassed++;
      }
    }
  }

  // Rank 6: 50 generated sessions across all procedural modes & all 6 pieces
  const proceduralFailures: ValidationFailure[] = [];
  const modes: ProceduralMode[] = [
    'star_hunt',
    'best_value',
    'escape_check',
    'hungry_knight',
    'mixed_all',
  ];
  const pieces: PieceSymbol[] = ['r', 'b', 'q', 'k', 'n', 'p'];

  let proceduralSessionsTotal = 0;
  let proceduralSessionsPassed = 0;
  let proceduralDrillsTotal = 0;
  let proceduralDrillsPassed = 0;

  for (let s = 0; s < 50; s++) {
    proceduralSessionsTotal++;
    const mode = modes[s % modes.length];
    const selectedPiece = pieces[s % pieces.length];
    const seed = 1000 + s * 37;
    const sessionDrills = generateProceduralSession({
      mode,
      seed,
      count: 5,
      selectedPiece,
    });

    const sessionFailureStart = proceduralFailures.length;
    const sessionIds = new Set<string>();

    if (sessionDrills.length !== 5) {
      proceduralFailures.push({
        scope: `Rank 6 / session #${s + 1} (${mode})`,
        drillId: `session-${s + 1}`,
        rule: 'R6_SESSION_COUNT',
        detail: `Expected 5 drills, got ${sessionDrills.length}`,
      });
    }

    for (const drill of sessionDrills) {
      proceduralDrillsTotal++;
      const beforeDrillFail = proceduralFailures.length;

      // Apply strict checks including Rank 2 safety for best_value and Rank 3 escape-check for escape_check
      // (including when generated inside mixed_all sessions)
      const isValDrill = mode === 'best_value' || drill.id.startsWith('proc-val-');
      const isEscDrill = mode === 'escape_check' || drill.id.startsWith('proc-esc-');
      const syntheticRank = isValDrill ? 2 : 6;
      const syntheticLesson = isEscDrill ? 'r3-l2' : `r6-${mode}`;

      validateDrill(
        `Rank 6 / session #${s + 1} (${mode}, seed=${seed})`,
        syntheticRank,
        syntheticLesson,
        drill,
        sessionIds,
        proceduralFailures
      );

      if (proceduralFailures.length === beforeDrillFail) {
        proceduralDrillsPassed++;
      }
    }

    if (proceduralFailures.length === sessionFailureStart) {
      proceduralSessionsPassed++;
    }
  }

  const handcraftedFailed = handcraftedTotal - handcraftedPassed;
  const proceduralDrillsFailed = proceduralDrillsTotal - proceduralDrillsPassed;
  const proceduralSessionsFailed = proceduralSessionsTotal - proceduralSessionsPassed;

  console.log('=== CURRICULUM VALIDATION SUMMARY ===');
  for (const r of [1, 2, 3, 4, 5]) {
    const st = perRankStats[r];
    console.log(`Rank ${r}: ${st.passed}/${st.total} passed, ${st.failed} failed`);
  }
  console.log(
    `Ranks 1-5 Total: ${handcraftedPassed}/${handcraftedTotal} passed, ${handcraftedFailed} failed`
  );
  console.log(
    `Rank 6 Sessions: ${proceduralSessionsPassed}/${proceduralSessionsTotal} sessions passed, ${proceduralSessionsFailed} failed (${proceduralDrillsPassed}/${proceduralDrillsTotal} drills passed, ${proceduralDrillsFailed} failed)`
  );

  const allFailures = [...handcraftedFailures, ...proceduralFailures];
  if (allFailures.length > 0) {
    console.log(`\n=== FAILURES (${allFailures.length}) ===`);
    for (const f of allFailures) {
      console.log(`[${f.rule}] ${f.scope} :: ${f.drillId} -> ${f.detail}`);
    }
    process.exit(1);
  }
}

runValidation();
