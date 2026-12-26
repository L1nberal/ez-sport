import { expect, test } from 'vitest';
import { packStep, packSteps, type Pose, readStep, readSteps } from './poses.ts';

const pack = (pose: Pose) => packStep({ pose, time: 5, rest: false });
const unpack = (bytes: Uint8Array) => readStep(bytes)?.pose ?? null;
const near = (got: Pose, want: Pose) => {
  for (const key of ['x', 'z', 'y'] as const) expect(Math.abs(got[key] - want[key])).toBeLessThanOrEqual(0.01);
  expect(Math.abs(got.facing - want.facing)).toBeLessThan(0.001);
  expect(got.grounded).toBe(want.grounded);
};

test('positions survive the way in every corner and high in the air', () => {
  for (const x of [-42, 42]) {
    for (const z of [-39.2, 39.2]) {
      for (const facing of [-3.14, 0, 1.234, Math.PI]) {
        const pose = { x, z, y: 3.1, facing, grounded: false };
        near(unpack(pack(pose))!, pose);
        near(readSteps(packSteps([{ id: 9, pose, time: 7, rest: false }]))![0]!.pose, pose);
      }
    }
  }
  near(unpack(pack({ x: 0, z: 0, y: 0, facing: 0, grounded: true }))!, { x: 0, z: 0, y: 0, facing: 0, grounded: true });
});

test('a list keeps its order, times and ids, at 13 bytes a person', () => {
  const pose = { x: 1, z: 2, y: 0, facing: 0, grounded: true };
  const people = [1, 300, 65535].map((id) => ({ id, pose: { ...pose, x: id / 1000 }, time: id, rest: id === 300 }));
  const bytes = packSteps(people);
  expect(bytes.length).toBe(3 * 13);
  const back = readSteps(bytes)!;
  expect(back.map((p) => p.id)).toEqual([1, 300, 65535]);
  expect(back.map((p) => p.time)).toEqual([1, 300, 65535]);
  expect(back.map((p) => p.rest)).toEqual([false, true, false]);
  expect(readStep(packStep({ pose, time: 65535.7, rest: true }))!.time).toBe(0); // starts again
  // Also as a part of something larger, as sockets hand it out.
  const larger = new Uint8Array(100);
  larger.set(bytes, 13);
  expect(readSteps(larger.subarray(13, 13 + bytes.length))).toEqual(back);
});

test('numbers that do not fit are limited, not wrapped', () => {
  const back = unpack(pack({ x: 1e9, z: -1e9, y: -5, facing: 100, grounded: true }))!;
  expect(back).toMatchObject({ x: 327.67, z: -327.68, y: 0 });
  expect(back.facing).toBeCloseTo(Math.PI);
  expect(unpack(pack({ x: NaN, z: 0, y: 0, facing: NaN, grounded: true }))).toMatchObject({ x: 0, facing: 0 });
});

test('anything else is refused', () => {
  const whole = packSteps([{ id: 1, pose: { x: 0, z: 0, y: 0, facing: 0, grounded: true }, time: 0, rest: false }]);
  for (let cut = 1; cut <= whole.length; cut++) expect(readSteps(whole.subarray(0, whole.length - cut))).toBeNull();
  for (const length of [0, 9, 10, 12, 1000]) expect(readStep(new Uint8Array(length))).toBeNull();
  for (let i = 0; i < 10_000; i++) {
    const bytes = Uint8Array.from({ length: Math.floor(Math.random() * 60) }, () => Math.random() * 256);
    const pose = unpack(bytes);
    if (pose) expect(Object.values(pose).every((v) => typeof v === 'boolean' || Number.isFinite(v))).toBe(true);
    readSteps(bytes);
  }
});
