'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { PieceSymbol } from 'chess.js';
import type {
  AppTab,
  BotLevel,
  MatchMode,
  PlayerProgress,
  PlayerSettings,
  PuzzleLevel,
  TelemetryData,
} from '@/lib/chess-types';
import { CURRICULUM_PUZZLES } from '@/lib/curriculum';
import {
  ALL_ACADEMY_LESSONS,
  getNextAcademyLesson,
  type AcademyLesson,
} from '@/src/data/curriculum';
import { soundEngine } from '@/lib/sound-effects';
import { voicePlayer } from '@/src/utils/voicePlayer';
import {
  createInitialProgress,
  createInitialSettings,
  createInitialTelemetry,
  getDailyLessonsToday,
  getTotalStars,
  loadProgress,
  loadSettings,
  loadTelemetry,
  recordCompletedMatch,
  recordDailyLessonProgress,
  recordMatchMove,
  recordPuzzleAttempt,
  recordSessionDuration,
  resetAllStoredData,
  saveProgress,
  saveSettings,
  saveTelemetry,
} from '@/lib/telemetry';
import { TopHud } from './TopHud';
import { BottomNav } from './BottomNav';
import { LearnMap } from './LearnMap';
import { AcademyLessonScreen } from './AcademyLessonScreen';
import { PiecePlaygroundModal } from './PiecePlaygroundModal';
import { AdventureMap } from './AdventureMap';
import { PuzzleArena } from './PuzzleArena';
import { RealMatchArena } from './RealMatchArena';
import { QuickDrillArena } from './QuickDrillArena';
import { ParentDashboard } from './ParentDashboard';

