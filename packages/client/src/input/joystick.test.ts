import { expect, test } from 'vitest';
import { JOYSTICK_RADIUS as R, joystickVector, knobOffset } from './joystick.ts';

test.each([
  ['up', 0, -R, 0, 1],
  ['down', 0, R, 0, -1],
  ['left', -R, 0, -1, 0],
  ['right', R, 0, 1, 0],
])('%s', (_, dx, dy, right, forward) => {
  const v = joystickVector(dx, dy);
  expect(v.right).toBeCloseTo(right, 9);
  expect(v.forward).toBeCloseTo(forward, 9);
});

test('a resting thumb does nothing', () => {
  expect(joystickVector(0, 0)).toEqual({ right: 0, forward: 0 });
  expect(joystickVector(R * 0.08, R * 0.08)).toEqual({ right: 0, forward: 0 });
});

test('speed starts from zero at the edge of the dead zone and grows', () => {
  expect(joystickVector(R * 0.13, 0).right).toBeLessThan(0.02);
  expect(joystickVector(R * 0.56, 0).right).toBeCloseTo(0.5, 9);
});

test('far away is still full speed, never more', () => {
  const v = joystickVector(400, -900);
  expect(Math.hypot(v.right, v.forward)).toBeCloseTo(1, 9);
  const knob = knobOffset(400, -900);
  expect(Math.hypot(knob.x, knob.y)).toBeCloseTo(R, 9);
});
