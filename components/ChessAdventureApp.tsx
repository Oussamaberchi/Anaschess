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
import { LEARN_STAGES } from '@/lib/learn-curriculum';
import type { LearnStage } from '@/lib/learn-engine';
import { soundEngine } from '@/lib/sound-effects';
import { voiceCoach } from '@/lib/voice-coach';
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
import { LearnLessonScreen } from './LearnLessonScreen';
import { PiecePlaygroundModal } from './PiecePlaygroundModal';
import { AdventureMap } from './AdventureMap';
import { PuzzleArena } from './PuzzleArena';
import { RealMatchArena } from './RealMatchArena';
import { QuickDrillArena } from './QuickDrillArena';
import { ParentDashboard } from './ParentDashboard';

export const ChessAdventureApp: React.FC = () => {
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<AppTab>('learn');
  const [activeLearnStage, setActiveLearnStage] = useState<LearnStage | null>(null);
  const [activePuzzle, setActivePuzzle] = useState<PuzzleLevel | null>(null);
  const [showPlayground, setShowPlayground] = useState(false);
  const [autostartSkipIntro, setAutostartSkipIntro] = useState(false);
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
      voiceCoach.setEnabled(loadedSettings.voiceCoachEnabled);
      setTodayDateStr(new Date().toISOString().slice(0, 10));

      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        setAutostartSkipIntro(true);
        setActiveLearnStage(LEARN_STAGES[0]);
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
    voiceCoach.setEnabled(settings.voiceCoachEnabled);
  }, [settings, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    saveTelemetry(telemetry);
  }, [telemetry, hydrated]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.body.dataset.state = showPlayground
        ? 'playground'
        : activeLearnStage
        ? 'learning'
        : activePuzzle
        ? 'playing'
        : activeTab;
    }
  }, [activeTab, activePuzzle, activeLearnStage, showPlayground]);

  const totalStars = useMemo(() => getTotalStars(progress), [progress]);
  const dailyLessonsToday = useMemo(
    () => (todayDateStr ? getDailyLessonsToday(progress, todayDateStr) : 0),
    [progress, todayDateStr]
  );

  const handleTabChange = (tab: AppTab) => {
    soundEngine.playSelect();
    voiceCoach.stop();
    setShowPlayground(false);
    setAutostartSkipIntro(false);
    setActivePuzzle(null);
    setActiveLearnStage(null);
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

  const handleLearnStageCompleted = useCallback(
    (stage: LearnStage, starsEarned: number, gemsEarned: number, movesUsed: number) => {
      setProgress((prev) => {
        const existing = prev.learnLevels[stage.id];
        const prevStars = existing?.stars ?? 0;
        const bestStars = Math.max(prevStars, starsEarned);
        const bestAttempts = existing ? Math.min(existing.bestAttempts, movesUsed) : movesUsed;
        const gemGain = existing?.completed ? Math.max(2, Math.floor(gemsEarned / 2)) : gemsEarned;
        const nextBadges =
          stage.stageNumber === 7 && !prev.masteryBadges.includes(stage.piece)
            ? [...prev.masteryBadges, stage.piece]
            : prev.masteryBadges;
        const dailyUpdate = recordDailyLessonProgress(prev);

        return {
          ...prev,
          ...dailyUpdate,
          gems: prev.gems + gemGain,
          masteryBadges: nextBadges,
          learnLevels: {
            ...prev.learnLevels,
            [stage.id]: {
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
    setActiveLearnStage(null);
    setShowPlayground(false);
    soundEngine.setEnabled(fresh.settings.soundEnabled);
    voiceCoach.setEnabled(fresh.settings.voiceCoachEnabled);
  };

  const activeLearnIndex = activeLearnStage
    ? LEARN_STAGES.findIndex((s) => s.id === activeLearnStage.id)
    : -1;
  const hasNextLearnStage =
    activeLearnIndex >= 0 && activeLearnIndex < LEARN_STAGES.length - 1;

  const handleNextLearnStage = () => {
    if (!hasNextLearnStage) return;
    setActiveLearnStage(LEARN_STAGES[activeLearnIndex + 1]);
  };

  const activePuzzleIndex = activePuzzle
    ? CURRICULUM_PUZZLES.findIndex((p) => p.id === activePuzzle.id)
    : -1;
  const hasNextLevel = activePuzzleIndex >= 0 && activePuzzleIndex < CURRICULUM_PUZZLES.length - 1;

  const handleNextLevel = () => {
    if (!hasNextLevel) return;
    setActivePuzzle(CURRICULUM_PUZZLES[activePuzzleIndex + 1]);
  };

  return (
    <div className="min-h-[100dvh] flex flex-col">
      <TopHud
        totalStars={totalStars}
        gems={progress.gems}
        soundEnabled={settings.soundEnabled}
        onToggleSound={handleToggleSound}
      />

      <main className="flex-1">
        {activeTab === 'learn' && activeLearnStage && (
          <LearnLessonScreen
            key={activeLearnStage.id}
            stage={activeLearnStage}
            hasNextStage={hasNextLearnStage}
            showCoordinates={settings.showCoordinates}
            voiceCoachEnabled={settings.voiceCoachEnabled}
            skipStoryIntro={autostartSkipIntro}
            onStageCompleted={handleLearnStageCompleted}
            onNextStage={() => {
              setAutostartSkipIntro(false);
              handleNextLearnStage();
            }}
            onBackToMap={() => {
              voiceCoach.stop();
              setAutostartSkipIntro(false);
              setActiveLearnStage(null);
            }}
          />
        )}

        {activeTab === 'learn' && !activeLearnStage && (
          <LearnMap
            progress={progress}
            unlockAllLevels={settings.unlockAllLevels}
            dailyLessonsToday={dailyLessonsToday}
            onSelectStage={(s) => {
              soundEngine.playSelect();
              setAutostartSkipIntro(false);
              setActiveLearnStage(s);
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
            onRecordMatchMove={handleRecordMatchMove}
            onMatchComplete={handleMatchComplete}
            onSessionTime={(m) => handleSessionTime('match', m)}
          />
        )}

        {activeTab === 'drill' && (
          <QuickDrillArena
            progress={progress}
            settings={settings}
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

      <BottomNav activeTab={activeTab} onChangeTab={handleTabChange} />

      {showPlayground && (
        <PiecePlaygroundModal
          showCoordinates={settings.showCoordinates}
          onClose={() => {
            voiceCoach.stop();
            setShowPlayground(false);
          }}
        />
      )}
    </div>
  );
};
