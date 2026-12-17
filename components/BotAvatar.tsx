'use client';

import React from 'react';
import { IllustratedAsset } from '@/src/components/IllustratedAsset';
import { getBotProfile, type ActiveBotId } from '@/src/engine/botAI';

interface BotAvatarProps {
  botId: ActiveBotId;
  className?: string;
  testId?: string;
}

const BotFallbackSvg: React.FC<{ botId: ActiveBotId }> = ({ botId }) => {
  switch (botId) {
    case 'cat':
      return (
        <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="catBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#DCFCE7" />
              <stop offset="100%" stopColor="#86EFAC" />
            </linearGradient>
          </defs>
          <rect width="80" height="80" rx="18" fill="url(#catBg)" />
          {/* Ears */}
          <path d="M18 35 L23 14 L38 26 Z" fill="#FB923C" stroke="#1E293B" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M22 31 L25 19 L33 27 Z" fill="#FED7AA" />
          <path d="M62 35 L57 14 L42 26 Z" fill="#FB923C" stroke="#1E293B" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M58 31 L55 19 L47 27 Z" fill="#FED7AA" />
          {/* Head */}
          <ellipse cx="40" cy="46" rx="23" ry="20" fill="#FB923C" stroke="#1E293B" strokeWidth="2.4" />
          {/* Forehead stripes */}
          <path d="M35 28 v6 M40 27 v7 M45 28 v6" stroke="#C2410C" strokeWidth="2.4" strokeLinecap="round" />
          {/* Muzzle */}
          <ellipse cx="40" cy="52" rx="11" ry="8" fill="#FFF7ED" />
          {/* Playful eyes */}
          <circle cx="31" cy="43" r="4" fill="#1E293B" />
          <circle cx="49" cy="43" r="4" fill="#1E293B" />
          <circle cx="32.2" cy="41.6" r="1.4" fill="#FFFFFF" />
          <circle cx="50.2" cy="41.6" r="1.4" fill="#FFFFFF" />
          {/* Pink nose & smile */}
          <path d="M37 49 h6 l-3 3.5 z" fill="#F43F5E" />
          <path d="M35 55 q5 4 10 0" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" fill="none" />
          {/* Whiskers */}
          <path d="M12 49 h13 M13 54 h12 M55 49 h13 M55 54 h12" stroke="#1E293B" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );

    case 'robot':
      return (
        <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="robotBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#E0F2FE" />
              <stop offset="100%" stopColor="#7DD3FC" />
            </linearGradient>
          </defs>
          <rect width="80" height="80" rx="18" fill="url(#robotBg)" />
          {/* Antenna */}
          <line x1="40" y1="12" x2="40" y2="23" stroke="#1E293B" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="40" cy="11" r="4.5" fill="#FACC15" stroke="#1E293B" strokeWidth="2.2" />
          {/* Ear Bolts */}
          <rect x="11" y="37" width="8" height="14" rx="3.5" fill="#38BDF8" stroke="#1E293B" strokeWidth="2.2" />
          <rect x="61" y="37" width="8" height="14" rx="3.5" fill="#38BDF8" stroke="#1E293B" strokeWidth="2.2" />
          {/* Head Chassis */}
          <rect x="18" y="23" width="44" height="40" rx="12" fill="#F8FAFC" stroke="#1E293B" strokeWidth="2.4" />
          {/* Visor Screen */}
          <rect x="24" y="31" width="32" height="18" rx="7" fill="#0F172A" />
          {/* Glowing Cyan Eyes */}
          <circle cx="33" cy="40" r="4.2" fill="#38BDF8" />
          <circle cx="47" cy="40" r="4.2" fill="#38BDF8" />
          <circle cx="34.2" cy="38.8" r="1.4" fill="#FFFFFF" />
          <circle cx="48.2" cy="38.8" r="1.4" fill="#FFFFFF" />
          {/* Friendly digital smile */}
          <path d="M31 55 q9 5 18 0" stroke="#0284C7" strokeWidth="2.6" strokeLinecap="round" fill="none" />
        </svg>
      );

    case 'knight':
      return (
        <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="knightBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FEF3C7" />
              <stop offset="100%" stopColor="#FCD34D" />
            </linearGradient>
          </defs>
          <rect width="80" height="80" rx="18" fill="url(#knightBg)" />
          {/* Red Plume Crest */}
          <path d="M36 12 C24 12 20 22 28 28 C34 22 44 21 50 26 C52 17 45 12 36 12 Z" fill="#EF4444" stroke="#1E293B" strokeWidth="2.2" strokeLinejoin="round" />
          {/* Helmet Dome */}
          <path d="M22 40 C22 24 58 24 58 40 L56 60 C56 64 49 68 40 68 C31 68 24 64 24 60 Z" fill="#CBD5E1" stroke="#1E293B" strokeWidth="2.4" strokeLinejoin="round" />
          {/* Visor Opening */}
          <rect x="26" y="37" width="28" height="12" rx="5" fill="#1E293B" />
          {/* Brave Eyes */}
          <circle cx="34" cy="43" r="3" fill="#FDE047" />
          <circle cx="46" cy="43" r="3" fill="#FDE047" />
          {/* Gold Shield Trim */}
          <path d="M40 24 v13 M28 56 h24" stroke="#F59E0B" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M35 61 h10" stroke="#475569" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );

    case 'champion':
    default:
      return (
        <svg viewBox="0 0 80 80" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="sageBg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#EDE9FE" />
              <stop offset="100%" stopColor="#C4B5FD" />
            </linearGradient>
          </defs>
          <rect width="80" height="80" rx="18" fill="url(#sageBg)" />
          {/* Royal Wizard / Champion Crown */}
          <path d="M22 30 L26 14 L35 23 L40 12 L45 23 L54 14 L58 30 Z" fill="#FACC15" stroke="#1E293B" strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="40" cy="24" r="2.6" fill="#7C3AED" />
          {/* Face */}
          <rect x="23" y="29" width="34" height="32" rx="15" fill="#F4C7A6" stroke="#1E293B" strokeWidth="2.2" />
          {/* Wise Glasses & Eyes */}
          <circle cx="33" cy="42" r="5" fill="rgba(255,255,255,0.55)" stroke="#1E293B" strokeWidth="2" />
          <circle cx="47" cy="42" r="5" fill="rgba(255,255,255,0.55)" stroke="#1E293B" strokeWidth="2" />
          <line x1="38" y1="42" x2="42" y2="42" stroke="#1E293B" strokeWidth="2" />
          <circle cx="33" cy="42" r="1.8" fill="#1E293B" />
          <circle cx="47" cy="42" r="1.8" fill="#1E293B" />
          {/* Wise White Beard */}
          <path d="M22 48 C22 65 32 71 40 71 C48 71 58 65 58 48 C53 53 46 54 40 54 C34 54 27 53 22 48 Z" fill="#F8FAFC" stroke="#1E293B" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M35 58 q5 3.5 10 0" stroke="#7C3AED" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        </svg>
      );
  }
};

export const BotAvatar: React.FC<BotAvatarProps> = ({
  botId,
  className = 'w-12 h-12 rounded-2xl',
  testId,
}) => {
  const bot = getBotProfile(botId);

  return (
    <IllustratedAsset
      src={bot.avatarSrc}
      alt={bot.nameAr}
      fallbackSvg={<BotFallbackSvg botId={botId} />}
      className={`shrink-0 shadow-xs ${className}`}
      imgClassName="w-full h-full object-cover"
      testId={testId ?? `bot-avatar-${botId}`}
    />
  );
};
