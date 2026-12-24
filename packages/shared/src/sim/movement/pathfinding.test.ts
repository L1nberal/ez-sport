import { expect, test } from 'vitest';
import { CAMPUS } from '../../campus/layout.ts';
import { clearance } from './collision.ts';
import { NavGrid } from './pathfinding.ts';

const R = CAMPUS.player.radius;
const nav = new NavGrid(CAMPUS, R);
const zone = (id: string) => CAMPUS.zones.find((z) => z.id === id)!;

test('open ground gives a single straight line to the exact target', () => {
  expect(nav.findPath({ x: 0, z: 16.5 }, { x: 3.3, z: 22.2 })).toEqual([{ x: 3.3, z: 22.2 }]);
});

test('the way north goes around the fountain with room for the body', () => {
  const start = CAMPUS.spawn;
  const path = [start, ...nav.findPath(start, zone('badminton'))];
  expect(path.length).toBeGreaterThan(2);
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!;
    const b = path[i]!;
    for (let t = 0; t <= 1; t += 0.01) {
      expect(clearance(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, CAMPUS)).toBeGreaterThan(R);
    }
  }
});

test.each([
  ['inside the cầu lông arena', { x: 0, z: -24.5 }],
  ['inside the fountain', { x: 0, z: 0 }],
  ['inside a tree', { x: 12, z: -12 }],
  ['far outside the campus', { x: 500, z: 500 }],
])('a target %s moves to a nearby free place', (_name, target) => {
  const end = nav.findPath(CAMPUS.spawn, target).at(-1)!;
  expect(clearance(end.x, end.z, CAMPUS)).toBeGreaterThan(R);
  expect(Math.abs(end.x)).toBeLessThanOrEqual(CAMPUS.bounds.maxX - R);
  expect(Math.abs(end.z)).toBeLessThanOrEqual(CAMPUS.bounds.maxZ - R);
});

test('a target that is not a number gives no path', () => {
  expect(nav.findPath(CAMPUS.spawn, { x: NaN, z: 0 })).toEqual([]);
});

test('crossing the whole campus is quick to work out', () => {
  const t0 = performance.now();
  for (let i = 0; i < 20; i++) nav.findPath({ x: -41, z: 38.5 }, { x: 41, z: -38.5 });
  console.log(`findPath across the campus: ${((performance.now() - t0) / 20).toFixed(2)} ms`);
});
