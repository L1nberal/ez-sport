import { expect, test } from 'vitest';
import { COURT, netTop } from './court.ts';
import { aimShot, type ShotKind, type Spot, shotFrom } from './shots.ts';
import { predictFlight } from './shuttle.ts';

const DEPTHS = [0.6, 2, 3.5, 5, 6.6];
const WIDTHS = [-2.8, -1.4, 0, 1.4, 2.8];
const TARGET: Record<ShotKind, number> = { clear: 5.9, drop: 1.5, smash: 4.6, drive: 4.6, shortServe: 2.35, longServe: 6.1 };
const HEIGHTS: Record<ShotKind, number[]> = {
  clear: [0.3, 0.9, 1.5, 2.1, 2.6],
  drop: [0.3, 0.9, 1.5, 2.1, 2.6],
  drive: [0.3, 0.7, 1.2, 1.7, 2.1],
  smash: [2.2, 2.4, 2.6, 2.9, 3.2],
  shortServe: [1.05],
  longServe: [1.05],
};
/** Seconds in the air: the calculations in 03-RESEARCH.md, a little wider for shots from right at the net. */
const TIMES: Record<ShotKind, [number, number]> = {
  clear: [1.1, 3.3],
  drop: [0.4, 1.5],
  smash: [0.1, 0.9],
  // From low at the net a drive has to go up first.
  drive: [0.15, 2.4],
  shortServe: [0.8, 1.2],
  longServe: [1.9, 2.6],
};

function fly(kind: ShotKind, from: Spot & { y: number }, target: Spot) {
  const shot = aimShot(kind, from, target);
  return { shot, flight: predictFlight({ ...from, vx: shot.vx, vy: shot.vy, vz: shot.vz }) };
}

test.each(Object.keys(TARGET) as ShotKind[])('%s: over the net and onto its target from everywhere', (kind) => {
  let pulled = 0;
  let count = 0;
  for (const end of [1, -1]) {
    for (const depth of kind.endsWith('Serve') ? [2.1, 3, 4] : DEPTHS) {
      for (const x of WIDTHS) {
        for (const y of HEIGHTS[kind]) {
          const target = { x: -x * 0.8, z: -TARGET[kind] * end };
          const { shot, flight } = fly(kind, { x, y, z: depth * end }, target);
          const where = `${kind} from ${x}/${y}/${depth * end}`;
          expect(flight.net, where).toBeNull();
          expect(Math.hypot(flight.landing!.x - shot.landing.x, flight.landing!.z - shot.landing.z), where).toBeLessThan(0.15);
          expect(Math.hypot(shot.vx, shot.vy, shot.vz), where).toBeLessThanOrEqual(75.001);
          expect(flight.time, where).toBeGreaterThan(TIMES[kind][0]);
          expect(flight.time, where).toBeLessThan(TIMES[kind][1]);
          count++;
          if (Math.hypot(shot.landing.x - target.x, shot.landing.z - target.z) > 0.15) pulled++;
        }
      }
    }
  }
  expect(pulled / count).toBeLessThanOrEqual(kind === 'smash' ? 0.1 : 0.02);
});

test('a smash from the back is down in less than 0.9 s', () => {
  for (const y of [2.4, 2.6, 3.1]) expect(fly('smash', { x: 0, y, z: 6.2 }, { x: 1, z: -4.6 }).flight.time).toBeLessThan(0.9);
});

test('a clear goes higher over the net than a drop', () => {
  const over = (kind: ShotKind) => {
    const { points } = fly(kind, { x: 0, y: 2.4, z: 5.5 }, { x: 0, z: -TARGET[kind] }).flight;
    return points.find((p) => p.z <= 0)!.y - netTop(0);
  };
  expect(over('clear')).toBeGreaterThan(1.3);
  expect(over('drop')).toBeLessThan(0.6);
});

test('a smash needs a high contact', () => {
  expect(shotFrom('smash', 2.19)).toBe('drive');
  expect(shotFrom('smash', 2.2)).toBe('smash');
  expect(shotFrom('drop', 0.4)).toBe('drop');
});

test('targets that make no sense still give a playable shot', () => {
  for (const target of [{ x: 0, z: 3 }, { x: 0, z: 0 }, { x: 40, z: -30 }, { x: Number.NaN, z: Number.NaN }]) {
    const shot = aimShot('clear', { x: 0, y: 1, z: 3 }, target);
    expect([shot.vx, shot.vy, shot.vz].every(Number.isFinite)).toBe(true);
    expect(shot.vz).toBeLessThan(0);
  }
});

test('aiming is quick', () => {
  const run = () => {
    const start = performance.now();
    for (let i = 0; i < 400; i++) aimShot(i % 2 ? 'clear' : 'drop', { x: 1, y: 0.4 + (i % 5) * 0.4, z: 1 + (i % 6) }, { x: -1, z: -COURT.back + 1 });
    return (performance.now() - start) / 400;
  };
  run();
  expect(Math.min(run(), run(), run())).toBeLessThan(0.5);
});
