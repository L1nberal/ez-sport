import { expect, test } from 'vitest';
import { clearance, resolveCollisions, type World } from './collision.ts';

const world: World = {
  bounds: { minX: -10, maxX: 10, minZ: -10, maxZ: 10 },
  colliders: [
    { id: 'c', kind: 'circle', x: 0, z: 0, r: 2 },
    { id: 'b', kind: 'box', minX: 4, maxX: 6, minZ: -3, maxZ: 3 },
  ],
};
const at = (x: number, z: number, vx = 0, vz = 0) => resolveCollisions({ x, z, vx, vz }, 0.5, world);

test('free positions are untouched', () => {
  expect(at(-5, 5, 1, 2)).toEqual({ x: -5, z: 5, vx: 1, vz: 2 });
});

test('a circle pushes outwards and removes only the inward speed', () => {
  const p = at(-2.3, 0, 5, 3);
  expect(p.x).toBeCloseTo(-2.5, 6);
  expect(p.vx).toBeCloseTo(0, 6);
  expect(p.vz).toBeCloseTo(3, 6);
});

test('a box pushes out of its nearest face, even from inside', () => {
  expect(at(3.7, 1).x).toBeCloseTo(3.5, 6);
  expect(at(4.1, 1).x).toBeCloseTo(3.5, 6);
  expect(at(5, 2.9).z).toBeCloseTo(3.5, 6);
});

test('a box corner is rounded', () => {
  const p = at(3.8, -3.2);
  expect(Math.hypot(4 - p.x, -3 - p.z)).toBeCloseTo(0.5, 6);
});

test('speed away from a surface is kept', () => {
  expect(at(-2.4, 0, -5, 0).vx).toBe(-5);
});

test('the outer bounds hold the whole body inside', () => {
  const p = at(50, -50, 5, -5);
  expect(p).toEqual({ x: 9.5, z: -9.5, vx: 0, vz: 0 });
});

test('the exact centre of a circle still resolves', () => {
  const p = at(0, 0);
  expect(clearance(p.x, p.z, world)).toBeGreaterThanOrEqual(0.4999);
});

test('clearance is the distance to the nearest solid', () => {
  expect(clearance(-3, 0, world)).toBeCloseTo(1, 6);
  expect(clearance(5, 0, world)).toBeLessThan(0);
});
