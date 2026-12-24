import type { BotLevel } from '../match/match.ts';

/** What makes a player good. Distances in metres, times in seconds, shares from 0 to 1. */
export interface Skill {
  /** From a hit by the other side until the first step. */
  readonly reaction: number;
  /** How far off the first guess of the landing is, for a shuttle at 30 m/s. It gets better as the shuttle comes closer. */
  readonly misjudge: number;
  /** Spread of the moment at which the racket swings. */
  readonly timing: number;
  /** Share of shots with a lapse: clearly late, or swung at the wrong moment. */
  readonly lapse: number;
  /** Share of the full running speed that is used. */
  readonly pace: number;
  /** How gladly a high shuttle is smashed, and how often with a jump. */
  readonly smash: number;
  readonly jump: number;
  /** How often the shot goes where the other side is not. */
  readonly cunning: number;
  /** How close to the lines it dares to aim. */
  readonly corners: number;
  /** Goes back to the middle after a shot. */
  readonly recover: number;
  /** Lets a shuttle go that will be out, if it is out by about this much. */
  readonly judge: number;
}

export const BOT_LEVELS: Record<BotLevel, Skill> = {
  easy: { reaction: 0.42, misjudge: 0.6, timing: 0.075, lapse: 0.36, pace: 0.74, smash: 0.2, jump: 0, cunning: 0.15, corners: 0.35, recover: 0.6, judge: 0.9 },
  medium: { reaction: 0.28, misjudge: 0.4, timing: 0.045, lapse: 0.39, pace: 0.73, smash: 0.41, jump: 0.2, cunning: 0.5, corners: 0.7, recover: 0.85, judge: 0.5 },
  hard: { reaction: 0.18, misjudge: 0.32, timing: 0.034, lapse: 0.55, pace: 0.65, smash: 0.4, jump: 0.35, cunning: 0.6, corners: 0.68, recover: 1, judge: 0.25 },
};

/** Stand-ins for people, only for measuring. */
export const PEOPLE: Record<'newcomer' | 'practised', Skill> = {
  newcomer: { reaction: 0.45, misjudge: 0.6, timing: 0.12, lapse: 0.28, pace: 0.86, smash: 0.3, jump: 0.05, cunning: 0.2, corners: 0.5, recover: 0.4, judge: 1.5 },
  practised: { reaction: 0.25, misjudge: 0.35, timing: 0.05, lapse: 0.45, pace: 0.68, smash: 0.42, jump: 0.35, cunning: 0.6, corners: 0.68, recover: 0.9, judge: 0.4 },
};
