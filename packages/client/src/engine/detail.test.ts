import { expect, test } from 'vitest';
import { DETAIL_LEVELS, DetailControl, detailLevels } from './detail.ts';

/** Plays for some seconds with frames as long as `cost` says for the level. Returns the levels it went through. */
function play(control: DetailControl, seconds: number, cost: (level: number) => number): number[] {
  const seen: number[] = [];
  for (let ms = 0; ms < seconds * 1000; ) {
    const frame = cost(control.level);
    ms += frame;
    if (control.frame(frame)) seen.push(control.level);
  }
  return seen;
}

test('always too slow: down to the lowest level, step by step', () => {
  const control = new DetailControl(5);
  expect(play(control, 60, (level) => 60 * 0.85 ** level)).toEqual([1, 2, 3, 4]);
  expect(play(control, 60, (level) => 60 * 0.85 ** level)).toEqual([]);
});

test('fast enough: nothing changes', () => {
  expect(play(new DetailControl(5), 600, () => 16.7)).toEqual([]);
  expect(play(new DetailControl(5), 600, () => 8.3)).toEqual([]);
  expect(play(new DetailControl(5), 600, () => 22)).toEqual([]);
});

test('slow only with everything on: settles instead of flipping', () => {
  const control = new DetailControl(5);
  const cost = (level: number) => (level === 0 ? 30 : 16.7);
  expect(play(control, 300, cost).length).toBeLessThanOrEqual(2);
  expect(control.level).toBe(1);
  // Over an hour it tries again less and less often.
  expect(play(control, 3600, cost).length).toBeLessThanOrEqual(8);
});

test('detail comes back when there is room again', () => {
  const control = new DetailControl(5);
  play(control, 30, (level) => 60 * 0.85 ** level);
  expect(control.level).toBe(4);
  play(control, 1200, () => 16.7);
  expect(control.level).toBe(0);
});

test('a screen that shows 30 pictures a second keeps full detail', () => {
  const control = new DetailControl(5);
  expect(play(control, 60, () => 33.3)).toEqual([1, 2, 0]);
  expect(play(control, 200, () => 33.3)).toEqual([]);
});

test('single slow frames, pauses and the start do not count', () => {
  const control = new DetailControl(5);
  let i = 0;
  expect(play(control, 60, () => (i++ % 5 === 0 ? 90 : 16.7))).toEqual([]);
  expect(control.frame(60_000)).toBe(false);
  expect(play(control, 30, () => 16.7)).toEqual([]);
  const fresh = new DetailControl(5);
  expect(play(fresh, 2.9, () => 80)).toEqual([]);
  play(fresh, 10, () => 16.7);
  fresh.reset();
  expect(play(fresh, 2.9, () => 80)).toEqual([]);
});

test('a pause keeps the level', () => {
  const control = new DetailControl(5);
  play(control, 6, (level) => (level === 0 ? 30 : 16.7));
  expect(control.level).toBe(1);
  control.reset();
  expect(control.level).toBe(1);
});

test('levels that change nothing on a screen are left out', () => {
  expect(detailLevels('phone', 3)).toEqual(DETAIL_LEVELS.phone);
  expect(detailLevels('high', 2)).toHaveLength(7);
  const simple = detailLevels('high', 1);
  expect(simple).toHaveLength(6); // 1.25 is no less than 1
  expect(new Set(simple.map((d) => JSON.stringify(d))).size).toBe(6);
  expect(simple.at(-1)!.pixelRatio).toBe(0.85);
});
