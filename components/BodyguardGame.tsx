'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Gem,
  RotateCcw,
  Shield,
  ShieldCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ChessPieceSvg } from './ChessPieces';
import { CoachSpeechSlot, type CoachBubbleTone } from './CoachSpeechSlot';
import {
  BODYGUARD_LEVELS,
  BODYGUARD_PIECE_NAMES_AR,
  evaluateBodyguardMove,
  generateBodyguardPuzzle,
  type BodyguardLevel,
  type BodyguardPiece,
} from '@/src/engine/bodyguardGame';
import { coordKey, type RadarCoord } from '@/src/engine/safeSquaresGame';
import { soundEngine } from '@/lib/sound-effects';
import { voicePlayer } from '@/src/utils/voicePlayer';
import type { AudioKey } from '@/src/data/audioManifest';

interface BodyguardGameProps {
  soundEnabled: boolean;
  voiceCoachEnabled: boolean;
  onToggleSound: () => void;
  onAwardGems: (gems: number) => void;
  onRoundOutcome?: (firstTry: boolean) => void;
  onBack: () => void;
}

interface ArrowGeom {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  startX: number;
  startY: number;
  shaftEndX: number;
  shaftEndY: number;
  midX: number;
  midY: number;
  headPoints: string;
}

function buildArrowGeometry(from: RadarCoord, to: RadarCoord): ArrowGeom {
  const x1 = from.c * 100 + 50;
  const y1 = from.r * 100 + 50;
  const x2 = to.c * 100 + 50;
  const y2 = to.r * 100 + 50;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;
  const startX = x1 + ux * 18;
  const startY = y1 + uy * 18;
  const tipX = x2 - ux * 14;
  const tipY = y2 - uy * 14;
  const shaftEndX = tipX - ux * 18;
  const shaftEndY = tipY - uy * 18;
  const headBaseX = tipX - ux * 28;
  const headBaseY = tipY - uy * 28;
  const perpX = -uy * 19;
  const perpY = ux * 19;
  const headPoints = `${tipX},${tipY} ${headBaseX + perpX},${headBaseY + perpY} ${
    headBaseX - perpX
  },${headBaseY - perpY}`;
  return {
    x1,
    y1,
    x2,
    y2,
    startX,
    startY,
    shaftEndX,
    shaftEndY,
    midX: (startX + tipX) / 2,
    midY: (startY + tipY) / 2,
    headPoints,
  };
}

