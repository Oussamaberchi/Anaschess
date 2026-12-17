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
import { shouldAutoOfferStoryForLesson } from '@/src/data/pieceStoriesData';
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
import {
  buildFocusedSkillLesson,
  buildSrsReviewLesson,
  createInitialLearningStats,
  getDailyReviewQueue,
  inferSkillFromPuzzle,
  loadLearningStats,
  markSrsReviewSessionFinished,
  recordDrillOutcome,
  resetLearningStats,
  saveLearningStats,
  type ChessSkillId,
  type LearningStatsState,
} from '@/src/utils/learningStats';
import { TopHud } from './TopHud';
import { BottomNav } from './BottomNav';
import { LearnMap } from './LearnMap';
import { AcademyLessonScreen } from './AcademyLessonScreen';
import { PiecePlaygroundModal } from './PiecePlaygroundModal';
import { PieceStoryModal } from './PieceStoryModal';
import { AdventureMap } from './AdventureMap';
import { PuzzleArena } from './PuzzleArena';
import { RealMatchArena } from './RealMatchArena';
import { MiniGamesHub } from './MiniGamesHub';
import { ParentDashboard } from './ParentDashboard';
import {
  buildMixModeSession,
  type MixSkillRevealMeta,
} from '@/src/engine/mixModeEngine';
import type { RankId } from '@/src/data/curriculum';

