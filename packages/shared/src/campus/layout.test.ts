import { expect, test } from 'vitest';
import { clearance } from '../sim/movement/collision.ts';
import { CAMPUS } from './layout.ts';

test('everything from the prototype campus is present', () => {
  expect(CAMPUS.trees).toHaveLength(16);
  expect(CAMPUS.arenas).toHaveLength(3);
  expect(CAMPUS.stalls).toHaveLength(2);
  expect(CAMPUS.npcs).toHaveLength(3);
  expect(CAMPUS.gates).toHaveLength(2);
  expect(CAMPUS.zones).toHaveLength(5);
  expect(CAMPUS.fences).toHaveLength(6);
});

test('every solid object has exactly one collider, except gates with two columns', () => {
  const ids = CAMPUS.colliders.map((c) => c.id);
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids).toHaveLength(1 + 6 + 2 * 2 + 3 + 2 + 16 + 12 + 3);
});

test('spawn and every zone centre are free to stand on', () => {
  for (const p of [CAMPUS.spawn, ...CAMPUS.zones]) {
    expect(clearance(p.x, p.z, CAMPUS)).toBeGreaterThan(CAMPUS.player.radius);
  }
});

test('both gates are wide enough to walk through', () => {
  for (const gate of CAMPUS.gates) {
    expect(clearance(0, gate.z, CAMPUS)).toBeGreaterThan(CAMPUS.player.radius * 2);
  }
});