export const ChessAdventureApp: React.FC = () => {
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<AppTab>('learn');
  const [activeAcademyLesson, setActiveAcademyLesson] = useState<AcademyLesson | null>(null);
  const [activePuzzle, setActivePuzzle] = useState<PuzzleLevel | null>(null);
  const [isMatchPlaying, setIsMatchPlaying] = useState(false);
  const [showPlayground, setShowPlayground] = useState(false);
  const [todayDateStr, setTodayDateStr] = useState('');

  const [progress, setProgress] = useState<PlayerProgress>(createInitialProgress);
  const [settings, setSettings] = useState<PlayerSettings>(createInitialSettings);
  const [telemetry, setTelemetry] = useState<TelemetryData>(createInitialTelemetry);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      const loadedProgress = loadProgress();
      const loadedSettings = loadSettings();
      const loadedTelemetry = loadTelemetry();
      setProgress(loadedProgress);
      setSettings(loadedSettings);
      setTelemetry(loadedTelemetry);
      soundEngine.setEnabled(loadedSettings.soundEnabled);
      voicePlayer.setEnabled(loadedSettings.voiceCoachEnabled);
      setTodayDateStr(new Date().toISOString().slice(0, 10));

      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        setActiveAcademyLesson(ALL_ACADEMY_LESSONS[0]);
      }
      setHydrated(true);
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveProgress(progress);
  }, [progress, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    saveSettings(settings);
    soundEngine.setEnabled(settings.soundEnabled);
    voicePlayer.setEnabled(settings.voiceCoachEnabled);
  }, [settings, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    saveTelemetry(telemetry);
  }, [telemetry, hydrated]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.body.dataset.state = showPlayground
        ? 'playground'
        : activeAcademyLesson
        ? 'learning'
        : activePuzzle
        ? 'playing'
        : activeTab;
    }
  }, [activeTab, activePuzzle, activeAcademyLesson, showPlayground]);

  const totalStars = useMemo(() => getTotalStars(progress), [progress]);
  const dailyLessonsToday = useMemo(
    () => (todayDateStr ? getDailyLessonsToday(progress, todayDateStr) : 0),
    [progress, todayDateStr]
  );

  const handleTabChange = (tab: AppTab) => {
    soundEngine.playSelect();
    voicePlayer.stop();
    setShowPlayground(false);
    setActivePuzzle(null);
    setActiveAcademyLesson(null);
    setActiveTab(tab);
  };

  const handleToggleSound = () => {
    setSettings((prev) => {
      const nextVal = !prev.soundEnabled;
      soundEngine.setEnabled(nextVal);
      if (nextVal) soundEngine.playSelect();
      return { ...prev, soundEnabled: nextVal };
    });
  };

  const handleUpdateSettings = (partial: Partial<PlayerSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  };

  const handleAcademyLessonCompleted = useCallback(
    (lesson: AcademyLesson, starsEarned: number, gemsEarned: number, mistakes: number) => {
      setProgress((prev) => {
        const existing = prev.learnLevels[lesson.id];
        const prevStars = existing?.stars ?? 0;
        const bestStars = Math.max(prevStars, starsEarned);
        const attemptsScore = mistakes + 1;
        const bestAttempts = existing
          ? Math.min(existing.bestAttempts, attemptsScore)
          : attemptsScore;
        const gemGain = existing?.completed ? Math.max(2, Math.floor(gemsEarned / 2)) : gemsEarned;
        const nextBadges =
          lesson.rankId === 1 &&
          lesson.focusPiece &&
          !prev.masteryBadges.includes(lesson.focusPiece)
            ? [...prev.masteryBadges, lesson.focusPiece]
            : prev.masteryBadges;
        const dailyUpdate = recordDailyLessonProgress(prev);

        return {
          ...prev,
          ...dailyUpdate,
          gems: prev.gems + gemGain,
          masteryBadges: nextBadges,
          learnLevels: {
            ...prev.learnLevels,
            [lesson.id]: {
              completed: true,
              stars: bestStars,
              bestAttempts,
            },
          },
        };
      });
    },
    []
  );

  const handlePuzzleAttemptTelemetry = useCallback(
    (data: {
      puzzle: PuzzleLevel;
      piece: PieceSymbol;
      isCorrect: boolean;
      decisionTimeMs: number;
      isHangingBlunder: boolean;
      missedFreeCapture: boolean;
      checkIgnored: boolean;
      totalAttemptsOnPuzzle: number;
      hintsUsedOnPuzzle: number;
    }) => {
      setTelemetry((prev) => recordPuzzleAttempt(prev, data));
    },
    []
  );

  const handlePuzzleSolved = useCallback(
    (puzzle: PuzzleLevel, starsEarned: number, gemsEarned: number, attempts: number) => {
      setProgress((prev) => {
        const existing = prev.levels[puzzle.id];
        const prevStars = existing?.stars ?? 0;
        const bestStars = Math.max(prevStars, starsEarned);
        const bestAttempts = existing ? Math.min(existing.bestAttempts, attempts) : attempts;
        const gemGain = existing?.completed ? Math.max(2, Math.floor(gemsEarned / 2)) : gemsEarned;
        const dailyUpdate = recordDailyLessonProgress(prev);
        return {
          ...prev,
          ...dailyUpdate,
          gems: prev.gems + gemGain,
          levels: {
            ...prev.levels,
            [puzzle.id]: {
              completed: true,
              stars: bestStars,
              bestAttempts,
            },
          },
        };
      });
    },
    []
  );

  const handleSessionTime = useCallback((mode: 'puzzle' | 'match' | 'drill', minutes: number) => {
    setTelemetry((prev) => recordSessionDuration(prev, mode, minutes));
  }, []);

  const handleRecordMatchMove = useCallback(
    (
      piece: PieceSymbol,
      options: {
        decisionTimeMs: number;
        blunderGuardTriggered?: boolean;
        missedFreeCapture?: boolean;
        checkIgnored?: boolean;
      }
    ) => {
      setTelemetry((prev) => recordMatchMove(prev, piece, options));
    },
    []
  );

  const handleMatchComplete = useCallback(
    (data: {
      mode: MatchMode;
      botLevel: BotLevel;
      result: 'win' | 'loss' | 'draw';
      totalMoves: number;
      blundersTriggered: number;
      pgn: string;
      gemsEarned: number;
    }) => {
      setProgress((prev) => ({ ...prev, gems: prev.gems + data.gemsEarned }));
      setTelemetry((prev) =>
        recordCompletedMatch(prev, {
          mode: data.mode,
          botLevel: data.botLevel,
          result: data.result,
          totalMoves: data.totalMoves,
          blundersTriggered: data.blundersTriggered,
          pgn: data.pgn,
        })
      );
    },
    []
  );

  const handleDrillSolved = useCallback((gemsEarned: number) => {
    setProgress((prev) => {
      const nextStreak = prev.drillStreak + 1;
      return {
        ...prev,
        gems: prev.gems + gemsEarned,
        drillStreak: nextStreak,
        bestDrillStreak: Math.max(prev.bestDrillStreak, nextStreak),
        totalDrillsSolved: prev.totalDrillsSolved + 1,
      };
    });
  }, []);

  const handleResetAll = () => {
    const fresh = resetAllStoredData();
    setProgress(fresh.progress);
    setSettings(fresh.settings);
    setTelemetry(fresh.telemetry);
    setActivePuzzle(null);
    setActiveAcademyLesson(null);
    setShowPlayground(false);
    soundEngine.setEnabled(fresh.settings.soundEnabled);
    voicePlayer.setEnabled(fresh.settings.voiceCoachEnabled);
  };

  const nextAcademyLesson = activeAcademyLesson
    ? getNextAcademyLesson(activeAcademyLesson.id)
    : null;

  const handleNextAcademyLesson = () => {
    if (!nextAcademyLesson) return;
    setActiveAcademyLesson(nextAcademyLesson);
  };

  const activePuzzleIndex = activePuzzle
    ? CURRICULUM_PUZZLES.findIndex((p) => p.id === activePuzzle.id)
    : -1;
  const hasNextLevel = activePuzzleIndex >= 0 && activePuzzleIndex < CURRICULUM_PUZZLES.length - 1;

  const handleNextLevel = () => {
    if (!hasNextLevel) return;
    setActivePuzzle(CURRICULUM_PUZZLES[activePuzzleIndex + 1]);
  };

  const maxTotalStars = ALL_ACADEMY_LESSONS.length * 3 + CURRICULUM_PUZZLES.length * 3;

  const isImmersiveGameplay =
    (activeTab === 'learn' && Boolean(activeAcademyLesson)) ||
    (activeTab === 'map' && Boolean(activePuzzle)) ||
    (activeTab === 'match' && isMatchPlaying);
  const hideTopHud = isImmersiveGameplay || activeTab === 'drill';

  return (
    <div className="min-h-[100dvh] w-full flex flex-col overflow-x-clip">
      {!hideTopHud && (
        <TopHud
          totalStars={totalStars}
          maxStars={maxTotalStars}
          gems={progress.gems}
          soundEnabled={settings.soundEnabled}
          onToggleSound={handleToggleSound}
        />
      )}

      <main
        className={`flex-1 w-full ${
          isImmersiveGameplay
            ? 'h-[100dvh] overflow-hidden'
            : activeTab === 'drill'
            ? 'h-[calc(100dvh-4rem)] overflow-hidden'
            : 'overflow-y-auto [-webkit-overflow-scrolling:touch]'
        }`}
      >
        {activeTab === 'learn' && activeAcademyLesson && (
          <AcademyLessonScreen
            key={activeAcademyLesson.id}
            lesson={activeAcademyLesson}
            hasNextLesson={Boolean(nextAcademyLesson)}
            showCoordinates={settings.showCoordinates}
            visionHelperEnabled={settings.visionHelperEnabled}
            voiceCoachEnabled={settings.voiceCoachEnabled}
            soundEnabled={settings.soundEnabled}
            onToggleSound={handleToggleSound}
            onLessonCompleted={handleAcademyLessonCompleted}
            onNextLesson={handleNextAcademyLesson}
            onBackToMap={() => {
              voicePlayer.stop();
              setActiveAcademyLesson(null);
            }}
          />
        )}

        {activeTab === 'learn' && !activeAcademyLesson && (
          <LearnMap
            progress={progress}
            unlockAllLevels={settings.unlockAllLevels}
            dailyLessonsToday={dailyLessonsToday}
            onSelectLesson={(l) => {
              soundEngine.playSelect();
              setActiveAcademyLesson(l);
            }}
            onOpenPlayground={() => {
              soundEngine.playSelect();
              setShowPlayground(true);
            }}
          />
        )}

        {activeTab === 'map' && activePuzzle && (
          <PuzzleArena
            key={activePuzzle.id}
            puzzle={activePuzzle}
            settings={settings}
            hasNextLevel={hasNextLevel}
            onToggleSound={handleToggleSound}
            onToggleVisionHelper={() =>
              handleUpdateSettings({ visionHelperEnabled: !settings.visionHelperEnabled })
            }
            onPuzzleAttemptTelemetry={handlePuzzleAttemptTelemetry}
            onPuzzleSolved={handlePuzzleSolved}
            onSessionTime={(m) => handleSessionTime('puzzle', m)}
            onNextLevel={handleNextLevel}
            onBackToMap={() => setActivePuzzle(null)}
          />
        )}

        {activeTab === 'map' && !activePuzzle && (
          <AdventureMap
            progress={progress}
            unlockAllLevels={settings.unlockAllLevels}
            onSelectPuzzle={(p) => {
              soundEngine.playSelect();
              setActivePuzzle(p);
            }}
          />
        )}

        {activeTab === 'match' && (
          <RealMatchArena
            settings={settings}
            onToggleSound={handleToggleSound}
            onActiveMatchChange={setIsMatchPlaying}
            onRecordMatchMove={handleRecordMatchMove}
            onMatchComplete={handleMatchComplete}
            onSessionTime={(m) => handleSessionTime('match', m)}
          />
        )}

        {activeTab === 'drill' && (
          <QuickDrillArena
            progress={progress}
            settings={settings}
            onToggleSound={handleToggleSound}
            onDrillSolved={handleDrillSolved}
            onDrillAttemptTelemetry={handlePuzzleAttemptTelemetry}
            onSessionTime={(m) => handleSessionTime('drill', m)}
          />
        )}

        {activeTab === 'parent' && (
          <ParentDashboard
            progress={progress}
            settings={settings}
            telemetry={telemetry}
            onUpdateSettings={handleUpdateSettings}
            onResetAllData={handleResetAll}
          />
        )}
      </main>

      {!isImmersiveGameplay && (
        <BottomNav activeTab={activeTab} onChangeTab={handleTabChange} />
      )}

      {showPlayground && (
        <PiecePlaygroundModal
          showCoordinates={settings.showCoordinates}
          onClose={() => {
            voicePlayer.stop();
            setShowPlayground(false);
          }}
        />
      )}
    </div>
  );
};
