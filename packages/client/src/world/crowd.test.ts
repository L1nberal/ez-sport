import { expect, test } from 'vitest';
import { riseOver } from './crowd.ts';

const box = (left: number, bottom: number, width = 80, height = 20) => ({ left, right: left + width, bottom, top: bottom + height });

test('a tag moves up just enough to be read, past several others, but not without end', () => {
  expect(riseOver(box(0, 0), [], 2)).toBe(0);
  expect(riseOver(box(0, 0), [box(200, 0), box(0, 40)], 2)).toBe(0);
  expect(riseOver(box(0, 0), [box(40, 5)], 2)).toBeCloseTo(27, 1);
  // The way up leads past a second one, in whatever order they are given.
  expect(riseOver(box(0, 0), [box(10, 20), box(40, -5)], 2)).toBeCloseTo(42, 1);
  expect(riseOver(box(0, 0), [box(0, 0), box(0, 22), box(0, 44)], 2)).toBeNull();
});
