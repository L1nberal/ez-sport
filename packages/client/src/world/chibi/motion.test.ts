import { expect, test } from 'vitest';
import { type ChibiMotion, createMotion, pose, type Pose } from './motion.ts';
import { JOINT_NAMES } from './skeleton.ts';

const RUN: ChibiMotion = { speed: 9.2, height: 0, verticalSpeed: 0, grounded: true, turning: 1.5 };
const STAND: ChibiMotion = { ...RUN, speed: 0, turning: 0 };
const JUMP_SPEED = 9.8;
const GRAVITY = 22;

const numbers = (p: Pose) => [...JOINT_NAMES.flatMap((j) => [...(p.turns[j] ?? [0, 0, 0])]), p.lift, ...p.hips, p.tall];

/** Stands, runs, jumps while running, lands, turns and stops. */
function story(time: number): ChibiMotion {
  if (time < 1) return STAND;
  if (time < 2) return RUN;
  const t = time - 2;
  const height = JUMP_SPEED * t - (GRAVITY * t * t) / 2;
  if (height >= 0) return { ...RUN, height, verticalSpeed: JUMP_SPEED - GRAVITY * t, grounded: false };
  if (time < 3.6) return { ...RUN, turning: -8 };
  return STAND;
}

test('the pose after a second is the same at 30, 60 and 120 frames a second', () => {
  for (const motion of [STAND, RUN]) {
    const after = [30, 60, 120].map((rate) => {
      const state = createMotion(1);
      let last = pose(state, motion, 0);
      for (let i = 0; i < rate; i++) last = pose(state, motion, 1 / rate);
      return numbers(last);
    });
    for (const other of after.slice(1)) other.forEach((v, i) => expect(Math.abs(v - after[0]![i]!)).toBeLessThan(0.02));
  }
});

test('no joint jumps', () => {
  for (const seed of [0, 1, 2]) {
    const state = createMotion(seed);
    let before = pose(state, STAND, 0);
    for (let i = 1; i < 60 * 6; i++) {
      state.look = i % 200 < 100 ? 1 : 0;
      const now = pose(state, story(i / 60), 1 / 60);
      for (const joint of JOINT_NAMES) {
        const [a, b] = [before.turns[joint] ?? [0, 0, 0], now.turns[joint] ?? [0, 0, 0]];
        b.forEach((v, axis) => expect(Math.abs(v - a[axis]!), `${joint} ${axis} at frame ${i}`).toBeLessThan(0.35));
      }
      before = now;
    }
  }
});

test('everything stays finite after a long pause or odd numbers of frames', () => {
  const state = createMotion();
  for (const dt of [0, 0.1, 0, 1e-6, 0.1]) for (const v of numbers(pose(state, RUN, dt))) expect(Number.isFinite(v)).toBe(true);
});

test('landing bends the knees, and standing people straighten them again', () => {
  const state = createMotion();
  for (let i = 0; i < 20; i++) pose(state, { ...STAND, grounded: false, height: 1, verticalSpeed: -5 }, 1 / 60);
  let deepest = 0;
  let last = 0;
  for (let i = 0; i < 60; i++) {
    last = pose(state, STAND, 1 / 60).turns.kneeL![0];
    deepest = Math.max(deepest, last);
  }
  expect(deepest).toBeGreaterThan(0.6);
  expect(last).toBeLessThan(0.05);
});
