import type { BotLevel } from '../sim/match/match.ts';

const COINS: Record<BotLevel, { readonly won: number; readonly lost: number }> = {
  easy: { won: 60, lost: 30 },
  medium: { won: 90, lost: 40 },
  hard: { won: 140, lost: 50 },
};

/** Coins for a match that was played to the end. Giving up and practice earn nothing. */
export const matchCoins = (level: BotLevel, won: boolean): number => COINS[level][won ? 'won' : 'lost'];
