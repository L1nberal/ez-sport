import { expect, test } from 'vitest';
import { matchCoins } from './rewards.ts';

test('winning earns more than losing, and harder bots more than easy ones', () => {
  expect((['easy', 'medium', 'hard'] as const).map((l) => [matchCoins(l, true), matchCoins(l, false)])).toEqual([[60, 30], [90, 40], [140, 50]]);
});
