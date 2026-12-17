'use client';

import React from 'react';
import type { PieceSymbol } from 'chess.js';
import { IllustratedAsset } from '@/src/components/IllustratedAsset';
import { ChessPieceSvg } from './ChessPieces';

interface StorySceneArtProps {
  piece: PieceSymbol;
  slideNumber: 1 | 2 | 3;
  imageSrc: string;
  alt: string;
  valueLabel: string;
  className?: string;
}

const SCENE_PALETTE: Record<
  PieceSymbol,
  { skyTop: string; skyBottom: string; hill: string; accent: string; glow: string }
> = {
  r: {
    skyTop: '#DBEAFE',
    skyBottom: '#EFF6FF',
    hill: '#93C5FD',
    accent: '#2563EB',
    glow: '#60A5FA',
  },
  b: {
    skyTop: '#EDE9FE',
    skyBottom: '#F5F3FF',
    hill: '#C4B5FD',
    accent: '#7C3AED',
    glow: '#A78BFA',
  },
  q: {
    skyTop: '#FCE7F3',
    skyBottom: '#FFF1F2',
    hill: '#F9A8D4',
    accent: '#DB2777',
    glow: '#F472B6',
  },
  k: {
    skyTop: '#FEF3C7',
    skyBottom: '#FFFBEB',
    hill: '#FCD34D',
    accent: '#D97706',
    glow: '#FBBF24',
  },
  p: {
    skyTop: '#D1FAE5',
    skyBottom: '#ECFDF5',
    hill: '#6EE7B7',
    accent: '#16A34A',
    glow: '#34D399',
  },
  n: {
    skyTop: '#FFEDD5',
    skyBottom: '#FFF7ED',
    hill: '#FDBA74',
    accent: '#EA580C',
    glow: '#FB923C',
  },
};

