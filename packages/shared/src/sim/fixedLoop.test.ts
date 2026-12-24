import { expect, test } from 'vitest';
import { FixedLoop, TICK } from './fixedLoop.ts';

function run(fps: number, seconds: number, loop = new FixedLoop(), startMs = 5000) {
  let ticks = 0;
  const alphas: number[] = [];
  for (let i = 0; i <= fps * seconds; i++) {
    alphas.push(loop.advance(startMs + (i * 1000) / fps, () => ticks++));
  }
  return { ticks, alphas };
}

test.each([30, 60, 120, 144])('10 seconds at %i fps is 600 ticks', (fps) => {
  expect(Math.abs(run(fps, 10).ticks - 600)).toBeLessThanOrEqual(1);
});

test('a tick is one sixtieth of a second', () => {
  expect(TICK).toBe(1 / 60);
});

test('a long gap is cut to 6 ticks and the rest is forgotten', () => {
  const loop = new FixedLoop();
  let ticks = 0;
  const step = () => ticks++;
  loop.advance(0, step);
  loop.advance(12, step); // leave a remainder
  loop.advance(10_012, step);
  expect(ticks).toBeLessThanOrEqual(6);
  ticks = 0;
  loop.advance(10_012 + 1000 / 60, step);
  expect(ticks).toBeLessThanOrEqual(2);
});

test('after reset the next frame runs no ticks', () => {
  const loop = new FixedLoop();
  let ticks = 0;
  loop.advance(0, () => ticks++);
  loop.advance(15, () => ticks++);
  loop.reset();
  expect(loop.advance(60_000, () => ticks++)).toBe(0);
  expect(ticks).toBe(0);
});

test('the interpolation factor stays in [0, 1)', () => {
  for (const fps of [30, 60, 120, 144]) {
    for (const alpha of run(fps, 3).alphas) {
      expect(alpha).toBeGreaterThanOrEqual(0);
      expect(alpha).toBeLessThan(1);
    }
  }
});

test('time that goes backwards is ignored', () => {
  const loop = new FixedLoop();
  let ticks = 0;
  loop.advance(1000, () => ticks++);
  loop.advance(500, () => ticks++);
  expect(ticks).toBe(0);
});
