import { MOOD_IDS, nextMood } from '@racket/shared';
import { describe, expect, it } from 'vitest';
import { blendMood, MOODS } from './mood.ts';

const pairs = [['day', 'sunset'], ['sunset', 'night'], ['night', 'day']] as const;

describe('moods', () => {
  it('go round: day, sunset, night', () => {
    expect(MOOD_IDS.map(nextMood)).toEqual(['sunset', 'night', 'day']);
  });

  it.each(pairs)('%s and %s differ in sky, light, sun and lamps', (a, b) => {
    const [x, y] = [MOODS[a], MOODS[b]];
    for (const key of ['skyTop', 'haze', 'sunColor'] as const) expect(x[key].getHex()).not.toBe(y[key].getHex());
    expect(x.sunDirection.angleTo(y.sunDirection)).toBeGreaterThan(0.5);
    expect(Math.abs(x.lamps - y.lamps)).toBeGreaterThan(0.3);
  });

  it.each(MOOD_IDS)('%s has a sun or moon high enough for short shadows', (id) => {
    expect(MOODS[id].sunDirection.length()).toBeCloseTo(1, 6);
    expect(MOODS[id].sunDirection.y).toBeGreaterThan(0.15);
  });
});

describe('blendMood', () => {
  it.each(pairs)('starts at %s and ends at %s', (a, b) => {
    expect(blendMood(MOODS[a], MOODS[b], 0)).toEqual(MOODS[a]);
    expect(blendMood(MOODS[a], MOODS[b], 1)).toEqual(MOODS[b]);
  });

  it.each(pairs)('keeps the sun above the horizon from %s to %s', (a, b) => {
    for (let t = 0; t <= 1; t += 0.05) {
      const { sunDirection } = blendMood(MOODS[a], MOODS[b], t);
      expect(Math.abs(sunDirection.length() - 1)).toBeLessThan(1e-6);
      expect(sunDirection.y).toBeGreaterThan(0.15);
    }
  });

  it('leaves the moods themselves alone', () => {
    const before = MOODS.day.skyTop.getHex();
    blendMood(MOODS.day, MOODS.night, 0.5).skyTop.set(0xff0000);
    expect(MOODS.day.skyTop.getHex()).toBe(before);
  });
});
