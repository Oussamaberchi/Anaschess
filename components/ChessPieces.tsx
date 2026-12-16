import React from 'react';
import type { Color, PieceSymbol } from 'chess.js';

interface ChessPieceSvgProps {
  type: PieceSymbol;
  color: Color;
  className?: string;
}

/**
 * Studio-grade 2.5D flat-vector Staunton chess pieces.
 * Consistent proportions, crisp silhouettes, subtle bevel shading, and drop shadow.
 */
export const ChessPieceSvg: React.FC<ChessPieceSvgProps> = ({
  type,
  color,
  className = 'w-full h-full',
}) => {
  const isWhite = color === 'w';
  const primary = isWhite ? '#FFFDF9' : '#263142';
  const shade = isWhite ? '#E5DEC9' : '#161E2B';
  const highlight = isWhite ? '#FFFFFF' : '#404F66';
  const stroke = isWhite ? '#2B3442' : '#0D131D';
  const detail = isWhite ? '#334155' : '#E2E8F0';
  const baseLip = isWhite ? '#D6CEB8' : '#0F1622';

  switch (type) {
    case 'p':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          {/* Contact shadow */}
          <ellipse cx="24" cy="42.5" rx="12" ry="2.6" fill="rgba(15,23,42,0.18)" />
          <g stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {/* Base */}
            <rect x="12.5" y="37" width="23" height="4.5" rx="2.2" fill={baseLip} />
            <path d="M14.5 37c0-3.2 4.2-6.2 9.5-6.2s9.5 3 9.5 6.2H14.5z" fill={primary} />
            {/* Neck & Torso */}
            <path d="M19 22.5c1.5-2.2 3.2-3 5-3s3.5.8 5 3c-1.5 2.7-1.6 5.5 0 8.5H19c1.6-3 1.5-5.8 0-8.5z" fill={primary} />
            <path d="M24 19.5c1.8 0 3.5.8 5 3-1.5 2.7-1.6 5.5 0 8.5h-5V19.5z" fill={shade} stroke="none" />
            <path d="M19 22.5c1.5-2.2 3.2-3 5-3s3.5.8 5 3c-1.5 2.7-1.6 5.5 0 8.5H19c1.6-3 1.5-5.8 0-8.5z" fill="none" />
            {/* Head */}
            <circle cx="24" cy="14" r="6" fill={primary} />
            <path d="M21 11.5a3.5 3.5 0 0 1 4.5-1" stroke={highlight} strokeWidth="1.6" fill="none" />
            {/* Collar */}
            <rect x="17.5" y="19.5" width="13" height="2.6" rx="1.3" fill={shade} />
          </g>
        </svg>
      );

    case 'r':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <ellipse cx="24" cy="42.5" rx="14" ry="2.6" fill="rgba(15,23,42,0.18)" />
          <g stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {/* Base */}
            <rect x="10" y="36.5" width="28" height="5" rx="2" fill={baseLip} />
            <path d="M12.5 36.5l2.5-4h18l2.5 4h-23z" fill={shade} />
            {/* Tower Body */}
            <path d="M15 20h18v12.5H15V20z" fill={primary} />
            <path d="M25.5 20H33v12.5h-7.5V20z" fill={shade} stroke="none" />
            <rect x="15" y="20" width="18" height="12.5" fill="none" />
            {/* Battlements */}
            <path d="M12 10h5v4h4v-4h6v4h4v-4h5v7l-3 3H15l-3-3v-7z" fill={primary} />
            <path d="M15 20h18" stroke={detail} strokeWidth="1.5" />
            <path d="M15.5 32.5h17" stroke={detail} strokeWidth="1.5" />
            <path d="M17.5 22v8" stroke={highlight} strokeWidth="1.6" fill="none" />
          </g>
        </svg>
      );

    case 'n':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <ellipse cx="24" cy="42.5" rx="14" ry="2.6" fill="rgba(15,23,42,0.18)" />
          <g stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {/* Base */}
            <rect x="10.5" y="36.5" width="27" height="5" rx="2" fill={baseLip} />
            {/* Horse Profile */}
            <path
              d="M15 36.5c0-8.5 7.5-7 7.5-15.5-3.2 2.4-6.8 2.8-9.5 1.4-1.5-.8-2-2.6-1-4.2l5.2-6.8c1-1.3 2.5-2.1 5.2-2.4 10.2 1 16 8.2 15.6 27.5H15z"
              fill={primary}
            />
            {/* 2.5D Mane Shading */}
            <path
              d="M27.5 11.5c5.5 2.5 8.5 9.5 8 24H31c.5-11-2-19-5.5-23.5l2-.5z"
              fill={shade}
              stroke="none"
            />
            <path
              d="M15 36.5c0-8.5 7.5-7 7.5-15.5-3.2 2.4-6.8 2.8-9.5 1.4-1.5-.8-2-2.6-1-4.2l5.2-6.8c1-1.3 2.5-2.1 5.2-2.4 10.2 1 16 8.2 15.6 27.5H15z"
              fill="none"
            />
            {/* Ear */}
            <path d="M16.5 12.5l-1.5-4 4.2 2.2" fill={primary} />
            {/* Eye & Bridle highlight */}
            <circle cx="19" cy="15.5" r="1.3" fill={detail} stroke="none" />
            <path d="M13.5 19.2c.8-.5 1.5-.3 1.8.3" stroke={detail} strokeWidth="1.4" fill="none" />
          </g>
        </svg>
      );

    case 'b':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <ellipse cx="24" cy="42.5" rx="13" ry="2.6" fill="rgba(15,23,42,0.18)" />
          <g stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {/* Base */}
            <rect x="11.5" y="36.5" width="25" height="5" rx="2" fill={baseLip} />
            <path d="M13.5 36.5c2.8-2.2 6.5-2.8 10.5-2.8s7.7.6 10.5 2.8H13.5z" fill={shade} />
            {/* Mitre Body */}
            <path
              d="M16 33.7c-2.6-5.2-1.4-13 8-19.7 9.4 6.7 10.6 14.5 8 19.7H16z"
              fill={primary}
            />
            <path
              d="M24 14c7 5.2 8.5 12.5 6.8 18.7H24V14z"
              fill={shade}
              stroke="none"
            />
            <path
              d="M16 33.7c-2.6-5.2-1.4-13 8-19.7 9.4 6.7 10.6 14.5 8 19.7H16z"
              fill="none"
            />
            {/* Top Finial */}
            <circle cx="24" cy="9.5" r="3" fill={primary} />
            {/* Diagonal Sash / Cross */}
            <path d="M20.5 20.5l7 7M27.5 20.5l-7 7" stroke={detail} strokeWidth="1.9" />
            <path d="M18.5 25c0-3 1.5-6 3.5-8" stroke={highlight} strokeWidth="1.5" fill="none" />
          </g>
        </svg>
      );

    case 'q':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <ellipse cx="24" cy="42.5" rx="14.5" ry="2.6" fill="rgba(15,23,42,0.18)" />
          <g stroke={stroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            {/* Base */}
            <rect x="10.5" y="36.5" width="27" height="5" rx="2" fill={baseLip} />
            <path d="M12.5 32.5c4-1.6 19-1.6 23 0l1.5 4h-26l1.5-4z" fill={shade} />
            {/* Crown Body */}
            <path
              d="M9.5 16.5l4.8 16h19.4l4.8-16-7.2 7.2L24 11.5l-7.3 12.2-7.2-7.2z"
              fill={primary}
            />
            <path
              d="M24 11.5l7.3 12.2 7.2-7.2-4.8 16H24V11.5z"
              fill={shade}
              stroke="none"
            />
            <path
              d="M9.5 16.5l4.8 16h19.4l4.8-16-7.2 7.2L24 11.5l-7.3 12.2-7.2-7.2z"
              fill="none"
            />
            {/* Crown Jewels */}
            <circle cx="8.5" cy="14" r="2.4" fill={primary} />
            <circle cx="15.5" cy="10" r="2.4" fill={primary} />
            <circle cx="24" cy="8.5" r="2.7" fill={isWhite ? '#FCD34D' : '#F59E0B'} />
            <circle cx="32.5" cy="10" r="2.4" fill={primary} />
            <circle cx="39.5" cy="14" r="2.4" fill={primary} />
          </g>
        </svg>
      );

    case 'k':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <ellipse cx="24" cy="42.5" rx="14.5" ry="2.6" fill="rgba(15,23,42,0.18)" />
          <g stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {/* Cross */}
            <path d="M24 6.5v6.5M20.8 9.5h6.4" stroke={stroke} strokeWidth="2.6" />
            {/* Base */}
            <rect x="10.5" y="36.5" width="27" height="5" rx="2" fill={baseLip} />
            <rect x="12.5" y="32" width="23" height="4.5" rx="1.6" fill={shade} />
            {/* Crown Body */}
            <path
              d="M24 14.5c4.5-3.2 12.5-1.5 12.5 5.5 0 4.6-4.8 7.8-7.2 12H18.7c-2.4-4.2-7.2-7.4-7.2-12 0-7 8-8.7 12.5-5.5z"
              fill={primary}
            />
            <path
              d="M24 14.5c4.5-3.2 12.5-1.5 12.5 5.5 0 4.6-4.8 7.8-7.2 12H24V14.5z"
              fill={shade}
              stroke="none"
            />
            <path
              d="M24 14.5c4.5-3.2 12.5-1.5 12.5 5.5 0 4.6-4.8 7.8-7.2 12H18.7c-2.4-4.2-7.2-7.4-7.2-12 0-7 8-8.7 12.5-5.5z"
              fill="none"
            />
            {/* Center Crown Rib */}
            <path d="M24 15v17" stroke={detail} strokeWidth="1.5" />
            <path d="M16 29.5c4-1.5 12-1.5 16 0" stroke={detail} strokeWidth="1.5" fill="none" />
          </g>
        </svg>
      );
  }
};
