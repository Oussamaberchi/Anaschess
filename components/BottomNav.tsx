'use client';

import React from 'react';
import { BookOpen, Map, ShieldCheck, Swords, Zap } from 'lucide-react';
import type { AppTab } from '@/lib/chess-types';

interface BottomNavProps {
  activeTab: AppTab;
  onChangeTab: (tab: AppTab) => void;
}

const TABS: Array<{
  id: AppTab;
  labelAr: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'learn', labelAr: 'تعلّم', icon: BookOpen },
  { id: 'map', labelAr: 'المسار', icon: Map },
  { id: 'match', labelAr: 'مباراة', icon: Swords },
  { id: 'drill', labelAr: 'تحدي سريع', icon: Zap },
  { id: 'parent', labelAr: 'لوحة الأب', icon: ShieldCheck },
];

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onChangeTab }) => {
  return (
    <nav
      aria-label="التنقل الرئيسي"
      className="fixed bottom-0 left-0 right-0 z-40 h-16 bg-white border-t-2 border-emerald-200 shadow-[0_-4px_16px_rgba(20,83,45,0.08)]"
    >
      <div className="max-w-3xl mx-auto h-full grid grid-cols-5 gap-1 px-1.5 sm:px-2">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              data-testid={`nav-tab-${tab.id}`}
              onClick={() => onChangeTab(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`min-h-[44px] flex flex-col items-center justify-center rounded-xl my-1 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                isActive
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-emerald-50 hover:text-emerald-800'
              }`}
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span className="text-[10px] sm:text-xs font-bold mt-0.5 leading-none">{tab.labelAr}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
