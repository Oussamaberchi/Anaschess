import type { Move } from 'chess.js';
import type { BotLevel, MatchMode } from './chess-types';
import {
  BOT_PROFILES,
  chooseOfflineBotMove,
  evaluateBoardPosition,
  type BotProfile,
} from '@/src/engine/botAI';

export interface MatchModeConfig {
  id: MatchMode;
  order: number;
  titleAr: string;
  subtitleAr: string;
  fen: string;
}

export const MATCH_MODES: MatchModeConfig[] = [
  {
    id: 'pawns',
    order: 1,
    titleAr: 'المرحلة 1: حرب الجنود والملوك',
    subtitleAr: 'ملوك و8 جنود لكل لاعب — تعلّم بنية الجنود والترقية لوزير!',
    fen: '4k3/pppppppp/8/8/8/8/PPPPPPPP/4K3 w - - 0 1',
  },
  {
    id: 'rooks',
    order: 2,
    titleAr: 'المرحلة 2: معركة القلاع',
    subtitleAr: 'ملوك وقلاع وجنود — تعلّم السيطرة على الأعمدة والصف الأخير.',
    fen: 'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1',
  },
  {
    id: 'minors',
    order: 3,
    titleAr: 'المرحلة 3: معركة الفرسان والأفيال',
    subtitleAr: 'الجيش الكامل ما عدا الوزيرين — تكتيكات ممتعة ومتوازنة.',
    fen: 'rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNB1KBNR w KQkq - 0 1',
  },
  {
    id: 'full',
    order: 4,
    titleAr: 'المرحلة 4: المباراة الحقيقية الكاملة',
    subtitleAr: '32 قطعة كاملة بجميع قوانين الشطرنج: التبييت، الترقية، والأخذ بالتجاوز.',
    fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  },
];

export type BotMeta = BotProfile;

export const BOTS: BotMeta[] = BOT_PROFILES;

export const evaluateBoard = evaluateBoardPosition;

/**
 * Backwards-compatible delegate to the bulletproof offline `chess.js` Bot AI engine (`src/engine/botAI.ts`).
 */
export function chooseBotMove(
  fen: string,
  botLevel: BotLevel,
  rng: () => number = Math.random
): Move | null {
  return chooseOfflineBotMove(fen, botLevel, rng);
}
