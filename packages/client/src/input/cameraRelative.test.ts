import { expect, test } from 'vitest';
import { cameraRelative } from './cameraRelative.ts';

const KEYS = { W: [0, 1], S: [0, -1], A: [-1, 0], D: [1, 0] } as const;
const N = [0, -1] as const;
const S = [0, 1] as const;
const W = [-1, 0] as const;
const E = [1, 0] as const;

// Yaw turns the camera to the left (counter-clockwise from above).
const EXPECTED = {
  0: { W: N, S: S, A: W, D: E },
  90: { W: W, S: E, A: S, D: N },
  180: { W: S, S: N, A: E, D: W },
  270: { W: E, S: W, A: N, D: S },
} as const;

for (const [degrees, directions] of Object.entries(EXPECTED)) {
  test.each(Object.entries(directions))(`yaw ${degrees}: %s`, (key, [x, z]) => {
    const [right, forward] = KEYS[key as keyof typeof KEYS];
    const world = cameraRelative(right, forward, (Number(degrees) * Math.PI) / 180);
    expect(world.x).toBeCloseTo(x, 9);
    expect(world.z).toBeCloseTo(z, 9);
  });
}
