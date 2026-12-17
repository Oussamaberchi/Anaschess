'use client';

import React, { useState } from 'react';
import {
  Grid3x3,
  Lock,
  Music,
  ShieldCheck,
  Trash2,
  Unlock,
  Volume2,
} from 'lucide-react';
import type { PlayerProgress, PlayerSettings, TelemetryData } from '@/lib/chess-types';
import type { ChessSkillId, LearningStatsState } from '@/src/utils/learningStats';
import { AudioHealthCheck } from './AudioHealthCheck';
import { WeaknessRadarCard } from './WeaknessRadarCard';

interface ParentDashboardProps {
  progress: PlayerProgress;
  settings: PlayerSettings;
  telemetry: TelemetryData;
  learningStats: LearningStatsState;
  onStartFocusedSession: (skillId: ChessSkillId) => void;
  onUpdateSettings: (partial: Partial<PlayerSettings>) => void;
  onResetAllData: () => void;
}

const MATH_CHALLENGES = [
  { a: 8, b: 7, answer: 15 },
  { a: 9, b: 6, answer: 15 },
  { a: 12, b: 5, answer: 17 },
  { a: 7, b: 6, answer: 13 },
];

export const ParentDashboard: React.FC<ParentDashboardProps> = ({
  settings,
  learningStats,
  onStartFocusedSession,
  onUpdateSettings,
  onResetAllData,
}) => {
  const [unlocked, setUnlocked] = useState(false);
  const [challengeIdx, setChallengeIdx] = useState(0);
  const [gateInput, setGateInput] = useState('');
  const [gateError, setGateError] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const challenge = MATH_CHALLENGES[challengeIdx % MATH_CHALLENGES.length];

  const handleGateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(gateInput.trim());
    if (numeric === challenge.answer) {
      setUnlocked(true);
      setGateError(false);
    } else {
      setGateError(true);
      setGateInput('');
    }
  };

  // ==================== PARENT GATE ====================
  if (!unlocked) {
    return (
      <div className="min-h-[calc(100dvh-3.5rem)] pb-28 pt-10 px-4 bg-[#ECFDF5] flex items-start justify-center">
        <div className="w-full max-w-md rounded-3xl bg-white border-2 border-emerald-200 p-6 shadow-sm text-center space-y-5">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <Lock className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">بوابة الأب</h1>
            <p className="text-sm font-medium text-slate-600 mt-1">
              للدخول إلى إعدادات التطبيق، يرجى حل المسألة البسيطة:
            </p>
          </div>

          <form onSubmit={handleGateSubmit} className="space-y-4">
            <div
              dir="ltr"
              className="text-3xl font-extrabold font-mono text-slate-900 tabular-nums py-2.5 bg-slate-100 rounded-2xl"
            >
              {challenge.a} + {challenge.b} = ?
            </div>

            <div>
              <label htmlFor="parent-gate-input" className="sr-only">
                أدخل الإجابة
              </label>
              <input
                id="parent-gate-input"
                type="number"
                inputMode="numeric"
                dir="ltr"
                value={gateInput}
                onChange={(e) => {
                  setGateInput(e.target.value);
                  setGateError(false);
                }}
                placeholder="الإجابة"
                className="w-full min-h-[48px] text-center text-xl font-extrabold rounded-xl border-2 border-slate-300 focus:border-emerald-600 focus:outline-none tabular-nums select-text"
              />
              {gateError && (
                <p className="text-xs font-bold text-rose-600 mt-1.5">
                  إجابة غير صحيحة، حاول مرة أخرى!
                </p>
              )}
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 min-h-[48px] rounded-xl bg-[#4E8A3B] hover:bg-[#3f7230] text-white font-extrabold text-base flex items-center justify-center gap-2 transition-colors"
              >
                <Unlock className="w-4 h-4" />
                <span>دخول</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setChallengeIdx((i) => i + 1);
                  setGateInput('');
                  setGateError(false);
                }}
                className="min-h-[48px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm transition-colors"
              >
                سؤال آخر
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // ==================== CLEAN PARENT SETTINGS (5 ITEMS ONLY) ====================
  const toggleItems: Array<{
    key: 'unlockAllLevels' | 'voiceCoachEnabled' | 'soundEnabled' | 'showCoordinates';
    title: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      key: 'unlockAllLevels',
      title: 'فتح كل المراحل',
      desc: 'السماح بتجربة جميع الرتب والدروس مباشرة دون انتظار فتحها بالتدرج',
      icon: Unlock,
    },
    {
      key: 'voiceCoachEnabled',
      title: 'صوت التعليمات',
      desc: 'تشغيل التعليمات الصوتية والتشجيع العربي أثناء التدريبات',
      icon: Volume2,
    },
    {
      key: 'soundEnabled',
      title: 'المؤثرات الصوتية',
      desc: 'تشغيل أصوات تحريك القطع والأكل والكش والانتصار',
      icon: Music,
    },
    {
      key: 'showCoordinates',
      title: 'إحداثيات الرقعة',
      desc: 'إظهار الحروف والأرقام (a–h / 1–8) على أطراف رقعة الشطرنج',
      icon: Grid3x3,
    },
  ];

  return (
    <div className="min-h-[calc(100dvh-3.5rem)] pb-28 pt-6 px-4 bg-[#ECFDF5]">
      <div className="max-w-xl mx-auto space-y-4">
        {/* Header */}
        <div className="flex items-center gap-3 bg-white rounded-2xl border-2 border-emerald-200 p-4 shadow-xs">
          <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-[#4E8A3B] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900">بوابة الأب</h1>
            <p className="text-xs sm:text-sm font-medium text-slate-600">
              التحكم السريع في إعدادات الصوت والرقعة والمراحل
            </p>
          </div>
        </div>

        {/* Weakness Radar ("رادار المهارات") & 1-Tap Focused 6-Drill Practice */}
        <WeaknessRadarCard
          learningStats={learningStats}
          onStartFocusedSession={onStartFocusedSession}
        />

        {/* 4 Core Toggles */}
        <section
          data-testid="parent-settings-card"
          className="rounded-2xl bg-white border-2 border-emerald-200 p-4 sm:p-5 divide-y divide-slate-100 shadow-xs"
        >
          {toggleItems.map((item) => {
            const Icon = item.icon;
            const checked = settings[item.key];
            return (
              <div
                key={item.key}
                className="flex items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-1"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 text-[#4E8A3B] flex items-center justify-center shrink-0 mt-0.5">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm sm:text-base font-extrabold text-slate-900">
                      {item.title}
                    </div>
                    <div className="text-xs font-medium text-slate-500 mt-0.5 leading-relaxed">
                      {item.desc}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  data-testid={`toggle-${item.key}`}
                  aria-checked={checked}
                  aria-label={item.title}
                  onClick={() => onUpdateSettings({ [item.key]: !checked })}
                  className={`min-h-[40px] min-w-[68px] px-3.5 rounded-xl font-extrabold text-xs transition-colors shrink-0 ${
                    checked
                      ? 'bg-[#4E8A3B] text-white'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {checked ? 'مفعّل' : 'مغلق'}
                </button>
              </div>
            );
          })}
        </section>

        {/* 5th Control: Reset Progress with Confirmation */}
        <div className="rounded-2xl bg-white border-2 border-rose-200 p-4 flex items-center justify-between gap-3 shadow-xs">
          <div>
            <div className="text-sm sm:text-base font-extrabold text-slate-900">
              إعادة ضبط التقدم
            </div>
            <div className="text-xs font-medium text-slate-500 mt-0.5">
              مسح النجوم والمراحل المكتملة والبدء من جديد
            </div>
          </div>

          <button
            type="button"
            data-testid="reset-progress-btn"
            onClick={() => setShowResetConfirm(true)}
            className="min-h-[44px] px-4 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-extrabold text-sm flex items-center justify-center gap-1.5 shrink-0 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            <span>إعادة ضبط</span>
          </button>
        </div>

        {/* Production Audio Files Health Check (90 static .mp3 clips) */}
        <AudioHealthCheck />
      </div>

      {/* Reset Confirmation Modal */}
      {showResetConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="تأكيد إعادة ضبط التقدم"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white border-2 border-rose-300 p-6 text-center shadow-2xl space-y-4">
            <h3 className="text-lg font-extrabold text-slate-900">تأكيد إعادة ضبط التقدم</h3>
            <p className="text-sm font-medium text-slate-600">
              هل أنت متأكد من مسح جميع النجوم والمراحل المكتملة والبدء من جديد؟
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                data-testid="confirm-reset-btn"
                onClick={() => {
                  onResetAllData();
                  setShowResetConfirm(false);
                }}
                className="min-h-[46px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-sm transition-colors"
              >
                نعم، امسح الكل
              </button>
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="min-h-[46px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-sm transition-colors"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
