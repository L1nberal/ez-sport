import { expect, test } from 'vitest';
import { firePhase } from './fire.ts';

test('three bursts every 40 seconds, the first after 8 seconds', () => {
  const bursts = (from: number, to: number) => {
    let count = 0;
    for (let t = from; t < to; t += 0.05) if (firePhase(t) > 0 && firePhase(t - 0.05) === 0) count++;
    return count;
  };
  expect(bursts(0, 7.9)).toBe(0);
  expect(bursts(0, 40)).toBe(3);
  expect(bursts(40, 80)).toBe(3);
  expect(firePhase(9.2)).toBe(1);
  expect(firePhase(11)).toBe(0);
  expect(firePhase(30)).toBe(0);
});
