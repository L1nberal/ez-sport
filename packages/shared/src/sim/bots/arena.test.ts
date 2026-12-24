import { expect, test } from 'vitest';
import { MATCH_ABILITY } from '../movement/movement.ts';
import { playMatches } from './arena.ts';
import { BOT_LEVELS, PEOPLE } from './levels.ts';

/** Few matches, wide limits: `npm run bots` measures exactly. */
test.concurrent.each(['easy', 'medium', 'hard'] as const)('%s keeps to the limits of a player and mixes its shots', (level) => {
  const { fastest, highest, shots, rally } = playMatches(BOT_LEVELS[level], BOT_LEVELS[level], 2, 4);
  expect(fastest).toBeLessThanOrEqual(MATCH_ABILITY.runSpeed + 1e-6);
  expect(highest).toBeLessThan(0.7);
  expect(Object.keys(shots).length).toBeGreaterThanOrEqual(4);
  for (const share of Object.values(shots)) expect(share).toBeLessThan(0.65);
  expect(rally).toBeGreaterThan(4);
  expect(rally).toBeLessThan(16);
});

test('the levels are in order', () => {
  const points = (a: Parameters<typeof playMatches>[0], b: Parameters<typeof playMatches>[1]) => playMatches(a, b, 3, 2).points;
  expect(points(BOT_LEVELS.medium, BOT_LEVELS.easy)).toBeGreaterThan(0.6);
  expect(points(BOT_LEVELS.hard, BOT_LEVELS.easy)).toBeGreaterThan(0.65);
  expect(points(PEOPLE.newcomer, BOT_LEVELS.hard)).toBeLessThan(0.35);
});