export const BodyguardGame: React.FC<BodyguardGameProps> = ({
  soundEnabled,
  voiceCoachEnabled,
  onToggleSound,
  onAwardGems,
  onRoundOutcome,
  onBack,
}) => {
  const [level, setLevel] = useState<BodyguardLevel>(1);
  const [roundIndex, setRoundIndex] = useState(0);
  const [solvedCount, setSolvedCount] = useState(0);
  const [roundHadMistake, setRoundHadMistake] = useState(false);
  const [isRoundComplete, setIsRoundComplete] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [bodyguardSelected, setBodyguardSelected] = useState(true);

  const [placedDest, setPlacedDest] = useState<RadarCoord | null>(null);
  const [previewDest, setPreviewDest] = useState<RadarCoord | null>(null);
  const [redAttackArrow, setRedAttackArrow] = useState<{
    attacker: BodyguardPiece;
    target: RadarCoord;
    key: number;
  } | null>(null);

  const [coachTitle, setCoachTitle] = useState<string | null>('حماية الصديق');
  const [coachText, setCoachText] = useState<string>(
    'حرّك الحارس لمربع آمن يحمي صديقك!'
  );
  const [coachTone, setCoachTone] = useState<CoachBubbleTone>('neutral');
  const [lastAudioKey, setLastAudioKey] = useState<AudioKey>('minigame_bodyguard_intro');

  const puzzle = useMemo(
    () => generateBodyguardPuzzle(level, roundIndex, 131),
    [level, roundIndex]
  );

  const legalKeySet = useMemo(() => new Set(puzzle.legalMoveKeys), [puzzle.legalMoveKeys]);
  const validKeySet = useMemo(
    () => new Set(puzzle.validDefenseKeys),
    [puzzle.validDefenseKeys]
  );
  const enemyMap = useMemo(() => {
    const map = new Map<string, BodyguardPiece>();
    for (const e of puzzle.enemies) {
      map.set(coordKey(e.r, e.c), e);
    }
    return map;
  }, [puzzle.enemies]);

  useEffect(() => {
    if (voiceCoachEnabled) {
      voicePlayer.play('minigame_bodyguard_intro', true);
    }
    return () => {
      voicePlayer.stop();
    };
  }, [voiceCoachEnabled]);

  useEffect(() => {
    if (!previewDest) return;
    const delayMs = redAttackArrow ? 1400 : 1150;
    const id = window.setTimeout(() => {
      setPreviewDest(null);
      setRedAttackArrow(null);
      setIsBusy(false);
    }, delayMs);
    return () => window.clearTimeout(id);
  }, [previewDest, redAttackArrow]);

  const resetRound = useCallback((nextLevel: BodyguardLevel, nextIndex: number) => {
    setLevel(nextLevel);
    setRoundIndex(nextIndex);
    setRoundHadMistake(false);
    setIsRoundComplete(false);
    setIsBusy(false);
    setBodyguardSelected(true);
    setPlacedDest(null);
    setPreviewDest(null);
    setRedAttackArrow(null);
    setCoachTitle('حماية الصديق');
    setCoachText('حرّك الحارس لمربع آمن يحمي صديقك!');
    setCoachTone('neutral');
    setLastAudioKey('minigame_bodyguard_intro');
  }, []);

  const handleReplayVoice = useCallback(() => {
    soundEngine.playSelect();
    voicePlayer.play(lastAudioKey, true);
  }, [lastAudioKey]);

  const handleSquareClick = useCallback(
    (r: number, c: number) => {
      if (isRoundComplete || isBusy) return;

      // Tapping the bodyguard itself selects/focuses it
      if (r === puzzle.bodyguard.r && c === puzzle.bodyguard.c) {
        soundEngine.playSelect();
        setBodyguardSelected(true);
        return;
      }

      const key = coordKey(r, c);
      if (!legalKeySet.has(key)) {
        soundEngine.playError();
        return;
      }

      const evaluation = evaluateBodyguardMove(puzzle, { r, c });

      if (evaluation.outcome === 'success') {
        setPlacedDest({ r, c });
        setPreviewDest(null);
        setRedAttackArrow(null);
        setIsRoundComplete(true);
        setBodyguardSelected(false);
        setSolvedCount((n) => n + 1);
        setCoachTitle('درع الحماية!');
        setCoachText('حماية رائعة يا أنس! اضغط «التالي».');
        setCoachTone('success');
        setLastAudioKey('bodyguard_success');
        soundEngine.playVictory();
        if (voiceCoachEnabled) {
          voicePlayer.play('bodyguard_success', true);
        }
        onRoundOutcome?.(!roundHadMistake);
        onAwardGems(4);
        return;
      }

      if (evaluation.outcome === 'unsafe') {
        setIsBusy(true);
        setRoundHadMistake(true);
        setPreviewDest({ r, c });
        setRedAttackArrow({
          attacker: evaluation.attacker,
          target: { r, c },
          key: Date.now(),
        });
        setCoachTitle('انتبه يا أنس!');
        setCoachText('هذا المربع تحت الهجوم! اختر مربعاً آمناً.');
        setCoachTone('warning');
        setLastAudioKey('bodyguard_retry');
        soundEngine.playHmm();
        if (voiceCoachEnabled) {
          voicePlayer.play('bodyguard_retry', true);
        }
        return;
      }

      if (evaluation.outcome === 'not_defending') {
        setIsBusy(true);
        setRoundHadMistake(true);
        setPreviewDest({ r, c });
        setRedAttackArrow(null);
        setCoachTitle('جرّب مربعاً آخر');
        setCoachText(
          `هذا المربع آمن، لكنه لا يحمي ${BODYGUARD_PIECE_NAMES_AR[puzzle.friend.type]} المهدّد!`
        );
        setCoachTone('warning');
        setLastAudioKey('bodyguard_retry');
        soundEngine.playHmm();
        if (voiceCoachEnabled) {
          voicePlayer.play('bodyguard_retry', true);
        }
      }
    },
    [
      isRoundComplete,
      isBusy,
      puzzle,
      legalKeySet,
      voiceCoachEnabled,
      roundHadMistake,
      onRoundOutcome,
      onAwardGems,
    ]
  );

  const svgSize = puzzle.boardSize * 100;
  const activeBodyguardPos: RadarCoord = placedDest ?? previewDest ?? {
    r: puzzle.bodyguard.r,
    c: puzzle.bodyguard.c,
  };

  // Initial subtle enemy threat arrow toward endangered friend (before solved)
  const threatArrowGeom = useMemo(
    () =>
      !isRoundComplete
        ? buildArrowGeometry(
            { r: puzzle.enemies[0].r, c: puzzle.enemies[0].c },
            { r: puzzle.friend.r, c: puzzle.friend.c }
          )
        : null,
    [isRoundComplete, puzzle.enemies, puzzle.friend]
  );

  // Crisp Green Shield/Protection Arrow from moved bodyguard -> protected friend
  const protectionArrowGeom = useMemo(
    () =>
      isRoundComplete && placedDest
        ? buildArrowGeometry(placedDest, {
            r: puzzle.friend.r,
            c: puzzle.friend.c,
          })
        : null,
    [isRoundComplete, placedDest, puzzle.friend]
  );

  // Cause-and-Effect Red Attack Arrow when moving to an unsafe square
  const redAttackArrowGeom = useMemo(
    () =>
      redAttackArrow
        ? buildArrowGeometry(
            { r: redAttackArrow.attacker.r, c: redAttackArrow.attacker.c },
            redAttackArrow.target
          )
        : null,
    [redAttackArrow]
  );

  const rows = useMemo(
    () => Array.from({ length: puzzle.boardSize }, (_, idx) => idx),
    [puzzle.boardSize]
  );
  const cols = rows;

  return (
    <div
      data-testid="bodyguard-game"
      className="h-[100dvh] w-full overflow-hidden flex flex-col justify-between bg-[#262421] text-white select-none"
    >
      {/* 1. FIXED TOP BAR (h-12) */}
      <header className="h-12 shrink-0 w-full max-w-[560px] mx-auto px-2.5 flex items-center justify-between gap-1.5 border-b border-white/10">
        <button
          type="button"
          data-testid="bodyguard-back-btn"
          onClick={() => {
            soundEngine.playSelect();
            voicePlayer.stop();
            onBack();
          }}
          aria-label="العودة للألعاب"
          className="h-9 px-2.5 rounded-xl bg-[#383531] hover:bg-[#46423D] text-white text-xs font-extrabold flex items-center gap-1 transition-colors"
        >
          <ArrowRight className="w-4 h-4" />
          <span>الألعاب</span>
        </button>

        {/* Level Switcher (6x6 -> 6x6+ -> 8x8) */}
        <div className="flex items-center gap-1 bg-[#1D1B19] p-1 rounded-xl border border-white/10">
          {BODYGUARD_LEVELS.map((lvl) => {
            const active = level === lvl.level;
            return (
              <button
                key={lvl.level}
                type="button"
                data-testid={`bodyguard-level-${lvl.level}`}
                onClick={() => {
                  soundEngine.playSelect();
                  resetRound(lvl.level, 0);
                }}
                className={`h-7 px-2 sm:px-2.5 rounded-lg text-[11px] font-black transition-all ${
                  active
                    ? 'bg-[#81B64C] text-white shadow'
                    : 'text-[#BABABA] hover:text-white'
                }`}
              >
                {lvl.boardLabel}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <div
            data-testid="bodyguard-solved-counter"
            className="h-9 px-2.5 rounded-xl bg-[#383531] border border-white/10 text-xs font-black text-emerald-300 flex items-center gap-1 tabular-nums"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{solvedCount}</span>
          </div>
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'كتم الصوت' : 'تفعيل الصوت'}
            className="w-9 h-9 rounded-xl bg-[#383531] hover:bg-[#46423D] flex items-center justify-center text-white"
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4" />
            ) : (
              <VolumeX className="w-4 h-4 text-rose-400" />
            )}
          </button>
        </div>
      </header>

      {/* 2. FIXED COACH SPEECH SLOT (h-[84px] shrink-0) */}
      <CoachSpeechSlot
        title={coachTitle}
        text={coachText}
        tone={coachTone}
        onReplayVoice={handleReplayVoice}
        speakButtonTestId="bodyguard-speak-btn"
        stepBadge={`حماية ${puzzle.boardSize}×${puzzle.boardSize}`}
      />

      {/* 3. CHESS.COM-PALETTE N×N BODYGUARD BOARD (Locked square viewport) */}
      <div className="flex-1 min-h-0 w-full flex items-center justify-center px-2">
        <div
          dir="ltr"
          data-testid="bodyguard-board"
          data-board-size={puzzle.boardSize}
          className="relative w-full max-w-[min(460px,calc(100dvh-232px))] aspect-square shrink-0 rounded-xl overflow-hidden shadow-[0_12px_36px_rgba(0,0,0,0.48)] ring-2 ring-[#3A3733]"
        >
          <div
            className="w-full h-full grid"
            style={{
              gridTemplateColumns: `repeat(${puzzle.boardSize}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${puzzle.boardSize}, minmax(0, 1fr))`,
            }}
          >
            {rows.map((r) =>
              cols.map((c) => {
                const key = coordKey(r, c);
                const isLight = (r + c) % 2 === 0;
                const enemy = enemyMap.get(key);
                const isFriend = r === puzzle.friend.r && c === puzzle.friend.c;
                const isBodyguardHere =
                  activeBodyguardPos.r === r && activeBodyguardPos.c === c;
                const isLegalDest =
                  !isRoundComplete && !isBusy && bodyguardSelected && legalKeySet.has(key);
                const isValidDefenseDest = validKeySet.has(key);
                const isUnsafeFlash =
                  redAttackArrow !== null &&
                  redAttackArrow.target.r === r &&
                  redAttackArrow.target.c === c;
                const isActiveAttacker =
                  redAttackArrow !== null &&
                  redAttackArrow.attacker.r === r &&
                  redAttackArrow.attacker.c === c;

                const bgClass = isUnsafeFlash
                  ? 'bg-rose-400/90'
                  : isRoundComplete && placedDest?.r === r && placedDest?.c === c
                  ? 'bg-[#81B64C]/85'
                  : isFriend && isRoundComplete
                  ? 'bg-[#81B64C]/70'
                  : isFriend
                  ? 'bg-rose-500/45'
                  : isBodyguardHere && bodyguardSelected && !isRoundComplete
                  ? 'bg-amber-300/75'
                  : isLight
                  ? 'bg-[#DEE3E6]'
                  : 'bg-[#8CA2AD]';

                return (
                  <button
                    key={key}
                    type="button"
                    data-testid={
                      isLegalDest
                        ? isValidDefenseDest
                          ? 'bodyguard-valid-dest'
                          : 'bodyguard-other-dest'
                        : isFriend
                        ? 'bodyguard-friend-cell'
                        : isBodyguardHere
                        ? 'bodyguard-defender-cell'
                        : `bodyguard-cell-${r}-${c}`
                    }
                    data-coord={key}
                    onClick={() => handleSquareClick(r, c)}
                    aria-label={
                      isFriend
                        ? 'القطعة الصديقة المهدّدة'
                        : isBodyguardHere
                        ? 'الحارس الأبيض'
                        : isLegalDest
                        ? 'تحريك الحارس إلى هذا المربع'
                        : 'مربع لوحة الشطرنج'
                    }
                    className={`relative flex items-center justify-center transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${bgClass} ${
                      isLegalDest ? 'cursor-pointer hover:brightness-105' : 'cursor-default'
                    }`}
                  >
                    {/* Subtle Legal Move Dot for Selected Bodyguard */}
                    {isLegalDest && !isBodyguardHere && !enemy && !isFriend && (
                      <span
                        className="w-[30%] h-[30%] rounded-full bg-slate-900/25 pointer-events-none"
                        aria-hidden="true"
                      />
                    )}

                    {/* Enemy Piece */}
                    {enemy && (
                      <div
                        data-testid={`bodyguard-enemy-${enemy.type}`}
                        className={`w-[88%] h-[88%] flex items-center justify-center relative z-10 ${
                          isActiveAttacker
                            ? 'ring-4 ring-rose-500 rounded-full bg-rose-500/20 animate-pulse'
                            : ''
                        }`}
                      >
                        <ChessPieceSvg type={enemy.type} color="b" />
                      </div>
                    )}

                    {/* Endangered Friendly Piece (Red Pulse -> Green Shield Aura on Protection) */}
                    {isFriend && (
                      <div
                        data-testid="bodyguard-endangered-friend"
                        data-protected={isRoundComplete ? 'true' : 'false'}
                        className={`w-[88%] h-[88%] flex items-center justify-center relative z-10 rounded-full ${
                          isRoundComplete
                            ? 'ring-4 ring-emerald-400 bg-emerald-400/25 shadow-[0_0_20px_rgba(16,185,129,0.55)]'
                            : 'ring-4 ring-rose-500 bg-rose-500/20 animate-pulse'
                        }`}
                      >
                        <ChessPieceSvg type={puzzle.friend.type} color="w" />
                        {isRoundComplete && (
                          <span className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-emerald-500 border-2 border-white flex items-center justify-center shadow-md">
                            <Shield className="w-3.5 h-3.5 text-white fill-white/30" />
                          </span>
                        )}
                      </div>
                    )}

                    {/* White Bodyguard Piece */}
                    {isBodyguardHere && (
                      <div
                        data-testid="bodyguard-defender-piece"
                        className={`w-[88%] h-[88%] flex items-center justify-center relative z-20 rounded-full transition-transform ${
                          isRoundComplete
                            ? 'ring-4 ring-emerald-300 bg-emerald-400/20 scale-105'
                            : 'ring-4 ring-amber-400/90'
                        }`}
                      >
                        <ChessPieceSvg type={puzzle.bodyguard.type} color="w" />
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* 1. Subtle Dashed Red Threat Line from Enemy Attacker -> Endangered Friend */}
          {threatArrowGeom && !redAttackArrowGeom && (
            <svg
              data-testid="bodyguard-threat-line"
              viewBox={`0 0 ${svgSize} ${svgSize}`}
              className="absolute inset-0 w-full h-full pointer-events-none z-20"
            >
              <line
                x1={threatArrowGeom.startX}
                y1={threatArrowGeom.startY}
                x2={threatArrowGeom.shaftEndX}
                y2={threatArrowGeom.shaftEndY}
                stroke="rgba(239, 68, 68, 0.55)"
                strokeWidth="10"
                strokeDasharray="16 12"
                strokeLinecap="round"
              />
              <polygon
                points={threatArrowGeom.headPoints}
                fill="rgba(239, 68, 68, 0.72)"
              />
            </svg>
          )}

          {/* 2. Animated GREEN SHIELD / PROTECTION ARROW on Success */}
          {protectionArrowGeom && (
            <svg
              data-testid="bodyguard-green-arrow"
              viewBox={`0 0 ${svgSize} ${svgSize}`}
              className="absolute inset-0 w-full h-full pointer-events-none z-30"
            >
              {/* Bodyguard glow origin */}
              <motion.circle
                cx={protectionArrowGeom.x1}
                cy={protectionArrowGeom.y1}
                r="34"
                fill="rgba(16, 185, 129, 0.25)"
                stroke="#10B981"
                strokeWidth="6"
                initial={{ scale: 0.7, opacity: 0 }}
                animate={{ scale: [0.9, 1.12, 1], opacity: 1 }}
                transition={{ duration: 0.35 }}
                style={{
                  transformOrigin: `${protectionArrowGeom.x1}px ${protectionArrowGeom.y1}px`,
                }}
              />
              {/* Crisp white outline behind green protection beam */}
              <motion.line
                x1={protectionArrowGeom.startX}
                y1={protectionArrowGeom.startY}
                x2={protectionArrowGeom.shaftEndX}
                y2={protectionArrowGeom.shaftEndY}
                stroke="rgba(255,255,255,0.95)"
                strokeWidth="22"
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 0.7 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 0.38, ease: 'easeOut' }}
              />
              {/* Vibrant green protection arrow shaft */}
              <motion.line
                x1={protectionArrowGeom.startX}
                y1={protectionArrowGeom.startY}
                x2={protectionArrowGeom.shaftEndX}
                y2={protectionArrowGeom.shaftEndY}
                stroke="#10B981"
                strokeWidth="14"
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.38, ease: 'easeOut' }}
              />
              {/* Green Arrowhead */}
              <motion.polygon
                points={protectionArrowGeom.headPoints}
                fill="#10B981"
                stroke="#FFFFFF"
                strokeWidth="4"
                strokeLinejoin="round"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.22, delay: 0.2 }}
              />
              {/* Midpoint Emerald Shield Emblem */}
              <motion.g
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: [0, 1.18, 1], opacity: 1 }}
                transition={{ duration: 0.35, delay: 0.22 }}
                style={{
                  transformOrigin: `${protectionArrowGeom.midX}px ${protectionArrowGeom.midY}px`,
                }}
              >
                <circle
                  cx={protectionArrowGeom.midX}
                  cy={protectionArrowGeom.midY}
                  r="24"
                  fill="#059669"
                  stroke="#FFFFFF"
                  strokeWidth="5"
                />
                <path
                  d={`M ${protectionArrowGeom.midX} ${protectionArrowGeom.midY - 12} L ${
                    protectionArrowGeom.midX + 11
                  } ${protectionArrowGeom.midY - 7} V ${protectionArrowGeom.midY + 1} C ${
                    protectionArrowGeom.midX + 11
                  } ${protectionArrowGeom.midY + 8} ${protectionArrowGeom.midX + 6} ${
                    protectionArrowGeom.midY + 12
                  } ${protectionArrowGeom.midX} ${protectionArrowGeom.midY + 14} C ${
                    protectionArrowGeom.midX - 6
                  } ${protectionArrowGeom.midY + 12} ${protectionArrowGeom.midX - 11} ${
                    protectionArrowGeom.midY + 8
                  } ${protectionArrowGeom.midX - 11} ${protectionArrowGeom.midY + 1} V ${
                    protectionArrowGeom.midY - 7
                  } Z`}
                  fill="#FFFFFF"
                />
              </motion.g>
            </svg>
          )}

          {/* 3. Cause-and-Effect RED ATTACK ARROW when moving onto an unsafe square */}
          {redAttackArrow && redAttackArrowGeom && (
            <svg
              key={redAttackArrow.key}
              data-testid="bodyguard-red-arrow"
              viewBox={`0 0 ${svgSize} ${svgSize}`}
              className="absolute inset-0 w-full h-full pointer-events-none z-30"
            >
              <motion.line
                x1={redAttackArrowGeom.startX}
                y1={redAttackArrowGeom.startY}
                x2={redAttackArrowGeom.shaftEndX}
                y2={redAttackArrowGeom.shaftEndY}
                stroke="rgba(255,255,255,0.92)"
                strokeWidth="22"
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.32 }}
              />
              <motion.line
                x1={redAttackArrowGeom.startX}
                y1={redAttackArrowGeom.startY}
                x2={redAttackArrowGeom.shaftEndX}
                y2={redAttackArrowGeom.shaftEndY}
                stroke="#EF4444"
                strokeWidth="14"
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.32 }}
              />
              <motion.polygon
                points={redAttackArrowGeom.headPoints}
                fill="#EF4444"
                stroke="#FFFFFF"
                strokeWidth="4"
                strokeLinejoin="round"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.2, delay: 0.14 }}
              />
            </svg>
          )}
        </div>
      </div>

      {/* 4. FIXED BOTTOM ACTION DOCK (h-[76px]) */}
      <footer className="h-[76px] shrink-0 w-full max-w-[520px] mx-auto px-3 pb-3 pt-1 flex items-center justify-between gap-2.5">
        <div className="h-12 px-3.5 rounded-2xl bg-[#34312D] border border-white/10 flex items-center gap-2 shrink-0 tabular-nums">
          <Gem className="w-4 h-4 text-emerald-400" />
          <span className="text-sm font-black text-white">{solvedCount}</span>
          <span className="text-[11px] font-bold text-[#BABABA]">حماية</span>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.playSelect();
            resetRound(level, roundIndex + 1);
          }}
          aria-label="لغز حماية جديد"
          className="h-12 w-12 rounded-2xl bg-[#383531] hover:bg-[#47433E] border-b-4 border-[#1F1D1B] flex items-center justify-center text-[#D6D3CF] active:scale-95 transition-all shrink-0"
        >
          <RotateCcw className="w-5 h-5" />
        </button>

        <button
          type="button"
          data-testid="bodyguard-next-btn"
          disabled={!isRoundComplete}
          onClick={() => {
            soundEngine.playSelect();
            resetRound(level, roundIndex + 1);
          }}
          className={`flex-1 h-12 rounded-2xl font-black text-base flex items-center justify-center gap-2 border-b-4 transition-all active:scale-95 ${
            isRoundComplete
              ? 'bg-[#81B64C] hover:bg-[#8EC258] border-[#5B8731] text-white shadow-lg'
              : 'bg-[#34312D] border-[#1F1D1B] text-[#7D7974] cursor-not-allowed'
          }`}
        >
          <span>التالي</span>
          <ArrowLeft className="w-5 h-5" />
        </button>
      </footer>
    </div>
  );
};
