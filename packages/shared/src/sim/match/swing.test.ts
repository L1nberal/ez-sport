import { expect, test } from 'vitest';
import { TICK } from '../fixedLoop.ts';
import { createPlayer } from '../movement/movement.ts';
import { isIn } from './court.ts';
import { predictFlight, type Shuttle, stepShuttle } from './shuttle.ts';
import { contactOf, qualityOf, stretch, strike, SWING_TICKS } from './swing.ts';

const still = { moveX: 0, moveZ: 0 };

/** Presses at a tick of a flight and returns where and how late the racket meets the shuttle. */
function swingAt(start: Shuttle, player: { x: number; z: number }, press: number) {
  const p = createPlayer(player.x, player.z);
  let s = start;
  for (let tick = 0; tick < 300; tick++) {
    const next = stepShuttle(s, TICK).shuttle;
    if (tick >= press) {
      const at = contactOf({ button: 'clear', age: tick - press }, p, 1, s, next, stepShuttle(next, TICK).shuttle);
      if (at) return { at, age: tick - press };
    }
    s = next;
    if (s.y === 0) return null;
  }
  return null;
}

test('a smash is hit at every offset within a tick, if the swing was in time', () => {
  for (let i = 0; i < 60; i++) {
    const start: Shuttle = { x: 0.5, y: 2.6, z: -4 - (i / 60) * 1.25, vx: 0, vy: -7, vz: 74 }; // still above the knee when it arrives
    let ticks = 0;
    for (let s = start; s.y > 0 && s.z < 2.65; s = stepShuttle(s, TICK).shuttle) ticks++;
    for (const early of [6, 12, 18]) {
      const hit = swingAt(start, { x: 0, z: 4 }, ticks - early);
      expect(hit, `offset ${i}, ${early} ticks early`).not.toBeNull();
      expect(stretch(createPlayer(0, 4), 1, hit!.at)).toBeLessThanOrEqual(1);
    }
  }
});

test('a swing waits for the shuttle, but not for ever', () => {
  const falling: Shuttle = { x: 0, y: 5, z: 4, vx: 0, vy: -6.5, vz: 0 };
  const arrives = Math.round((5 - 2.6) / 6.6 / TICK);
  const hit = swingAt(falling, { x: 0, z: 4 }, arrives - 10)!;
  expect(hit.at.y).toBeGreaterThan(2.4);
  expect(hit.age).toBeGreaterThan(5);
  expect(hit.age).toBeLessThan(16);
  expect(swingAt(falling, { x: 0, z: 4 }, arrives - SWING_TICKS - 6)).toBeNull();
});

test('pressed late, the racket still needs a moment; pressed at the last moment, it is a rushed hit', () => {
  const falling: Shuttle = { x: 0, y: 2.5, z: 4, vx: 0, vy: -6.5, vz: 0 };
  expect(swingAt(falling, { x: 0, z: 4 }, 0)!.age).toBe(5);
  const last = Math.floor(2.35 / 6.6 / TICK);
  const rushed = swingAt(falling, { x: 0, z: 4 }, last - 1)!;
  expect(rushed.age).toBeLessThan(5);
  expect(qualityOf(rushed.age, 0)).toBeLessThan(0.9);
});

test('nobody reaches over the net or beyond the arm', () => {
  const p = createPlayer(0, 0.6);
  expect(stretch(p, 1, { x: 0, y: 1.8, z: 0.05 })).toBeLessThan(1);
  expect(stretch(p, 1, { x: 0, y: 1.8, z: -0.05 })).toBeGreaterThan(1);
  expect(stretch(p, 1, { x: 1.36, y: 1, z: 0.6 })).toBeGreaterThan(1);
  expect(stretch(p, 1, { x: 0, y: 2.61, z: 0.6 })).toBeGreaterThan(1);
  expect(stretch({ ...p, y: 0.5 }, 1, { x: 0, y: 3, z: 0.6 })).toBeLessThan(1);
});

function shareIn(quality: number): number {
  let seed = 1;
  let good = 0;
  for (let i = 0; i < 1000; i++) {
    const stroke = strike('clear', { x: 0.5, y: 2.3, z: 5 }, createPlayer(0, 5), 1, 'singles', still, quality, seed);
    seed = stroke.seed;
    const { landing } = predictFlight(stroke.shuttle);
    if (landing!.z < 0 && isIn(landing!.x, landing!.z, 'singles')) good++;
  }
  return good / 1000;
}

test('good timing keeps clears in, bad timing risks them', () => {
  expect(qualityOf(8, 0.5)).toBe(1);
  expect(shareIn(1)).toBeGreaterThanOrEqual(0.98);
  const poor = shareIn(qualityOf(SWING_TICKS, 0.95));
  expect(poor).toBeGreaterThan(0.6);
  expect(poor).toBeLessThan(0.9);
});

test('the held direction aims, seen from either end', () => {
  for (const end of [1, -1] as const) {
    const p = createPlayer(0, 5 * end);
    const land = (moveX: number, moveZ: number) => strike('smash', { x: 0, y: 2.5, z: 5 * end }, p, end, 'singles', { moveX, moveZ }, 1, 3).landing;
    expect(land(1, 0).x).toBeGreaterThan(1.8);
    expect(land(-1, 0).x).toBeLessThan(-1.8);
    expect(Math.abs(land(0, -end).z)).toBeGreaterThan(Math.abs(land(0, end).z) + 1.5);
  }
});

test('clear in a jump at a high shuttle is a jump smash, a low one is not', () => {
  const p = { ...createPlayer(0, 5), y: 0.5, grounded: false };
  const at = (y: number) => strike('clear', { x: 0, y, z: 5 }, p, 1, 'singles', still, 1, 3);
  expect(at(2.9)).toMatchObject({ kind: 'smash', jump: true });
  expect(at(1.2)).toMatchObject({ kind: 'clear', jump: false });
});