const StoryFallbackSvg: React.FC<{
  piece: PieceSymbol;
  slideNumber: 1 | 2 | 3;
  valueLabel: string;
  compact?: boolean;
}> = ({ piece, slideNumber, valueLabel, compact = false }) => {
  const pal = SCENE_PALETTE[piece];
  const gradId = `story-grad-${piece}-${slideNumber}-${compact ? 'sm' : 'lg'}`;

  return (
    <div
      className="relative w-full h-full flex items-center justify-center overflow-hidden select-none"
      style={{
        background: `linear-gradient(180deg, ${pal.skyTop} 0%, ${pal.skyBottom} 100%)`,
      }}
    >
      <svg
        viewBox="0 0 360 180"
        className="w-full h-full"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={pal.skyTop} />
            <stop offset="100%" stopColor={pal.skyBottom} />
          </linearGradient>
        </defs>

        {/* Storybook Sky Backdrop */}
        <rect width="360" height="180" fill={`url(#${gradId})`} />

        {/* Subtle decorative clouds & sparkles */}
        <circle cx="56" cy="38" r="22" fill="#FFFFFF" opacity="0.6" />
        <circle cx="78" cy="40" r="16" fill="#FFFFFF" opacity="0.55" />
        <circle cx="304" cy="36" r="20" fill="#FFFFFF" opacity="0.55" />
        <circle cx="284" cy="40" r="14" fill="#FFFFFF" opacity="0.5" />

        {/* Rolling Chessboard Meadow Hills */}
        <path
          d="M0 135 Q90 105 180 130 T360 125 L360 180 L0 180 Z"
          fill={pal.hill}
          opacity="0.45"
        />
        <path
          d="M0 152 Q120 132 240 152 T360 144 L360 180 L0 180 Z"
          fill={pal.accent}
          opacity="0.18"
        />

        {/* Slide-Specific Story Visuals */}
        {slideNumber === 1 && (
          <>
            {/* Radiant Hero Halo */}
            <circle cx="180" cy="92" r="56" fill="#FFFFFF" opacity="0.72" />
            <circle
              cx="180"
              cy="92"
              r="48"
              fill={pal.glow}
              opacity="0.22"
              stroke={pal.accent}
              strokeWidth="2.5"
              strokeDasharray="6 5"
            />
            {/* Floating Gold Stars */}
            <path d="M98 62 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3 z" fill="#F59E0B" />
            <path d="M262 66 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3 z" fill="#F59E0B" />
            <path
              d="M118 122 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 z"
              fill={pal.accent}
              opacity="0.7"
            />
          </>
        )}

        {slideNumber === 2 && (
          <>
            {/* Movement Pattern Diagrams */}
            <rect
              x="92"
              y="22"
              width="176"
              height="136"
              rx="18"
              fill="#FFFFFF"
              opacity="0.82"
              stroke={pal.accent}
              strokeWidth="2"
            />
            {piece === 'r' && (
              <g stroke={pal.accent} strokeWidth="6" strokeLinecap="round">
                <line x1="180" y1="36" x2="180" y2="144" />
                <line x1="112" y1="90" x2="248" y2="90" />
                <polygon points="180,28 171,44 189,44" fill={pal.accent} stroke="none" />
                <polygon points="180,152 171,136 189,136" fill={pal.accent} stroke="none" />
                <polygon points="104,90 120,81 120,99" fill={pal.accent} stroke="none" />
                <polygon points="256,90 240,81 240,99" fill={pal.accent} stroke="none" />
              </g>
            )}
            {piece === 'b' && (
              <g stroke={pal.accent} strokeWidth="6" strokeLinecap="round">
                <line x1="126" y1="38" x2="234" y2="142" />
                <line x1="234" y1="38" x2="126" y2="142" />
                <circle cx="126" cy="38" r="7" fill={pal.accent} stroke="none" />
                <circle cx="234" cy="38" r="7" fill={pal.accent} stroke="none" />
                <circle cx="126" cy="142" r="7" fill={pal.accent} stroke="none" />
                <circle cx="234" cy="142" r="7" fill={pal.accent} stroke="none" />
              </g>
            )}
            {piece === 'q' && (
              <g stroke={pal.accent} strokeWidth="4.5" strokeLinecap="round">
                <line x1="180" y1="34" x2="180" y2="146" />
                <line x1="114" y1="90" x2="246" y2="90" />
                <line x1="128" y1="40" x2="232" y2="140" />
                <line x1="232" y1="40" x2="128" y2="140" />
              </g>
            )}
            {piece === 'k' && (
              <g>
                <circle
                  cx="180"
                  cy="90"
                  r="48"
                  fill={pal.glow}
                  opacity="0.22"
                  stroke={pal.accent}
                  strokeWidth="3.5"
                  strokeDasharray="8 6"
                />
                <circle cx="180" cy="42" r="6" fill="#16A34A" />
                <circle cx="228" cy="90" r="6" fill="#16A34A" />
                <circle cx="180" cy="138" r="6" fill="#16A34A" />
                <circle cx="132" cy="90" r="6" fill="#16A34A" />
              </g>
            )}
            {piece === 'p' && (
              <g>
                <line
                  x1="180"
                  y1="134"
                  x2="180"
                  y2="46"
                  stroke={pal.accent}
                  strokeWidth="6"
                  strokeLinecap="round"
                />
                <polygon points="180,32 169,50 191,50" fill={pal.accent} />
                <line
                  x1="180"
                  y1="96"
                  x2="140"
                  y2="62"
                  stroke="#F59E0B"
                  strokeWidth="4"
                  strokeDasharray="6 4"
                  strokeLinecap="round"
                />
                <line
                  x1="180"
                  y1="96"
                  x2="220"
                  y2="62"
                  stroke="#F59E0B"
                  strokeWidth="4"
                  strokeDasharray="6 4"
                  strokeLinecap="round"
                />
                <path
                  d="M164 32 l4 -12 8 7 4 -9 4 9 8 -7 4 12 z"
                  fill="#FACC15"
                  stroke="#92400E"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
              </g>
            )}
            {piece === 'n' && (
              <g>
                <path
                  d="M140 126 Q175 36 226 62"
                  fill="none"
                  stroke={pal.accent}
                  strokeWidth="5.5"
                  strokeLinecap="round"
                  strokeDasharray="8 6"
                />
                <circle cx="226" cy="62" r="9" fill="#16A34A" />
                <rect
                  x="166"
                  y="102"
                  width="28"
                  height="28"
                  rx="6"
                  fill="#CBD5E1"
                  stroke="#475569"
                  strokeWidth="2"
                />
              </g>
            )}
          </>
        )}

        {slideNumber === 3 && (
          <>
            {/* Golden Sticker Medal Ribbon — safely centered with full vertical margin */}
            <circle cx="180" cy="90" r="64" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="5" />
            <circle
              cx="180"
              cy="90"
              r="52"
              fill="#FFFFFF"
              stroke={pal.accent}
              strokeWidth="3"
              strokeDasharray="6 5"
            />
            <rect x="254" y="66" width="66" height="48" rx="14" fill={pal.accent} />
            <text
              x="287"
              y="98"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="26"
              fontWeight="900"
            >
              {valueLabel}
            </text>
            <path d="M84 68 l4 9 9 4 -9 4 -4 9 -4 -9 -9 -4 9 -4 z" fill="#F59E0B" />
          </>
        )}
      </svg>

      {/* Crisp Staunton Chess Piece Hero overlay */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div
          className={`drop-shadow-[0_6px_12px_rgba(15,23,42,0.22)] ${
            compact
              ? 'w-16 h-16 sm:w-20 sm:h-20'
              : slideNumber === 3
              ? 'w-16 h-16 sm:w-20 sm:h-20'
              : slideNumber === 2
              ? 'w-20 h-20'
              : 'w-24 h-24 sm:w-28 sm:h-28'
          }`}
        >
          <ChessPieceSvg type={piece} color="w" />
        </div>
      </div>
    </div>
  );
};

export const StorySceneArt: React.FC<StorySceneArtProps & { compact?: boolean }> = ({
  piece,
  slideNumber,
  imageSrc,
  alt,
  valueLabel,
  className = 'w-full h-40 sm:h-44 rounded-2xl',
  compact = false,
}) => {
  return (
    <IllustratedAsset
      src={imageSrc}
      alt={alt}
      testId={`story-slide-art-${piece}-${slideNumber}`}
      className={`border-2 border-white/80 shadow-inner ${className}`}
      imgClassName="w-full h-full object-cover"
      fallbackSvg={
        <StoryFallbackSvg
          piece={piece}
          slideNumber={slideNumber}
          valueLabel={valueLabel}
          compact={compact}
        />
      }
    />
  );
};
