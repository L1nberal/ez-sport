import { expect, test } from 'vitest';
import { createPlayer, stepPlayer } from '../sim/movement/movement.ts';
import { TICK } from '../sim/fixedLoop.ts';
import { CAMPUS } from './layout.ts';
import { SPAWN_RADIUS, spawnAt } from './spawn.ts';

test('new players start apart from each other, and never inside of something', () => {
  const places = Array.from({ length: 500 }, () => spawnAt(Math.random));
  for (const { x, z } of places) {
    expect(Math.hypot(x - CAMPUS.spawn.x, z - CAMPUS.spawn.z)).toBeLessThanOrEqual(SPAWN_RADIUS);
    const after = stepPlayer(createPlayer(x, z), { moveX: 0, moveZ: 0, jump: false }, CAMPUS, TICK);
    expect(after).toMatchObject({ x, z });
  }
  expect(Math.max(...places.map((p) => p.x)) - Math.min(...places.map((p) => p.x))).toBeGreaterThan(4);
});
