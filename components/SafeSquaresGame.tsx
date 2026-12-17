'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Gem,
  RotateCcw,
  Shield,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ChessPieceSvg } from './ChessPieces';
import { CoachSpeechSlot, type CoachBubbleTone } from './CoachSpeechSlot';
import {
  RADAR_PIECE_NAMES_AR,
  SAFE_SQUARES_LEVELS,
  coordKey,
  generateSafeSquaresPuzzle,
  type RadarCoord,
  type RadarEnemyPiece,
  type RadarLevel,
} from '@/src/engine/safeSquaresGame';
import { soundEngine } from '@/lib/sound-effects';
import { voicePlayer } from '@/src/utils/voicePlayer';
import type { AudioKey } from '@/src/data/audioManifest';

interface SafeSquaresGameProps {
  soundEnabled: boolean;
  voiceCoachEnabled: boolean;
  onToggleSound: () => void;
  onAwardGems: (gems: number) => void;
  onRoundOutcome?: (firstTry: boolean) => void;
  onBack: () => void;
}

interface RadarAttackArrowState {
  attacker: RadarEnemyPiece;
  target: RadarCoord;
  key: number;
}

export const SafeSquaresGame: React.FC<SafeSquaresGameProps> = ({
  soundEnabled,
  voiceCoachEnabled,
  onToggleSound,
  onAwardGems,
  onRoundOutcome,
  onBack,
}) => {
  const [level, setLevel] = useState<RadarLevel>(1);
  const [roundIndex, setRoundIndex] = useState(0);
  const [foundSafeKeys, setFoundSafeKeys] = useState<string[]>([]);
  const [solvedCount, setSolvedCount] = useState(0);
  const [attackArrow, setAttackArrow] = useState<RadarAttackArrowState | null>(null);
  const [roundHadMistake, setRoundHadMistake] = useState(false);
  const [isRoundComplete, setIsRoundComplete] = useState(false);

  const [coachTitle, setCoachTitle] = useState<string | null>('المربع الآمن');
  const [coachText, setCoachText] = useState<string>(
    'اضغط على كل المربعات الآمنة البعيدة عن هجوم القطع السوداء!'
  );
  const [coachTone, setCoachTone] = useState<CoachBubbleTone>('neutral');
  const [lastAudioKey, setLastAudioKey] = useState<AudioKey>('minigame_safe_intro');

  const puzzle = useMemo(
    () => generateSafeSquaresPuzzle(level, roundIndex, 77),
    [level, roundIndex]
  );

  const safeKeySet = useMemo(() => new Set(puzzle.safeKeys), [puzzle.safeKeys]);
  const candidateMap = useMemo(() => {
    const map = new Map<string, RadarCoord>();
    for (const c of puzzle.candidates) {
      map.set(coordKey(c.r, c.c), c);
    }
    return map;
  }, [puzzle.candidates]);

  const enemyMap = useMemo(() => {
    const map = new Map<string, RadarEnemyPiece>();
    for (const e of puzzle.enemies) {
      map.set(coordKey(e.r, e.c), e);
    }
    return map;
  }, [puzzle.enemies]);

  useEffect(() => {
    if (voiceCoachEnabled) {
      voicePlayer.play('minigame_safe_intro', true);
    }
    return () => {
      voicePlayer.stop();
    };
  }, [voiceCoachEnabled]);

  useEffect(() => {
    if (!attackArrow) return;
    const id = window.setTimeout(() => {
      setAttackArrow(null);
    }, 1450);
    return () => window.clearTimeout(id);
  }, [attackArrow]);

  const handleReplayVoice = useCallback(() => {
    soundEngine.playSelect();
    voicePlayer.play(lastAudioKey, true);
  }, [lastAudioKey]);

  const resetPuzzleUi = useCallback((nextLevel: RadarLevel, nextIndex: number) => {
    setLevel(nextLevel);
    setRoundIndex(nextIndex);
    setFoundSafeKeys([]);
    setAttackArrow(null);
    setRoundHadMistake(false);
    setIsRoundComplete(false);
    setCoachTitle('المربع الآمن');
    setCoachText('اضغط على كل المربعات الآمنة البعيدة عن هجوم القطع السوداء!');
    setCoachTone('neutral');
    setLastAudioKey('minigame_safe_intro');
  }, []);

  const handleTapCandidate = useCallback(
    (coord: RadarCoord) => {
      if (isRoundComplete) return;
      const key = coordKey(coord.r, coord.c);
      if (foundSafeKeys.includes(key)) return;

      if (safeKeySet.has(key)) {
        const nextFound = [...foundSafeKeys, key];
        setFoundSafeKeys(nextFound);
        setAttackArrow(null);
        setLastAudioKey('safe_square_good');

        const remaining = puzzle.safeKeys.length - nextFound.length;
        if (remaining <= 0) {
          setIsRoundComplete(true);
          setSolvedCount((c) => c + 1);
          setCoachTitle('ممتاز يا أنس!');
          setCoachText('أوجدت كل المربعات الآمنة بذكاء! اضغط التالي للجولة القادمة.');
          setCoachTone('success');
          soundEngine.playVictory();
          if (voiceCoachEnabled) {
            voicePlayer.play('safe_square_good', true);
          }
          onRoundOutcome?.(!roundHadMistake);
          onAwardGems(4);
        } else {
          setCoachTitle('مربع آمن!');
          setCoachText(
            remaining === 1
              ? 'أحسنت يا أنس! بقي مربع آمن واحد فقط.'
              : `أحسنت يا أنس! بقي ${remaining} مربعات آمنة.`
          );
          setCoachTone('success');
          soundEngine.playStar();
          if (voiceCoachEnabled) {
            voicePlayer.play('safe_square_good', true);
          }
        }
      } else {
        // Unsafe square tapped -> Cause-and-Effect Red Attack Arrow (~1400ms)
        const attacker = puzzle.dangerAttackersByKey[key] ?? puzzle.enemies[0];
        setRoundHadMistake(true);

        setAttackArrow({
          attacker,
          target: coord,
          key: Date.now(),
        });
        setLastAudioKey('safe_square_danger');
        setCoachTitle('احذر يا أنس!');
        setCoachText(
          `هذا المربع تحت هجوم ${RADAR_PIECE_NAMES_AR[attacker.type]} السوداء! انظر للسهم الأحمر.`
        );
        setCoachTone('warning');
        soundEngine.playHmm();
        if (voiceCoachEnabled) {
          voicePlayer.play('safe_square_danger', true);
        }
      }
    },
    [
      isRoundComplete,
      foundSafeKeys,
      safeKeySet,
      puzzle,
      roundHadMistake,
      voiceCoachEnabled,
      onRoundOutcome,
      onAwardGems,
    ]
  );

  // Geometry for animated SVG Cause-and-Effect Red Arrow across the N×N board
  const svgSize = puzzle.boardSize * 100;
  const arrowGeometry = useMemo(() => {
    if (!attackArrow) return null;
    const x1 = attackArrow.attacker.c * 100 + 50;
    const y1 = attackArrow.attacker.r * 100 + 50;
    const x2 = attackArrow.target.c * 100 + 50;
    const y2 = attackArrow.target.r * 100 + 50;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist;
    const uy = dy / dist;
    const startX = x1 + ux * 18;
    const startY = y1 + uy * 18;
    const tipX = x2 - ux * 12;
    const tipY = y2 - uy * 12;
    const shaftEndX = tipX - ux * 18;
    const shaftEndY = tipY - uy * 18;
    const headBaseX = tipX - ux * 28;
    const headBaseY = tipY - uy * 28;
    const perpX = -uy * 19;
    const perpY = ux * 19;
    const headPoints = `${tipX},${tipY} ${headBaseX + perpX},${headBaseY + perpY} ${
      headBaseX - perpX
    },${headBaseY - perpY}`;
    return { x1, y1, x2, y2, startX, startY, shaftEndX, shaftEndY, headPoints };
  }, [attackArrow]);

  const rows = useMemo(
    () => Array.from({ length: puzzle.boardSize }, (_, idx) => idx),
    [puzzle.boardSize]
  );
  const cols = rows;

  return (
    <div
      data-testid="safe-squares-game"
      className="h-[100dvh] w-full overflow-hidden flex flex-col justify-between bg-[#262421] text-white select-none"
    >
      {/* 1. FIXED TOP BAR (h-12) */}
      <header className="h-12 shrink-0 w-full max-w-[560px] mx-auto px-2.5 flex items-center justify-between gap-1.5 border-b border-white/10">
        <button
          type="button"
          data-testid="safe-back-btn"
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
          {SAFE_SQUARES_LEVELS.map((lvl) => {
            const active = level === lvl.level;
            return (
              <button
                key={lvl.level}
                type="button"
                data-testid={`safe-level-${lvl.level}`}
                onClick={() => {
                  soundEngine.playSelect();
                  resetPuzzleUi(lvl.level, 0);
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
            data-testid="safe-progress-counter"
            className="h-9 px-2.5 rounded-xl bg-[#383531] border border-white/10 text-xs font-black text-emerald-300 flex items-center gap-1"
          >
            <Check className="w-3.5 h-3.5" />
            <span>
              {foundSafeKeys.length}/{puzzle.safeKeys.length}
            </span>
          </div>
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'كتم الصوت' : 'تفعيل الصوت'}
            className="w-9 h-9 rounded-xl bg-[#383531] hover:bg-[#46423D] flex items-center justify-center text-white"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-rose-400" />}
          </button>
        </div>
      </header>

      {/* 2. FIXED COACH SPEECH SLOT (h-[84px] shrink-0) */}
      <CoachSpeechSlot
        title={coachTitle}
        text={coachText}
        tone={coachTone}
        onReplayVoice={handleReplayVoice}
        speakButtonTestId="safe-speak-btn"
        stepBadge={`رادار ${puzzle.boardSize}×${puzzle.boardSize}`}
      />

      {/* 3. CHESS.COM-PALETTE N×N RADAR BOARD (Locked square viewport, zero shift) */}
      <div className="flex-1 min-h-0 w-full flex items-center justify-center px-2">
        <div
          dir="ltr"
          data-testid="safe-radar-board"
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
                const candidate = candidateMap.get(key);
                const isSafeCandidate = safeKeySet.has(key);
                const isFoundSafe = foundSafeKeys.includes(key);
                const isDangerFlash =
                  attackArrow !== null &&
                  attackArrow.target.r === r &&
                  attackArrow.target.c === c;
                const isActiveAttacker =
                  attackArrow !== null &&
                  attackArrow.attacker.r === r &&
                  attackArrow.attacker.c === c;

                const bgClass = isDangerFlash
                  ? 'bg-rose-400/90'
                  : isFoundSafe
                  ? 'bg-[#81B64C]'
                  : isLight
                  ? 'bg-[#DEE3E6]'
                  : 'bg-[#8CA2AD]';

                return (
                  <div
                    key={key}
                    className={`relative flex items-center justify-center transition-colors duration-200 ${bgClass}`}
                  >
                    {/* Enemy Piece */}
                    {enemy && (
                      <div
                        data-testid={`radar-enemy-${enemy.type}`}
                        className={`w-[88%] h-[88%] flex items-center justify-center ${
                          isActiveAttacker
                            ? 'ring-4 ring-rose-500 rounded-full bg-rose-500/20 animate-pulse'
                            : ''
                        }`}
                      >
                        <ChessPieceSvg type={enemy.type} color="b" />
                      </div>
                    )}

                    {/* Candidate Shield Square */}
                    {candidate && !enemy && (
                      <button
                        type="button"
                        data-testid={
                          isSafeCandidate ? 'radar-candidate-safe' : 'radar-candidate-unsafe'
                        }
                        data-coord={key}
                        data-found={isFoundSafe ? 'true' : 'false'}
                        onClick={() => handleTapCandidate(candidate)}
                        aria-label="فحص أمان هذا المربع"
                        className={`w-[82%] h-[82%] rounded-xl flex items-center justify-center transition-all active:scale-90 ${
                          isFoundSafe
                            ? 'bg-white/25 text-white ring-2 ring-white shadow-inner cursor-default'
                            : isDangerFlash
                            ? 'bg-rose-600 text-white ring-2 ring-white shadow-lg scale-95'
                            : 'bg-sky-500/90 hover:bg-sky-400 text-white border-b-4 border-sky-700 shadow-md'
                        }`}
                      >
                        {isFoundSafe ? (
                          <Check className="w-[62%] h-[62%] stroke-[3.5]" />
                        ) : (
                          <Shield className="w-[58%] h-[58%] fill-white/25" />
                        )}
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Animated Cause-and-Effect Red Attack Arrow Overlay */}
          {attackArrow && arrowGeometry && (
            <svg
              key={attackArrow.key}
              data-testid="radar-red-arrow"
              viewBox={`0 0 ${svgSize} ${svgSize}`}
              className="absolute inset-0 w-full h-full pointer-events-none z-30"
            >
              {/* Attacker origin pulse */}
              <motion.circle
                cx={arrowGeometry.x1}
                cy={arrowGeometry.y1}
                r="34"
                fill="rgba(239, 68, 68, 0.24)"
                stroke="#EF4444"
                strokeWidth="6"
                initial={{ scale: 0.75, opacity: 0 }}
                animate={{ scale: [0.9, 1.12, 1], opacity: 1 }}
                transition={{ duration: 0.3 }}
                style={{ transformOrigin: `${arrowGeometry.x1}px ${arrowGeometry.y1}px` }}
              />
              {/* Endangered target square ring */}
              <motion.circle
                cx={arrowGeometry.x2}
                cy={arrowGeometry.y2}
                r="36"
                fill="rgba(239, 68, 68, 0.16)"
                stroke="#DC2626"
                strokeWidth="7"
                strokeDasharray="12 8"
                initial={{ scale: 0.7, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.28, delay: 0.12 }}
                style={{ transformOrigin: `${arrowGeometry.x2}px ${arrowGeometry.y2}px` }}
              />
              {/* Crisp white contrast border behind arrow shaft */}
              <motion.line
                x1={arrowGeometry.startX}
                y1={arrowGeometry.startY}
                x2={arrowGeometry.shaftEndX}
                y2={arrowGeometry.shaftEndY}
                stroke="rgba(255,255,255,0.92)"
                strokeWidth="22"
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 0.7 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 0.34, ease: 'easeOut' }}
              />
              {/* Animated red cause-and-effect arrow shaft */}
              <motion.line
                x1={arrowGeometry.startX}
                y1={arrowGeometry.startY}
                x2={arrowGeometry.shaftEndX}
                y2={arrowGeometry.shaftEndY}
                stroke="#EF4444"
                strokeWidth="14"
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.34, ease: 'easeOut' }}
              />
              {/* Arrowhead */}
              <motion.polygon
                points={arrowGeometry.headPoints}
                fill="#EF4444"
                stroke="#FFFFFF"
                strokeWidth="4"
                strokeLinejoin="round"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.2, delay: 0.16 }}
              />
            </svg>
          )}
        </div>
      </div>

      {/* 4. FIXED BOTTOM ACTION DOCK (h-[76px]) */}
      <footer className="h-[76px] shrink-0 w-full max-w-[520px] mx-auto px-3 pb-3 pt-1 flex items-center justify-between gap-2.5">
        <div className="h-12 px-3.5 rounded-2xl bg-[#34312D] border border-white/10 flex items-center gap-2 shrink-0">
          <Gem className="w-4 h-4 text-sky-400" />
          <span className="text-sm font-black text-white">{solvedCount}</span>
          <span className="text-[11px] font-bold text-[#BABABA]">جولة</span>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.playSelect();
            resetPuzzleUi(level, roundIndex + 1);
          }}
          aria-label="لغز جديد"
          className="h-12 w-12 rounded-2xl bg-[#383531] hover:bg-[#47433E] border-b-4 border-[#1F1D1B] flex items-center justify-center text-[#D6D3CF] active:scale-95 transition-all shrink-0"
        >
          <RotateCcw className="w-5 h-5" />
        </button>

        <button
          type="button"
          data-testid="safe-next-btn"
          disabled={!isRoundComplete}
          onClick={() => {
            soundEngine.playSelect();
            resetPuzzleUi(level, roundIndex + 1);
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
