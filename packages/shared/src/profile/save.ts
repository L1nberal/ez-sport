import { MOOD_IDS, type MoodId } from '../campus/mood.ts';
import { NO_SNACKS, parseSnacks, type Snacks } from '../campus/snacks.ts';
import { type Look, parseLook, randomLook } from './look.ts';
import type { Mode } from '../sim/match/court.ts';
import type { BotLevel } from '../sim/match/match.ts';
import { cleanNickname, randomNickname } from './nickname.ts';

export const SAVE_VERSION = 1;
export const COINS_MAX = 999_999;
export const VOLUME_MAX = 10;
export const MATCH_MODES: readonly Mode[] = ['singles', 'doubles'];
export const LEVEL_IDS: readonly BotLevel[] = ['easy', 'medium', 'hard'];

/** Everything that is kept between visits. */
export interface Save {
  readonly version: 1;
  /** A random name for this browser, so that an account can take it over later. Never leaves the browser. */
  readonly guestId: string;
  readonly nickname: string;
  readonly look: Look;
  readonly coins: number;
  readonly mood: MoodId;
  /** The welcome card has been seen. */
  readonly welcomed: boolean;
  /** The advice to keep the character code has been seen. */
  readonly reminded: boolean;
  /** The guide of the first match has been finished or skipped. */
  readonly guided: boolean;
  /** What was played last. */
  readonly matchMode: Mode;
  readonly matchLevel: BotLevel;
  readonly snacks: Snacks;
  /** How loud the game is, in whole steps up to `VOLUME_MAX`. */
  readonly volume: number;
  readonly muted: boolean;
  /** Milliseconds since 1970. The newest one counts. */
  readonly savedAt: number;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
function randomId(random: () => number): string {
  const digit = (from: number, count: number) => (from + Math.min(count - 1, Math.floor(random() * count))).toString(16);
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => (c === 'x' ? digit(0, 16) : digit(8, 4)));
}

/** A new visitor with a random look and name. */
export function newSave(random: () => number): Save {
  return {
    version: SAVE_VERSION,
    guestId: randomId(random),
    nickname: randomNickname(random),
    look: randomLook(random),
    coins: 0,
    mood: 'day',
    welcomed: false,
    reminded: false,
    guided: false,
    matchMode: 'singles',
    matchLevel: 'easy',
    snacks: NO_SNACKS,
    volume: 7,
    muted: false,
    savedAt: 0,
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Written by a later version of the game: it must not be changed or deleted. */
export const isNewerSave = (value: unknown): boolean => isRecord(value) && typeof value.version === 'number' && value.version > SAVE_VERSION;

export const cleanCoins = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(COINS_MAX, Math.max(0, Math.floor(value))) : 0;

/** Repairs saved data field by field. Null if there is nothing to repair, or if it is newer than this game. */
export function parseSave(value: unknown, random: () => number): Save | null {
  if (!isRecord(value) || value.version !== SAVE_VERSION) return null;
  const { guestId, nickname, look, coins, mood, welcomed, reminded, guided, matchMode, matchLevel, snacks, volume, muted, savedAt } = value;
  return {
    version: SAVE_VERSION,
    guestId: typeof guestId === 'string' && UUID.test(guestId) ? guestId : randomId(random),
    nickname: (typeof nickname === 'string' ? cleanNickname(nickname.slice(0, 1000)) : null) ?? randomNickname(random),
    look: parseLook(look),
    coins: cleanCoins(coins),
    mood: MOOD_IDS.find((id) => id === mood) ?? 'day',
    welcomed: welcomed === true,
    reminded: reminded === true,
    guided: guided === true,
    matchMode: MATCH_MODES.find((m) => m === matchMode) ?? 'singles',
    matchLevel: LEVEL_IDS.find((l) => l === matchLevel) ?? 'easy',
    snacks: parseSnacks(snacks),
    volume: typeof volume === 'number' && Number.isInteger(volume) && volume >= 0 && volume <= VOLUME_MAX ? volume : 7,
    muted: muted === true,
    savedAt: typeof savedAt === 'number' && Number.isFinite(savedAt) && savedAt > 0 ? savedAt : 0,
  };
}
