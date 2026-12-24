import { BACKDROP } from '@racket/shared';
import { expect, test } from 'vitest';
import { DRAGON, dragonPoint } from './dragonPath.ts';

const STEP = 0.004; // about half a metre
const points = Array.from({ length: 251 }, (_, i) => dragonPoint(i * STEP));

test('the body has five arches above the deck, the middle one highest', () => {
  const peaks = points.filter((p, i) => i > 0 && i < 250 && p.y > points[i - 1]!.y && p.y >= points[i + 1]!.y);
  expect(peaks).toHaveLength(5);
  for (const p of peaks) expect(p.y).toBeGreaterThan(BACKDROP.bridge.deckY + 3);
  expect(Math.max(...peaks.map((p) => p.y))).toBe(peaks[2]!.y);
});

test('the line is smooth', () => {
  points.slice(1).forEach((p, i) => {
    expect(Math.abs(p.y - points[i]!.y)).toBeLessThan(0.6);
    expect(Math.abs(p.radius - points[i]!.radius)).toBeLessThan(0.05);
  });
});

test('it thickens from the tail and ends in a raised neck', () => {
  expect(points[0]).toMatchObject({ x: DRAGON.tailX, radius: 0.5 });
  expect(dragonPoint(0.5).radius).toBeCloseTo(1.7);
  expect(points[250]!.radius).toBeCloseTo(1.3);
  expect(points[250]!.y).toBeGreaterThan(Math.max(...points.slice(0, 220).map((p) => p.y)));
});
