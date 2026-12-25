import { expect, test } from 'vitest';
import { CUES, LOOPS, makeRoom, makeSound, RATE } from './synth.ts';

const peak = (s: Float32Array) => s.reduce((most, v) => Math.max(most, Math.abs(v)), 0);
const power = (s: Float32Array) => Math.sqrt(s.reduce((sum, v) => sum + v * v, 0) / s.length);

test.each(CUES)('%s is heard, does not crackle and ends in silence', (name) => {
  const samples = makeSound(name);
  expect(samples.every(Number.isFinite)).toBe(true);
  expect(peak(samples)).toBeGreaterThan(0.5);
  expect(peak(samples)).toBeLessThanOrEqual(0.901);
  expect(samples[0]).toBeCloseTo(0);
  expect(Math.abs(samples.at(-1)!)).toBeLessThan(0.001);
  // It is over when the buffer ends, not cut off.
  expect(power(samples.slice(-Math.round(0.02 * RATE)))).toBeLessThan(0.05);
});

test.each(LOOPS)('%s goes round without a click', (name) => {
  const samples = makeSound(name);
  expect(samples.every(Number.isFinite)).toBe(true);
  let step = 0;
  for (let i = 1; i < samples.length; i++) step = Math.max(step, Math.abs(samples[i]! - samples[i - 1]!));
  expect(Math.abs(samples[0]! - samples.at(-1)!)).toBeLessThanOrEqual(step);
});

test('sounds are the same on every visit', () => {
  expect(makeSound('applause')).toEqual(makeSound('applause'));
});

test('a smash is heavier than a drop shot', () => {
  const energy = (s: Float32Array) => s.reduce((sum, v) => sum + v * v, 0);
  expect(energy(makeSound('smash'))).toBeGreaterThan(energy(makeSound('drop')) * 2);
});

test('the room dies away', () => {
  for (const side of makeRoom()) expect(power(side.slice(-1000))).toBeLessThan(power(side.slice(0, 3000)) * 0.05);
});
