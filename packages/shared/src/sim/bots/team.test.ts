import { expect, test } from 'vitest';
import { DEFAULT_LOOK } from '../../profile/look.ts';
import { createMatch, type MatchConfig, NO_INPUT, stepMatch } from '../match/match.ts';
import { playMatches } from './arena.ts';
import { createBot } from './bot.ts';
import { BOT_LEVELS, PEOPLE } from './levels.ts';
import { canReach, planTeam, type TeamPlan } from './team.ts';

/** Seat 0 is a person, or somebody who plays like one; everybody else is a bot. */
const config = (seed: number): MatchConfig => ({
  mode: 'doubles',
  seed,
  seats: ([[0, 0], [0, 1], [1, 0], [1, 1]] as const).map(([side, player], i) => ({ side, player, name: '', look: DEFAULT_LOOK, control: i === 0 ? 'human' : 'medium' })),
});

/** Watches the shuttles that come to side 0 in whole matches. */
function watch(matches: number, person: boolean) {
  const seen = { own: 0, taken: 0, reachable: 0, returned: 0 };
  for (let n = 0; n < matches; n++) {
    let state = createMatch(config(40 + n));
    const bots = state.config.seats.map((_, i) => createBot(i === 0 ? PEOPLE.practised : BOT_LEVELS.medium, i, n * 17 + i));
    let plan: TeamPlan | null = null;
    let reachable = false;
    while (state.phase !== 'over') {
      if (state.phase === 'rally') {
        const before: TeamPlan | null = plan;
        plan = planTeam(state, 0, plan);
        if (plan.owner !== null && plan.key !== before?.key && !state.last!.serve) {
          if (plan.owner === 0) seen.own++;
          reachable = canReach(state.bodies[1]!.move, plan.meet, plan.due - state.tick - 20);
          if (reachable) seen.reachable++;
        }
        if (plan.taken && !before?.taken) seen.taken++;
      } else plan = null;
      const next = stepMatch(state, bots.map((bot, i) => (i === 0 && !person ? NO_INPUT : bot.decide(state))));
      if (reachable && next.events.some((e) => e.type === 'hit' && e.seat === 1)) seen.returned++;
      if (next.events.some((e) => e.type === 'hit' || e.type === 'point')) reachable = false;
      state = next.state;
    }
  }
  return seen;
}

test('a partner leaves the shuttles of a good player alone', () => {
  const { own, taken } = watch(2, true);
  expect(own).toBeGreaterThan(50);
  expect(taken / own).toBeLessThan(0.05);
});

test('a partner plays for two when the person stands still', () => {
  const { reachable, returned } = watch(3, false);
  expect(reachable).toBeGreaterThan(20);
  expect(returned / reachable).toBeGreaterThan(0.5);
});

test('partners keep apart and never swing together', () => {
  const { crowded, clashes, rally } = playMatches(BOT_LEVELS.hard, BOT_LEVELS.easy, 3, 6, 'doubles');
  expect(clashes).toBe(0);
  expect(crowded).toBeLessThan(0.01);
  expect(rally).toBeGreaterThan(4);
});

test('both partners come to the same plan', () => {
  let state = createMatch(config(3));
  const bots = state.config.seats.map((_, i) => createBot(BOT_LEVELS.medium, i, i));
  let first: TeamPlan | null = null;
  for (let i = 0; i < 6000; i++) {
    first = state.phase === 'rally' ? planTeam(state, 1, first) : null;
    if (first && first.owner !== null) expect([2, 3]).toContain(first.owner);
    state = stepMatch(state, bots.map((b) => b.decide(state))).state;
  }
});
