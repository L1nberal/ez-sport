import { expect, test } from 'vitest';
import { BACKDROP } from './backdrop.ts';
import { CAMPUS } from './layout.ts';

const rect = (r: { x: number; z: number; width: number; depth: number }) => ({
  minX: r.x - r.width / 2,
  maxX: r.x + r.width / 2,
  minZ: r.z - r.depth / 2,
  maxZ: r.z + r.depth / 2,
});
type Rect = ReturnType<typeof rect>;
const overlap = (a: Rect, b: Rect) =>
  Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX) > 1e-6 && Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ) > 1e-6;

const { roads, promenade, southPavement, river, bridge, towers } = BACKDROP;

test('nothing of the city stands in the campus or in anything else', () => {
  const places = [CAMPUS.bounds, ...[...roads, promenade, southPavement, river, ...towers].map(rect)];
  places.forEach((a, i) => places.slice(i + 1).forEach((b) => expect(overlap(a, b)).toBe(false)));
});

test('the bridge stands in the river', () => {
  const [b, r] = [rect(bridge), rect(river)];
  expect(b.minZ).toBeGreaterThan(r.minZ);
  expect(b.maxZ).toBeLessThan(r.maxZ);
});

test('there are five towers with their own names', () => {
  expect(new Set(towers.map((t) => t.id)).size).toBe(5);
});
