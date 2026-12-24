import { expect, test } from 'vitest';
import { DEFAULT_LOOK, EXPRESSIONS, HAIR_COLORS, HAIR_STYLES, parseLook, randomLook, SHIRT_COLORS } from './look.ts';

test('there is enough to choose from', () => {
  expect(HAIR_STYLES).toHaveLength(6);
  expect(EXPRESSIONS).toHaveLength(5);
  expect(SHIRT_COLORS).toHaveLength(8);
  expect(HAIR_COLORS).toHaveLength(5);
});

test('a valid look stays as it is, without extra fields', () => {
  const look = { hair: 'bun', expression: 'cool', shirt: 'navy', hairColor: 'blonde' };
  expect(parseLook({ ...look, scale: 100 })).toEqual(look);
});

test('unknown or missing fields become the default, one by one', () => {
  expect(parseLook({ hair: 'bob', expression: 'angry', shirt: 7 })).toEqual({ ...DEFAULT_LOOK, hair: 'bob' });
  const odd = [null, undefined, [], ['bun'], 3, 'bun', true, () => 1, Symbol('x'), { hair: {} }, { hair: ['bun'] }, { hair: 'toString' }, { hair: '__proto__' }, JSON.parse('{"__proto__":{"hair":"bun"}}')];
  for (const value of odd) expect(parseLook(value)).toEqual(DEFAULT_LOOK);
  const throwing = { get hair() { throw new Error('no'); } };
  expect(parseLook(throwing)).toEqual(DEFAULT_LOOK);
});

test('random looks are valid and reach every choice', () => {
  const seen = new Set<string>();
  for (let i = 0; i < 400; i++) {
    const look = randomLook(Math.random);
    expect(parseLook(look)).toEqual(look);
    for (const value of Object.values(look)) seen.add(value);
  }
  expect(seen.size).toBe(6 + 5 + 8 + 5);
  expect(parseLook(randomLook(() => 1))).toEqual(randomLook(() => 1)); // a bad source of chance
});
