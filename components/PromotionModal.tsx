'use client';

import React from 'react';
import type { Color } from 'chess.js';
import { ChessPieceSvg } from './ChessPieces';

interface PromotionModalProps {
  color: Color;
  onSelect: (piece: 'q' | 'r' | 'b' | 'n') => void;
  onCancel: () => void;
}

const PROMOTION_OPTIONS: Array<{ type: 'q' | 'r' | 'b' | 'n'; labelAr: string }> = [
  { type: 'q', labelAr: 'الوزيرة' },
  { type: 'r', labelAr: 'القلعة' },
  { type: 'b', labelAr: 'الفيل' },
  { type: 'n', labelAr: 'الحصان' },
];

export const PromotionModal: React.FC<PromotionModalProps> = ({ color, onSelect, onCancel }) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="اختر قطعة الترقية"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
    >
      <div className="w-full max-w-sm rounded-3xl bg-white border-4 border-violet-400 p-5 text-center shadow-2xl">
        <h3 className="text-xl font-extrabold text-slate-900 mb-1">وصل الجندي للنهاية!</h3>
        <p className="text-sm font-bold text-slate-600 mb-4">اختر القطعة التي تريد ترقيته إليها:</p>

        <div className="grid grid-cols-2 gap-3 mb-4">
          {PROMOTION_OPTIONS.map((opt) => (
            <button
              key={opt.type}
              type="button"
              onClick={() => onSelect(opt.type)}
              className={`min-h-[84px] rounded-2xl border-2 p-2.5 flex flex-col items-center justify-center gap-1 transition-transform active:scale-95 ${
                opt.type === 'q'
                  ? 'border-amber-400 bg-amber-50 hover:bg-amber-100'
                  : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
              }`}
            >
              <div className="w-11 h-11">
                <ChessPieceSvg type={opt.type} color={color} />
              </div>
              <span className="text-sm font-extrabold text-slate-900">{opt.labelAr}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="w-full min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm"
        >
          إلغاء
        </button>
      </div>
    </div>
  );
};