export const ChessAdventureApp: React.FC = () => {
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<AppTab>('learn');
  const [activeAcademyLesson, setActiveAcademyLesson] = useState<AcademyLesson | null>(null);
  const [activePuzzle, setActivePuzzle] = useState<PuzzleLevel | null>(null);
  const [isMatchPlaying, setIsMatchPlaying] = useState(false);
  const [isMiniGamePlaying, setIsMiniGamePlaying] = useState(false);
  const [activeSpecialSession, setActiveSpecialSession] = useState<{
    kind: 'srs' | 'focused' | 'mix';
    lesson: AcademyLesson;
    mixRevealByDrillId?: Record<string, MixSkillRevealMeta>;
  } | null>(null);
  const [showPlayground, setShowPlayground] = useState(false);
  const [storyModal, setStoryModal] = useState<{
    initialPiece: PieceSymbol | null;
    pendingLesson: AcademyLesson | null;
  } | null>(null);
  const [todayDateStr, setTodayDateStr] = useState('');

  const [progress, setProgress] = useState<PlayerProgress>(createInitialProgress);
  const [settings, setSettings] = useState<PlayerSettings>(createInitialSettings);
  const [telemetry, setTelemetry] = useState<TelemetryData>(createInitialTelemetry);
  const [learningStats, setLearningStats] = useState<LearningStatsState>(
    createInitialLearningStats
  );

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      const loadedProgress = loadProgress();
      const loadedSettings = loadSettings();
      const loadedTelemetry = loadTelemetry();
      const loadedLearningStats = loadLearningStats();
      setProgress(loadedProgress);
      setSettings(loadedSettings);
      setTelemetry(loadedTelemetry);
      setLearningStats(loadedLearningStats);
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
    if (!hydrated) return;
    saveLearningStats(learningStats);
  }, [learningStats, hydrated]);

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
    setStoryModal(null);
    setActivePuzzle(null);
    setActiveAcademyLesson(null);
    setActiveSpecialSession(null);
    setIsMiniGamePlaying(false);
    setActiveTab(tab);
  };

  const handleCompleteStory = useCallback((piece: PieceSymbol) => {
    setProgress((prev) => {
      const prevCompleted = prev.completedStories ?? [];
      const prevSeen = prev.seenStoryPrompts ?? [];
      const isFirstTime = !prevCompleted.includes(piece);
      return {
        ...prev,
        gems: isFirstTime ? prev.gems + 5 : prev.gems,
        completedStories: isFirstTime ? [...prevCompleted, piece] : prevCompleted,
        seenStoryPrompts: prevSeen.includes(piece) ? prevSeen : [...prevSeen, piece],
      };
    });
  }, []);

  const handleMarkStorySeen = useCallback((piece: PieceSymbol) => {
    setProgress((prev) => {
      const prevSeen = prev.seenStoryPrompts ?? [];
      if (prevSeen.includes(piece)) return prev;
      return {
        ...prev,
        seenStoryPrompts: [...prevSeen, piece],
      };
    });
  }, []);

  const handleSelectAcademyLesson = useCallback(
    (lesson: AcademyLesson) => {
      soundEngine.playSelect();
      const autoStory = shouldAutoOfferStoryForLesson(lesson.id, progress);
      if (autoStory) {
        setStoryModal({ initialPiece: autoStory.piece, pendingLesson: lesson });
        return;
      }
      setActiveAcademyLesson(lesson);
    },
    [progress]
  );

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
      if (data.isCorrect) {
        const skillId = inferSkillFromPuzzle(data.puzzle);
        const firstTry = data.totalAttemptsOnPuzzle <= 1 && data.hintsUsedOnPuzzle === 0;
        setLearningStats((prev) =>
          recordDrillOutcome(prev, {
            drillId: data.puzzle.id,
            skillId,
            firstTry,
            enqueueInSrs: true,
            source: 'puzzle',
          })
        );
      }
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

  const handleAwardMiniGameGems = useCallback((gemsEarned: number) => {
    setProgress((prev) => ({
      ...prev,
      gems: prev.gems + gemsEarned,
    }));
  }, []);

  const handleAcademyDrillOutcome = useCallback(
    (outcome: {
      drillId: string;
      skillId: ChessSkillId;
      firstTry: boolean;
      lessonId: string;
    }) => {
      setLearningStats((prev) =>
        recordDrillOutcome(prev, {
          drillId: outcome.drillId,
          skillId: outcome.skillId,
          firstTry: outcome.firstTry,
          enqueueInSrs: true,
          source: 'academy',
          lessonId: outcome.lessonId,
        })
      );
    },
    []
  );

  const handleMiniGameSkillOutcome = useCallback((skillId: ChessSkillId, firstTry: boolean) => {
    setLearningStats((prev) =>
      recordDrillOutcome(prev, {
        drillId: `minigame-${skillId}-${Date.now()}`,
        skillId,
        firstTry,
        enqueueInSrs: false,
      })
    );
  }, []);

  const dailyReviewQueue = useMemo(() => {
    if (!hydrated) {
      return { dueItems: [], quickRetryItems: [], combined: [] };
    }
    return getDailyReviewQueue(learningStats);
  }, [learningStats, hydrated]);

  const dailyReviewSummary = useMemo(
    () => ({
      totalCount: dailyReviewQueue.combined.length,
      dueSrsCount: dailyReviewQueue.dueItems.length,
      quickRetryCount: dailyReviewQueue.quickRetryItems.length,
    }),
    [dailyReviewQueue]
  );

  const handleStartDailyReview = useCallback(() => {
    const reviewLesson = buildSrsReviewLesson(dailyReviewQueue.combined);
    if (!reviewLesson) return;
    soundEngine.playSelect();
    voicePlayer.stop();
    setActiveAcademyLesson(null);
    setActivePuzzle(null);
    setActiveSpecialSession({ kind: 'srs', lesson: reviewLesson });
  }, [dailyReviewQueue.combined]);

  const handleStartFocusedSession = useCallback((skillId: ChessSkillId) => {
    const focusedLesson = buildFocusedSkillLesson(skillId);
    soundEngine.playSelect();
    voicePlayer.stop();
    setActiveAcademyLesson(null);
    setActivePuzzle(null);
    setActiveSpecialSession({ kind: 'focused', lesson: focusedLesson });
  }, []);

  const handleStartMixMode = useCallback((unlockedRanks: RankId[]) => {
    const session = buildMixModeSession({ unlockedRanks });
    soundEngine.playSelect();
    voicePlayer.stop();
    setActiveAcademyLesson(null);
    setActivePuzzle(null);
    setActiveSpecialSession({
      kind: 'mix',
      lesson: session.lesson,
      mixRevealByDrillId: session.revealByDrillId,
    });
  }, []);

  const handleSpecialSessionCompleted = useCallback(
    (_lesson: AcademyLesson, _starsEarned: number, gemsEarned: number) => {
      setProgress((prev) => ({
        ...prev,
        gems: prev.gems + gemsEarned,
      }));
      if (activeSpecialSession?.kind === 'srs') {
        setLearningStats((prev) => markSrsReviewSessionFinished(prev));
      }
    },
    [activeSpecialSession]
  );

  const handleResetAll = () => {
    const fresh = resetAllStoredData();
    const freshStats = resetLearningStats();
    setProgress(fresh.progress);
    setSettings(fresh.settings);
    setTelemetry(fresh.telemetry);
    setLearningStats(freshStats);
    setActivePuzzle(null);
    setActiveAcademyLesson(null);
    setActiveSpecialSession(null);
    setShowPlayground(false);
    setStoryModal(null);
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
    Boolean(activeSpecialSession) ||
    (activeTab === 'learn' && Boolean(activeAcademyLesson)) ||
    (activeTab === 'map' && Boolean(activePuzzle)) ||
    (activeTab === 'match' && isMatchPlaying) ||
    (activeTab === 'drill' && isMiniGamePlaying);
  const hideTopHud = isImmersiveGameplay;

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
            : 'overflow-y-auto [-webkit-overflow-scrolling:touch]'
        }`}
      >
        {activeSpecialSession ? (
          <AcademyLessonScreen
            key={`${activeSpecialSession.kind}-${activeSpecialSession.lesson.id}`}
            lesson={activeSpecialSession.lesson}
            hasNextLesson={false}
            showCoordinates={settings.showCoordinates}
            visionHelperEnabled={settings.visionHelperEnabled}
            voiceCoachEnabled={settings.voiceCoachEnabled}
            soundEnabled={settings.soundEnabled}
            skipIntroDemo={true}
            mixRevealByDrillId={activeSpecialSession.mixRevealByDrillId}
            customIntroAudioKey={
              activeSpecialSession.kind === 'srs'
                ? 'srs_review_intro'
                : activeSpecialSession.kind === 'mix'
                  ? 'mix_mode_intro'
                  : 'focused_session_intro'
            }
            customCompleteAudioKey={
              activeSpecialSession.kind === 'srs'
                ? 'srs_review_complete'
                : activeSpecialSession.kind === 'mix'
                  ? 'mix_complete'
                  : undefined
            }
            onToggleSound={handleToggleSound}
            onDrillOutcome={handleAcademyDrillOutcome}
            onLessonCompleted={handleSpecialSessionCompleted}
            onNextLesson={() => {
              voicePlayer.stop();
              setActiveSpecialSession(null);
            }}
            onBackToMap={() => {
              voicePlayer.stop();
              setActiveSpecialSession(null);
            }}
          />
        ) : (
          <>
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
                onDrillOutcome={handleAcademyDrillOutcome}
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
                dailyReviewSummary={dailyReviewSummary}
                onStartDailyReview={handleStartDailyReview}
                onSelectLesson={handleSelectAcademyLesson}
                onOpenPlayground={() => {
                  soundEngine.playSelect();
                  setShowPlayground(true);
                }}
                onOpenStories={() => {
                  soundEngine.playSelect();
                  setStoryModal({ initialPiece: null, pendingLesson: null });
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
                dailyReviewSummary={dailyReviewSummary}
                onStartDailyReview={handleStartDailyReview}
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
              <MiniGamesHub
                progress={progress}
                settings={settings}
                onToggleSound={handleToggleSound}
                onActiveGameChange={setIsMiniGamePlaying}
                onStartMixMode={handleStartMixMode}
                onAwardMiniGameGems={handleAwardMiniGameGems}
                onMiniGameSkillOutcome={handleMiniGameSkillOutcome}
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
                learningStats={learningStats}
                onStartFocusedSession={handleStartFocusedSession}
                onUpdateSettings={handleUpdateSettings}
                onResetAllData={handleResetAll}
              />
            )}
          </>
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

      {storyModal && (
        <PieceStoryModal
          initialPiece={storyModal.initialPiece}
          completedStories={progress.completedStories ?? []}
          pendingLessonTitle={storyModal.pendingLesson?.titleAr ?? null}
          onCompleteStory={handleCompleteStory}
          onProceedToLesson={
            storyModal.pendingLesson
              ? () => {
                  const targetLesson = storyModal.pendingLesson;
                  if (storyModal.initialPiece) {
                    handleMarkStorySeen(storyModal.initialPiece);
                  }
                  setStoryModal(null);
                  if (targetLesson) {
                    setActiveAcademyLesson(targetLesson);
                  }
                }
              : undefined
          }
          onClose={() => {
            voicePlayer.stop();
            setStoryModal(null);
          }}
        />
      )}
    </div>
  );
};
