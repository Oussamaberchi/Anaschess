import React from 'react';
import type { Color, PieceSymbol } from 'chess.js';

interface ChessPieceSvgProps {
  type: PieceSymbol;
  color: Color;
  className?: string;
}

/**
 * Classic Chess.com-style Staunton vector pieces:
 * - Pure white (#FFFFFF) with crisp dark outline (#1F2937) and subtle cool shading for player
 * - Dark charcoal (#4A4D52) with crisp black outline (#18181B) and subtle specular highlight for opponent
 * - Tight 45x45 proportions designed to fill ~86-90% of each board square clearly on mobile
 */
export const ChessPieceSvg: React.FC<ChessPieceSvgProps> = ({
  type,
  color,
  className = 'w-full h-full',
}) => {
  const isWhite = color === 'w';
  const fill = isWhite ? '#FFFFFF' : '#4A4D52';
  const shade = isWhite ? '#E5E7EB' : '#35383D';
  const stroke = isWhite ? '#1F2937' : '#18181B';
  const specular = isWhite ? '#FFFFFF' : '#9CA3AF';
  const innerLine = isWhite ? '#374151' : '#D4D4D8';

  switch (type) {
    case 'p':
      return (
        <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
          <g stroke={stroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            {/* Base */}
            <path
              d="M11 39.5h23c0-4.2-3.4-6.8-6.4-8.2-1.8-2.6-2.4-6.1-1.1-9.2h-8c1.3 3.1.7 6.6-1.1 9.2-3 1.4-6.4 4-6.4 8.2z"
              fill={fill}
            />
            {/* Subtle right shading */}
            <path
              d="M22.5 22.1h4c-1.3 3.1-.7 6.6 1.1 9.2 3 1.4 6.4 4 6.4 8.2H22.5V22.1z"
              fill={shade}
              stroke="none"
            />
            <path
              d="M11 39.5h23c0-4.2-3.4-6.8-6.4-8.2-1.8-2.6-2.4-6.1-1.1-9.2h-8c1.3 3.1.7 6.6-1.1 9.2-3 1.4-6.4 4-6.4 8.2z"
              fill="none"
            />
            {/* Base rim */}
            <rect x="9.5" y="37.2" width="26" height="3.8" rx="1.6" fill={fill} />
            {/* Collar */}
            <path d="M16 22.2c0-1.4 2.9-2.2 6.5-2.2s6.5.8 6.5 2.2-2.9 2-6.5 2-6.5-.6-6.5-2z" fill={fill} />
            {/* Head */}
            <circle cx="22.5" cy="14" r="5.8" fill={fill} />
            {/* Specular highlight */}
            <path
              d="M19.4 11.4a3.6 3.6 0 0 1 4.1-1"
              stroke={specular}
              strokeWidth="1.35"
              fill="none"
            />
            {!isWhite && (
              <path d="M13 38.6h19" stroke={innerLine} strokeWidth="1" opacity="0.55" fill="none" />
            )}
          </g>
        </svg>
      );

    case 'r':
      return (
        <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
          <g stroke={stroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            {/* Stepped Base */}
            <rect x="8.5" y="36.2" width="28" height="4.5" rx="1.5" fill={fill} />
            <path d="M11.5 36.2l2.2-3.7h17.6l2.2 3.7h-22z" fill={shade} />
            {/* Tower Shaft */}
            <path d="M14 19h17l1 13.5H13L14 19z" fill={fill} />
            <path d="M23.5 19H31l1 13.5h-8.5V19z" fill={shade} stroke="none" />
            <path d="M14 19h17l1 13.5H13L14 19z" fill="none" />
            {/* Crown / Battlements */}
            <path
              d="M10.5 8h5.2v4h4.2V8h5.2v4h4.2V8h5.2v7.2L31 19H14l-3.5-3.8V8z"
              fill={fill}
            />
            {/* Crisp inner architectural lines */}
            <path d="M12.5 15.6h20" stroke={innerLine} strokeWidth="1.25" opacity={isWhite ? '0.65' : '0.55'} />
            <path d="M14.2 19h16.6" stroke={innerLine} strokeWidth="1.25" opacity={isWhite ? '0.65' : '0.55'} />
            <path d="M13.5 32.5h18" stroke={innerLine} strokeWidth="1.25" opacity={isWhite ? '0.65' : '0.55'} />
            <path d="M16.5 21.5v8.5" stroke={specular} strokeWidth="1.3" opacity="0.7" fill="none" />
          </g>
        </svg>
      );

    case 'n':
      return (
        <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
          <g stroke={stroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            {/* Pedestal Base */}
            <rect x="8.5" y="36.2" width="28" height="4.5" rx="1.5" fill={fill} />
            {/* Sculpted Classic Staunton Horse Profile */}
            <path
              d="M13.5 36.2c.2-7.8 6.8-8.2 7.5-15.6-2.4 1.6-5.2 2.4-7.6 1.7-1.6-.5-2.6-2.2-1.8-3.9l4.8-7.4c.9-1.4 2.1-2.3 3.7-2.7l.7-3.3 3.6 2.8c8.8.8 14.1 8.4 13.8 28.4H13.5z"
              fill={fill}
            />
            {/* Right Mane Shading */}
            <path
              d="M25 8.8c6.8 1.5 11.4 8.5 11.1 26.2h-4.6c.4-12.2-2.2-21-7.2-25.8l.7-.4z"
              fill={shade}
              stroke="none"
            />
            <path
              d="M13.5 36.2c.2-7.8 6.8-8.2 7.5-15.6-2.4 1.6-5.2 2.4-7.6 1.7-1.6-.5-2.6-2.2-1.8-3.9l4.8-7.4c.9-1.4 2.1-2.3 3.7-2.7l.7-3.3 3.6 2.8c8.8.8 14.1 8.4 13.8 28.4H13.5z"
              fill="none"
            />
            {/* Inner Ear */}
            <path d="M18 10l-2-3.8 4.4 1.9" fill={fill} />
            {/* Eye & Nostril */}
            <circle cx="19.2" cy="14" r="1.35" fill={innerLine} stroke="none" />
            <circle cx="14.2" cy="19" r="0.95" fill={innerLine} stroke="none" />
            {/* Mane curve highlight */}
            <path
              d="M27.2 12.2c4.1 3.3 6.2 9.4 6.2 18.8"
              stroke={specular}
              strokeWidth="1.25"
              opacity={isWhite ? '0.8' : '0.5'}
              fill="none"
            />
          </g>
        </svg>
      );

    case 'b':
      return (
        <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
          <g stroke={stroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            {/* Base ribbons & pedestal */}
            <path
              d="M8.5 38.5c3.8-1.4 8.2-2 14-2s10.2.6 14 2c-.8 1.8-2.4 2.5-4.5 2.5H13c-2.1 0-3.7-.7-4.5-2.5z"
              fill={fill}
            />
            <path d="M13.5 36.4c2.8-2.2 5.8-3 9-3s6.2.8 9 3h-18z" fill={shade} />
            {/* Mitre Body */}
            <path
              d="M15.2 33.4c-3.2-5.4-1.8-13.8 7.3-21.2 9.1 7.4 10.5 15.8 7.3 21.2H15.2z"
              fill={fill}
            />
            <path
              d="M22.5 12.2c7.2 6.2 8.4 13.8 6.2 20.2h-6.2V12.2z"
              fill={shade}
              stroke="none"
            />
            <path
              d="M15.2 33.4c-3.2-5.4-1.8-13.8 7.3-21.2 9.1 7.4 10.5 15.8 7.3 21.2H15.2z"
              fill="none"
            />
            {/* Top Finial Orb */}
            <circle cx="22.5" cy="8.5" r="2.8" fill={fill} />
            {/* Classic Mitre Slash + Cross */}
            <path
              d="M22.5 19.2v6.4M19.3 22.4h6.4"
              stroke={innerLine}
              strokeWidth="1.8"
            />
            <path d="M15.8 31.2c3.8-1.1 9.6-1.1 13.4 0" stroke={innerLine} strokeWidth="1.2" opacity="0.65" fill="none" />
            <path d="M17.4 23.5c.3-3.2 1.7-6 3.5-8.2" stroke={specular} strokeWidth="1.25" opacity="0.7" fill="none" />
          </g>
        </svg>
      );

    case 'q':
      return (
        <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
          <g stroke={stroke} strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
            {/* Base */}
            <path d="M10.5 36.2c4-1.5 20-1.5 24 0l1 4.2H9.5l1-4.2z" fill={fill} />
            <path d="M12.2 32.4c4.2-1.4 16.4-1.4 20.6 0l1.4 3.8H10.8l1.4-3.8z" fill={shade} />
            {/* 5-Pointed Royal Crown Body */}
            <path
              d="M7.5 15.5l4.7 16.9h20.6l4.7-16.9-6.6 8.3-2.5-11.2-5.9 10.4-5.9-10.4-2.5 11.2-6.6-8.3z"
              fill={fill}
            />
            <path
              d="M22.5 23l5.9-10.4 2.5 11.2 6.6-8.3-4.7 16.9H22.5V23z"
              fill={shade}
              stroke="none"
            />
            <path
              d="M7.5 15.5l4.7 16.9h20.6l4.7-16.9-6.6 8.3-2.5-11.2-5.9 10.4-5.9-10.4-2.5 11.2-6.6-8.3z"
              fill="none"
            />
            {/* 5 Crown Orbs */}
            <circle cx="6.8" cy="13.2" r="2.5" fill={fill} />
            <circle cx="14.2" cy="9.8" r="2.5" fill={fill} />
            <circle cx="22.5" cy="8.2" r="2.7" fill={fill} />
            <circle cx="30.8" cy="9.8" r="2.5" fill={fill} />
            <circle cx="38.2" cy="13.2" r="2.5" fill={fill} />
            {/* Crisp Crown Band Highlights */}
            <path
              d="M12.5 34.4c4.5-1.2 15.5-1.2 20 0"
              stroke={innerLine}
              strokeWidth="1.2"
              opacity={isWhite ? '0.6' : '0.65'}
              fill="none"
            />
            <path
              d="M11.5 38.4c5-1.1 17-1.1 22 0"
              stroke={innerLine}
              strokeWidth="1.2"
              opacity={isWhite ? '0.6' : '0.65'}
              fill="none"
            />
          </g>
        </svg>
      );

    case 'k':
      return (
        <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
          <g stroke={stroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            {/* Royal Cross Finial */}
            <path d="M22.5 5.2v6.6M19.2 8.2h6.6" stroke={stroke} strokeWidth="2.5" />
            {/* Base */}
            <path d="M10.5 36.2c4-1.5 20-1.5 24 0l1 4.2H9.5l1-4.2z" fill={fill} />
            <path d="M12.2 32.2c4.2-1.4 16.4-1.4 20.6 0l1.4 4H10.8l1.4-4z" fill={shade} />
            {/* Crown Twin Lobes */}
            <path
              d="M22.5 14.2c4.5-3.4 13-1.6 13 5.8 0 4.8-4.2 8-6.4 12.2H15.9c-2.2-4.2-6.4-7.4-6.4-12.2 0-7.4 8.5-9.2 13-5.8z"
              fill={fill}
            />
            <path
              d="M22.5 14.2c4.5-3.4 13-1.6 13 5.8 0 4.8-4.2 8-6.4 12.2H22.5V14.2z"
              fill={shade}
              stroke="none"
            />
            <path
              d="M22.5 14.2c4.5-3.4 13-1.6 13 5.8 0 4.8-4.2 8-6.4 12.2H15.9c-2.2-4.2-6.4-7.4-6.4-12.2 0-7.4 8.5-9.2 13-5.8z"
              fill="none"
            />
            {/* Center Crown Rib & Collar Lines */}
            <path d="M22.5 14.6v16.8" stroke={innerLine} strokeWidth="1.5" opacity={isWhite ? '0.75' : '0.7'} />
            <path
              d="M14.5 29.8c4.2-1.4 11.8-1.4 16 0"
              stroke={innerLine}
              strokeWidth="1.25"
              opacity={isWhite ? '0.65' : '0.65'}
              fill="none"
            />
            <path
              d="M12.2 34.4c4.6-1.2 16-1.2 20.6 0"
              stroke={innerLine}
              strokeWidth="1.2"
              opacity={isWhite ? '0.6' : '0.65'}
              fill="none"
            />
            <path
              d="M12.8 19.6c0-3 2.3-4.7 5-4.3"
              stroke={specular}
              strokeWidth="1.25"
              opacity="0.7"
              fill="none"
            />
          </g>
        </svg>
      );
  }
};
