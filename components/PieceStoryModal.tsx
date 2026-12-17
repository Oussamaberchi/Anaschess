'use client';

import React, { useEffect, useState } from 'react';
import type { PieceSymbol } from 'chess.js';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  Crown,
  Play,
  SkipForward,
  Sparkles,
  Star,
  Volume2,
  X,
} from 'lucide-react';
import {
  PIECE_STORIES_DATA,
  getPieceStoryByPiece,
  type GridCoord,
  type PieceStoryDef,
} from '@/src/data/pieceStoriesData';
import { soundEngine } from '@/lib/sound-effects';
import { voicePlayer } from '@/src/utils/voicePlayer';
import { ChessPieceSvg } from './ChessPieces';
import { StorySceneArt } from './StorySceneArt';

interface PieceStoryModalProps {
  /** Null opens the 6-piece Stories Library; passing a PieceSymbol jumps directly into that 3-slide story */
  initialPiece: PieceSymbol | null;
  /** Completed story stickers persisted in PlayerProgress */
  completedStories: PieceSymbol[];
  /** When auto-offered before a Rank 1 lesson, shows Skip ("تخطّي") and "ابدأ التدريب الآن!" CTA */
  pendingLessonTitle?: string | null;
  onCompleteStory: (piece: PieceSymbol) => void;
  /** Invoked when child finishes Slide 3 or clicks Skip in lesson-intro mode */
  onProceedToLesson?: () => void;
  onClose: () => void;
}

function sameCoord(a: GridCoord, b: GridCoord): boolean {
  return a.r === b.r && a.c === b.c;
}

