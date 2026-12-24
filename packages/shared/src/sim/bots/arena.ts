import { DEFAULT_LOOK } from '../../profile/look.ts';
import type { Mode } from '../match/court.ts';
import { createMatch, type MatchConfig, type MatchInput, stepMatch } from '../match/match.ts';
import type { Side } from '../match/rules.ts';
import { createBot } from './bot.ts';
import type { Skill } from './levels.ts';

export interface Outcome {
  /** Share of matches won by the first. */
  readonly wins: number;
  readonly matches: number;
  /** Points won by the first, of all. */
  readonly points: number;
  /** Hits in a rally on average, the serve included. */
  readonly rally: number;
  /** Share of rallies that ended with a shuttle inside the court. */
  readonly winners: number;
  /** Shares of the shots, serves left out. */
  readonly shots: Readonly<Record<string, number>>;
  readonly seconds: number;
  /** The fastest run and the highest jump of anybody, to compare with MATCH_ABILITY. */
  readonly fastest: number;
  readonly highest: number;
}

/** Plays matches without a screen, as fast as possible. */
export function playMatches(a: Skill, b: Skill, count: number, seed = 1, mode: Mode = 'singles'): Outcome {
  let [wins, points, rallies, hits, winners, ticks] = [0, 0, 0, 0, 0, 0];
  const shots: Record<string, number> = {};
  let struck = 0;
  let [fastest, highest] = [0, 0];
  for (let n = 0; n < count; n++) {
    const seat = (side: Side, player: 0 | 1) => ({ side, player, name: '', look: DEFAULT_LOOK, control: 'easy' as const });
    const config: MatchConfig = { mode, seed: seed * 1000 + n, seats: mode === 'singles' ? [seat(0, 0), seat(1, 0)] : [seat(0, 0), seat(0, 1), seat(1, 0), seat(1, 1)] };
    let state = createMatch(config);
    const bots = config.seats.map((s, i) => createBot(s.side === 0 ? a : b, i, seed * 7919 + n * 31 + i));
    while (state.phase !== 'over') {
      const inputs: MatchInput[] = bots.map((bot) => bot.decide(state));
      const next = stepMatch(state, inputs);
      for (const event of next.events) {
        if (event.type === 'hit') {
          shots[event.kind] = (shots[event.kind] ?? 0) + 1;
          struck++;
        }
        if (event.type !== 'point') continue;
        rallies++;
        hits += state.hits;
        if (event.reason === 'in') winners++;
        if (event.winner === 0) points++;
      }
      state = next.state;
      for (const { move } of state.bodies) {
        fastest = Math.max(fastest, Math.sqrt(move.vx * move.vx + move.vz * move.vz));
        highest = Math.max(highest, move.y);
      }
      ticks++;
      if (ticks > 60 * 60 * 90 * count) throw new Error('A match does not end');
    }
    if (state.score.winner === 0) wins++;
  }
  for (const kind of Object.keys(shots)) shots[kind]! /= struck;
  return { matches: count, wins: wins / count, points: points / rallies, rally: hits / rallies, winners: winners / rallies, shots, seconds: ticks / 60 / count, fastest, highest };
}
