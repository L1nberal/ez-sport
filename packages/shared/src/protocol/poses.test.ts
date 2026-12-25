import { expect, test } from 'vitest';
import { packPose, packPoses, type Pose, readPose, readPoses } from './poses.ts';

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
        near(readPose(packPose(pose))!, pose);
        near(readPoses(packPoses(7, [{ id: 9, pose }]))!.people[0]!.pose, pose);
      }
    }
  }
  near(readPose(packPose({ x: 0, z: 0, y: 0, facing: 0, grounded: true }))!, { x: 0, z: 0, y: 0, facing: 0, grounded: true });
});

test('a list keeps its order, tick and ids, at 11 bytes a person', () => {
  const pose = { x: 1, z: 2, y: 0, facing: 0, grounded: true };
  const people = [1, 300, 65535].map((id) => ({ id, pose: { ...pose, x: id / 1000 } }));
  const bytes = packPoses(4_000_000_000, people);
  expect(bytes.length).toBe(4 + 3 * 11);
  const back = readPoses(bytes)!;
  expect(back.tick).toBe(4_000_000_000);
  expect(back.people.map((p) => p.id)).toEqual([1, 300, 65535]);
  // Also as a part of something larger, as sockets hand it out.
  const larger = new Uint8Array(100);
  larger.set(bytes, 13);
  expect(readPoses(larger.subarray(13, 13 + bytes.length))).toEqual(back);
});

test('numbers that do not fit are limited, not wrapped', () => {
  const back = readPose(packPose({ x: 1e9, z: -1e9, y: -5, facing: 100, grounded: true }))!;
  expect(back).toMatchObject({ x: 327.67, z: -327.68, y: 0 });
  expect(back.facing).toBeCloseTo(Math.PI);
  expect(readPose(packPose({ x: NaN, z: 0, y: 0, facing: NaN, grounded: true }))).toMatchObject({ x: 0, facing: 0 });
});

test('anything else is refused', () => {
  const whole = packPoses(1, [{ id: 1, pose: { x: 0, z: 0, y: 0, facing: 0, grounded: true } }]);
  for (let cut = 1; cut < whole.length; cut++) if (cut !== 11) expect(readPoses(whole.subarray(0, whole.length - cut))).toBeNull();
  for (const length of [0, 8, 10, 1000]) expect(readPose(new Uint8Array(length))).toBeNull();
  for (let i = 0; i < 10_000; i++) {
    const bytes = Uint8Array.from({ length: Math.floor(Math.random() * 60) }, () => Math.random() * 256);
    const pose = readPose(bytes);
    if (pose) expect(Object.values(pose).every((v) => typeof v === 'boolean' || Number.isFinite(v))).toBe(true);
    readPoses(bytes);
  }
});
