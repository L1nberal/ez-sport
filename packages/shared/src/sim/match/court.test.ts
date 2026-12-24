import { expect, test } from 'vitest';
import { COURT, isIn, netTop, serviceCourt, type End, type Mode } from './court.ts';

const MODES: Mode[] = ['singles', 'doubles'];

test('the measures of the BWF court diagram', () => {
  // Outer lines, gaps and inner lines of the diagram, added up.
  expect(COURT.length / 2).toBeCloseTo(1.98 + 0.04 + 3.88 + 0.04 + 0.72 + 0.04, 9);
  expect(COURT.halfWidth.doubles * 2).toBeCloseTo(4 * 0.04 + 2 * 0.42 + 2 * 2.53 + 0.04, 9);
  expect((COURT.halfWidth.doubles - COURT.halfWidth.singles) * 2).toBeCloseTo(0.92, 9);
  expect(COURT.longService.doubles).toBeCloseTo(6.7 - 0.76, 9);
});

test.each(MODES)('%s: a shuttle on the line is in, one beside it is out', (mode) => {
  const w = COURT.halfWidth[mode];
  for (const s of [1, -1]) {
    for (const [x, z] of [[w * s, 3], [1, 6.7 * s], [w * s, 6.7 * s]] as const) {
      expect(isIn(x, z, mode)).toBe(true);
      expect(isIn(x + Math.sign(x) * 0.004, z + Math.sign(z) * 0.004, mode)).toBe(true);
    }
    expect(isIn((w + 0.006) * s, 3, mode)).toBe(false);
    expect(isIn(1, 6.706 * s, mode)).toBe(false);
  }
});

test('the side lines depend on the mode', () => {
  expect(isIn(2.8, 1, 'doubles')).toBe(true);
  expect(isIn(2.8, 1, 'singles')).toBe(false);
});

test.each(MODES)('%s: every line of the service courts belongs to them', (mode) => {
  const far = mode === 'singles' ? 6.7 : 5.94;
  const w = mode === 'singles' ? 2.59 : 3.05;
  for (const end of [1, -1] as End[]) {
    for (const side of ['right', 'left'] as const) {
      // Right is +x for a player at +z, who looks towards -z.
      const s = side === 'right' ? end : -end;
      const court = serviceCourt(end, side, mode);
      const has = (x: number, z: number) => isIn(x * s, z * end, court);
      for (const [x, z] of [[-0.02, 4], [w, 4], [1, 1.98], [1, far]] as const) expect(has(x, z)).toBe(true);
      for (const [x, z] of [[-0.024, 4], [w + 0.004, 4], [1, 1.976], [1, far + 0.004]] as const) expect(has(x, z)).toBe(true);
      for (const [x, z] of [[-0.026, 4], [w + 0.006, 4], [1, 1.974], [1, far + 0.006]] as const) expect(has(x, z)).toBe(false);
    }
  }
});

test('courts with the same name are diagonally opposite', () => {
  const near = serviceCourt(1, 'right', 'doubles');
  const far = serviceCourt(-1, 'right', 'doubles');
  expect(near.minX + near.maxX).toBeCloseTo(-(far.minX + far.maxX), 9);
  expect(near.minZ).toBeGreaterThan(0);
  expect(far.maxZ).toBeLessThan(0);
});

test('the net hangs a little in the middle', () => {
  expect(netTop(0)).toBe(1.524);
  expect(netTop(3.05)).toBeCloseTo(1.55, 9);
  expect(netTop(-3.05)).toBeCloseTo(1.55, 9);
  expect(netTop(9)).toBeCloseTo(1.55, 9);
  expect(netTop(1.5)).toBeGreaterThan(1.524);
});