export const PieceStoryModal: React.FC<PieceStoryModalProps> = ({
  initialPiece,
  completedStories,
  pendingLessonTitle = null,
  onCompleteStory,
  onProceedToLesson,
  onClose,
}) => {
  const [activePiece, setActivePiece] = useState<PieceSymbol | null>(initialPiece);
  const [slideIndex, setSlideIndex] = useState<0 | 1 | 2>(0);
  const [miniMovedTo, setMiniMovedTo] = useState<GridCoord | null>(null);
  const [stickerUnlockedNow, setStickerUnlockedNow] = useState(false);

  const isLessonOfferMode = Boolean(pendingLessonTitle && onProceedToLesson);
  const activeStory: PieceStoryDef | null = activePiece
    ? getPieceStoryByPiece(activePiece)
    : null;
  const activeSlide = activeStory ? activeStory.slides[slideIndex] : null;
  const alreadyEarnedSticker = activePiece ? completedStories.includes(activePiece) : false;
  const slide3Solved = Boolean(miniMovedTo || stickerUnlockedNow);

  // Auto-play the vocalized story clip whenever entering a story slide (fails silently if .mp3 missing)
  useEffect(() => {
    if (!activeSlide) return;
    const timer = window.setTimeout(() => {
      voicePlayer.play(activeSlide.audioKey, true);
    }, 120);
    return () => {
      window.clearTimeout(timer);
    };
  }, [activeSlide]);

  // Clean up any playing voice on modal close
  useEffect(() => {
    return () => {
      voicePlayer.stop();
    };
  }, []);

  const openPieceStory = (piece: PieceSymbol) => {
    soundEngine.playSelect();
    voicePlayer.stop();
    setActivePiece(piece);
    setSlideIndex(0);
    setMiniMovedTo(null);
    setStickerUnlockedNow(false);
  };

  const handleBackToLibrary = () => {
    soundEngine.playSelect();
    voicePlayer.stop();
    setActivePiece(null);
    setSlideIndex(0);
    setMiniMovedTo(null);
    setStickerUnlockedNow(false);
  };

  const handleReplaySlideVoice = () => {
    if (!activeSlide) return;
    soundEngine.playSelect();
    voicePlayer.play(activeSlide.audioKey, true);
  };

  const triggerStickerReward = (targetCoord?: GridCoord) => {
    if (!activeStory) return;
    if (targetCoord) {
      setMiniMovedTo(targetCoord);
    } else if (!miniMovedTo && activeStory.miniAction.validTargets[0]) {
      setMiniMovedTo(activeStory.miniAction.validTargets[0]);
    }
    if (!stickerUnlockedNow) {
      setStickerUnlockedNow(true);
      soundEngine.playVictory();
      voicePlayer.play('story_sticker_earned', true);
      onCompleteStory(activeStory.piece);
    } else {
      soundEngine.playMove();
    }
  };

  const handleMiniCellClick = (coord: GridCoord) => {
    if (!activeStory) return;
    const { validTargets, dangerCells } = activeStory.miniAction;
    if (dangerCells?.some((d) => sameCoord(d, coord))) {
      soundEngine.playError();
      return;
    }
    if (validTargets.some((t) => sameCoord(t, coord))) {
      triggerStickerReward(coord);
    } else {
      soundEngine.playError();
    }
  };

  // ==================== STORIES LIBRARY VIEW ====================
  if (!activeStory || !activeSlide) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="حكايات أبطال الشطرنج"
        data-testid="piece-stories-library"
        className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          className="w-full max-w-2xl rounded-3xl bg-[#FFFDF7] border-4 border-amber-300 shadow-2xl overflow-hidden my-auto max-h-[92dvh] flex flex-col"
        >
          {/* Header */}
          <div className="bg-gradient-to-l from-amber-100 via-yellow-50 to-emerald-50 border-b-2 border-amber-200 px-4 sm:px-6 py-4 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shadow-xs shrink-0">
                <BookOpen className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-xl font-black text-slate-900 leading-tight">
                  حكايات أبطال الشطرنج
                </h2>
                <p className="text-[11px] sm:text-xs font-bold text-slate-600 mt-0.5">
                  اختر بطلاً لتسمع قصته وتجمع الملصقات الذهبية!
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span
                dir="ltr"
                data-testid="stories-sticker-counter"
                className="px-2.5 py-1 rounded-xl bg-amber-200/80 border border-amber-400 text-amber-950 font-black text-xs tabular-nums flex items-center gap-1"
              >
                <Award className="w-4 h-4 text-amber-700" />
                <span>{completedStories.length} / 6</span>
              </span>
              <button
                type="button"
                data-testid="close-stories-modal-btn"
                onClick={() => {
                  soundEngine.playSelect();
                  voicePlayer.stop();
                  onClose();
                }}
                aria-label="إغلاق حكايات القطع"
                className="w-10 h-10 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* 6 Piece Story Cards */}
          <div className="p-4 sm:p-5 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 gap-3">
            {PIECE_STORIES_DATA.map((story) => {
              const earned = completedStories.includes(story.piece);
              return (
                <button
                  key={story.piece}
                  type="button"
                  data-testid={`story-card-${story.slug}`}
                  onClick={() => openPieceStory(story.piece)}
                  className={`group text-right rounded-2xl border-2 p-2.5 flex flex-col gap-2 transition-all active:scale-[0.98] ${
                    earned
                      ? 'bg-amber-50/70 border-amber-400 shadow-sm hover:shadow-md'
                      : 'bg-white border-slate-200 hover:border-emerald-400 hover:shadow-sm'
                  }`}
                >
                  <div className="relative w-full">
                    <StorySceneArt
                      piece={story.piece}
                      slideNumber={1}
                      imageSrc={story.slides[0].imageSrc}
                      alt={story.titleAr}
                      valueLabel={story.valueNumberLabel}
                      compact
                      className="w-full h-24 sm:h-28 rounded-xl"
                    />
                    {earned ? (
                      <span
                        data-testid={`story-sticker-badge-${story.slug}`}
                        className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-lg bg-amber-400 text-slate-950 font-black text-[10px] shadow-xs flex items-center gap-0.5"
                      >
                        <Check className="w-3 h-3 stroke-[3]" />
                        <span>ملصق</span>
                      </span>
                    ) : (
                      <span
                        dir="ltr"
                        className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-lg bg-slate-900/75 text-white font-black text-[10px]"
                      >
                        {story.valueNumberLabel}
                      </span>
                    )}
                  </div>

                  <div className="px-0.5">
                    <div className="font-black text-sm text-slate-900 group-hover:text-emerald-800 transition-colors">
                      {story.titleAr}
                    </div>
                    <div className="text-[11px] font-bold text-slate-500 mt-0.5">
                      {story.nicknameAr}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </motion.div>
      </div>
    );
  }

  // ==================== 3-SLIDE INTERACTIVE STORYBOOK VIEW ====================
  const mini = activeStory.miniAction;
  const piecePosition = miniMovedTo ?? mini.start;
  const piecePromoted = Boolean(mini.promoteOnTarget && miniMovedTo);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={activeStory.titleAr}
      data-testid="piece-story-viewer"
      data-story-piece={activeStory.slug}
      data-story-slide={activeSlide.slideNumber}
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto"
    >
      <motion.div
        key={`${activeStory.slug}-${slideIndex}`}
        initial={{ opacity: 0, y: 10, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.2 }}
        className="w-full max-w-lg rounded-3xl bg-[#FFFDF7] border-4 border-amber-300 shadow-2xl overflow-hidden my-auto max-h-[95dvh] flex flex-col"
      >
        {/* Top Story Bar */}
        <div
          className={`bg-gradient-to-l ${activeStory.bgGradient} border-b-2 border-amber-200/80 px-3.5 py-2.5 flex items-center justify-between gap-2 shrink-0`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-8 h-8 rounded-xl text-white font-black text-xs flex items-center justify-center shrink-0 shadow-xs"
              style={{ backgroundColor: activeStory.accentColor }}
            >
              {activeSlide.slideNumber}/3
            </span>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black text-slate-900 truncate">
                {activeStory.titleAr}
              </h2>
              <div className="flex items-center gap-1 mt-0.5">
                {[0, 1, 2].map((idx) => (
                  <span
                    key={idx}
                    className={`h-1.5 rounded-full transition-all ${
                      idx === slideIndex
                        ? 'w-6 bg-amber-500'
                        : idx < slideIndex
                        ? 'w-3 bg-emerald-500'
                        : 'w-3 bg-slate-300'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isLessonOfferMode ? (
              <button
                type="button"
                data-testid="story-skip-btn"
                onClick={() => {
                  soundEngine.playSelect();
                  voicePlayer.stop();
                  onProceedToLesson?.();
                }}
                className="min-h-[38px] px-3 rounded-xl bg-white hover:bg-slate-100 border-2 border-slate-300 text-slate-800 font-extrabold text-xs flex items-center gap-1 transition-colors"
              >
                <SkipForward className="w-3.5 h-3.5" />
                <span>تخطّي</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  data-testid="story-back-to-grid-btn"
                  onClick={handleBackToLibrary}
                  className="min-h-[38px] px-2.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-extrabold text-xs flex items-center gap-1 transition-colors"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>الحكايات</span>
                </button>
                <button
                  type="button"
                  data-testid="close-stories-modal-btn"
                  onClick={() => {
                    soundEngine.playSelect();
                    voicePlayer.stop();
                    onClose();
                  }}
                  aria-label="إغلاق"
                  className="w-9 h-9 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 flex items-center justify-center transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Main Scroll-Safe Storybook Body */}
        <div className="p-3.5 sm:p-5 space-y-3 overflow-y-auto">
          {/* Slide Artwork Slot (Nano Banana 3 Ready via IllustratedAsset) */}
          <StorySceneArt
            piece={activeStory.piece}
            slideNumber={activeSlide.slideNumber}
            imageSrc={activeSlide.imageSrc}
            alt={activeSlide.headingAr}
            valueLabel={activeStory.valueNumberLabel}
            className={
              slideIndex === 2
                ? 'w-full h-24 sm:h-28 rounded-2xl'
                : 'w-full h-40 sm:h-48 rounded-2xl'
            }
          />

          {/* Slide Heading + Prominent Replay Voice Button ("🔊 اسمع القصة") */}
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base sm:text-lg font-black text-slate-900 leading-tight">
              {activeSlide.headingAr}
            </h3>
            <button
              type="button"
              data-testid="story-replay-voice-btn"
              onClick={handleReplaySlideVoice}
              className="min-h-[40px] px-3 rounded-xl bg-sky-500 hover:bg-sky-600 active:scale-95 text-white font-extrabold text-xs sm:text-sm border-b-2 border-sky-700 flex items-center gap-1.5 shrink-0 transition-all"
            >
              <Volume2 className="w-4 h-4" />
              <span>اسمع القصة</span>
            </button>
          </div>

          {/* Vocalized Arabic Story Paragraph */}
          <div className="rounded-2xl bg-white border-2 border-amber-200/80 p-3 shadow-xs space-y-1.5">
            <p className="text-sm sm:text-base font-bold text-slate-800 leading-relaxed">
              {activeSlide.bodyAr}
            </p>
            <p className="text-xs font-extrabold text-emerald-800 bg-emerald-50 rounded-xl px-2.5 py-1.5 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>{activeSlide.ruleTipAr}</span>
            </p>
          </div>

          {/* SLIDE 3 INTERACTIVE MINI-BOARD + VALUE BADGE + STICKER REWARD */}
          {slideIndex === 2 && (
            <div className="rounded-2xl bg-emerald-50/70 border-2 border-emerald-200 p-3 space-y-2.5">
              <div className="flex flex-col sm:flex-row items-center gap-3">
                {/* Tiny Interactive Logic Mini-Board (3x3 or 5x5) */}
                <div
                  dir="ltr"
                  data-testid="story-mini-board"
                  className="grid rounded-xl overflow-hidden border-2 border-[#4B7399]/30 shadow-sm shrink-0"
                  style={{
                    gridTemplateColumns: `repeat(${mini.gridSize}, minmax(0, 1fr))`,
                    gridTemplateRows: `repeat(${mini.gridSize}, minmax(0, 1fr))`,
                    width: mini.gridSize === 5 ? 160 : 144,
                    height: mini.gridSize === 5 ? 160 : 144,
                  }}
                >
                  {Array.from({ length: mini.gridSize * mini.gridSize }).map((_, cellIdx) => {
                    const r = Math.floor(cellIdx / mini.gridSize);
                    const c = cellIdx % mini.gridSize;
                    const coord = { r, c };
                    const isLight = (r + c) % 2 === 0;
                    const isPieceHere = sameCoord(piecePosition, coord);
                    const isTarget =
                      !miniMovedTo && mini.validTargets.some((t) => sameCoord(t, coord));
                    const isObstacle = mini.obstacleCells?.some((o) => sameCoord(o, coord));
                    const isDanger = mini.dangerCells?.some((d) => sameCoord(d, coord));

                    return (
                      <button
                        key={`${r}-${c}`}
                        type="button"
                        data-testid={isTarget ? 'story-mini-target' : `story-mini-cell-${r}-${c}`}
                        onClick={() => handleMiniCellClick(coord)}
                        aria-label={`مربع ${r + 1}-${c + 1}`}
                        className={`relative w-full h-full flex items-center justify-center transition-all ${
                          isLight ? 'bg-[#EEEED2]' : 'bg-[#769656]'
                        } ${
                          isTarget
                            ? 'ring-2 ring-inset ring-amber-400 hover:brightness-105 cursor-pointer'
                            : 'cursor-default'
                        }`}
                      >
                        {isDanger && !isPieceHere && (
                          <span className="absolute inset-0 bg-rose-500/45 flex items-center justify-center">
                            <AlertTriangle className="w-4 h-4 text-white drop-shadow-xs" />
                          </span>
                        )}

                        {isTarget && !isPieceHere && (
                          <span className="w-4 h-4 rounded-full bg-amber-400/95 ring-4 ring-amber-300/60 animate-pulse" />
                        )}

                        {mini.promoteOnTarget && r === 0 && c === 1 && !isPieceHere && (
                          <Crown className="absolute top-0.5 right-0.5 w-3.5 h-3.5 text-amber-500 fill-amber-300" />
                        )}

                        {isObstacle && !isPieceHere && (
                          <div className="w-6 h-6 opacity-85">
                            <ChessPieceSvg type="p" color="b" />
                          </div>
                        )}

                        {isPieceHere && (
                          <motion.div
                            key={`${piecePosition.r}-${piecePosition.c}-${piecePromoted ? 'q' : activeStory.piece}`}
                            initial={{ scale: 0.78 }}
                            animate={{ scale: 1 }}
                            transition={{ duration: 0.18 }}
                            data-testid="story-mini-piece"
                            className={`${
                              mini.gridSize === 5 ? 'w-7 h-7' : 'w-10 h-10'
                            } drop-shadow-sm flex items-center justify-center`}
                          >
                            <ChessPieceSvg
                              type={piecePromoted ? 'q' : activeStory.piece}
                              color="w"
                            />
                          </motion.div>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Action Prompt + Interactive Point Value Badge */}
                <div className="flex-1 min-w-0 text-center sm:text-right space-y-2">
                  <p className="text-xs sm:text-sm font-extrabold text-slate-800 leading-snug">
                    {slide3Solved ? mini.successAr : mini.promptAr}
                  </p>

                  <button
                    type="button"
                    data-testid="story-value-badge-btn"
                    onClick={() => triggerStickerReward()}
                    className={`w-full min-h-[44px] px-3 py-2 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 border-b-4 transition-all active:translate-y-0.5 ${
                      slide3Solved || alreadyEarnedSticker
                        ? 'bg-amber-400 border-amber-600 text-slate-950'
                        : 'bg-white hover:bg-amber-50 border-amber-400 text-amber-950 border-2'
                    }`}
                  >
                    <Star className="w-4 h-4 fill-amber-500 text-amber-700 shrink-0" />
                    <span>{activeStory.valueBadgeAr}</span>
                  </button>
                </div>
              </div>

              {/* Collectible Sticker Celebration */}
              {(slide3Solved || alreadyEarnedSticker) && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  data-testid="story-sticker-earned-banner"
                  className="rounded-xl bg-gradient-to-l from-amber-300 via-yellow-200 to-amber-100 border-2 border-amber-500 px-3 py-2 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                      <Award className="w-5 h-5" />
                    </div>
                    <div className="text-right">
                      <div className="text-xs sm:text-sm font-black text-amber-950">
                        {stickerUnlockedNow ? 'أحسنت يا أنس! ربحت ملصقاً جديداً!' : 'تم فتح الملصق!'}
                      </div>
                      <div className="text-[11px] font-bold text-amber-900">
                        {activeStory.stickerTitleAr}
                      </div>
                    </div>
                  </div>
                  <Check className="w-5 h-5 text-emerald-700 stroke-[3] shrink-0" />
                </motion.div>
              )}
            </div>
          )}
        </div>

        {/* Bottom Navigation Footer */}
        <div className="px-3.5 sm:px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2.5 shrink-0">
          {slideIndex > 0 ? (
            <button
              type="button"
              data-testid="story-prev-btn"
              onClick={() => {
                soundEngine.playSelect();
                setSlideIndex((prev) => (prev > 0 ? ((prev - 1) as 0 | 1 | 2) : 0));
              }}
              className="min-h-[48px] px-4 rounded-2xl bg-white hover:bg-slate-100 border-2 border-slate-300 text-slate-800 font-extrabold text-sm flex items-center gap-1.5 transition-colors"
            >
              <ArrowRight className="w-4 h-4" />
              <span>السابق</span>
            </button>
          ) : (
            <div />
          )}

          {slideIndex < 2 ? (
            <button
              type="button"
              data-testid="story-next-btn"
              onClick={() => {
                soundEngine.playSelect();
                setSlideIndex((prev) => (prev < 2 ? ((prev + 1) as 0 | 1 | 2) : 2));
              }}
              className="flex-1 sm:flex-none min-w-[150px] min-h-[48px] px-5 rounded-2xl bg-[#81B64C] hover:bg-[#91C75C] active:translate-y-0.5 text-white font-black text-sm sm:text-base border-b-4 border-[#5D8735] flex items-center justify-center gap-1.5 transition-all"
            >
              <span>التالي</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          ) : isLessonOfferMode ? (
            <button
              type="button"
              data-testid="story-start-lesson-btn"
              onClick={() => {
                if (!alreadyEarnedSticker && !stickerUnlockedNow) {
                  onCompleteStory(activeStory.piece);
                }
                soundEngine.playSelect();
                voicePlayer.stop();
                onProceedToLesson?.();
              }}
              className="flex-1 min-h-[48px] px-5 rounded-2xl bg-[#81B64C] hover:bg-[#91C75C] active:translate-y-0.5 text-white font-black text-sm sm:text-base border-b-4 border-[#5D8735] flex items-center justify-center gap-2 transition-all"
            >
              <Play className="w-4 h-4 fill-white" />
              <span>ابدأ التدريب الآن!</span>
            </button>
          ) : (
            <button
              type="button"
              data-testid="story-back-library-btn"
              onClick={handleBackToLibrary}
              className="flex-1 min-h-[48px] px-5 rounded-2xl bg-[#81B64C] hover:bg-[#91C75C] active:translate-y-0.5 text-white font-black text-sm sm:text-base border-b-4 border-[#5D8735] flex items-center justify-center gap-2 transition-all"
            >
              <BookOpen className="w-4 h-4" />
              <span>رجوع لكل الحكايات</span>
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
};
