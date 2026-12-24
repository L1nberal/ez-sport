import { expect, test } from 'vitest';
import { TICK } from '../fixedLoop.ts';
import { netTop } from './court.ts';
import { predictFlight, type Shuttle, stepShuttle, TERMINAL_SPEED } from './shuttle.ts';

const speed = (s: Shuttle) => Math.hypot(s.vx, s.vy, s.vz);

test('it loses half its speed within 3.3 m', () => {
  let s: Shuttle = { x: 0, y: 5, z: 30, vx: 0, vy: 0, vz: -60 };
  while (speed(s) > 30) s = stepShuttle(s, TICK).shuttle;
  expect(30 - s.z).toBeGreaterThan(2.4);
  expect(30 - s.z).toBeLessThan(3.3 + 30 * TICK); // seen only once each tick
});

test('a long fall ends at a steady speed', () => {
  let s: Shuttle = { x: 0, y: 60, z: 3, vx: 0, vy: 0, vz: 0 };
  for (let i = 0; i < 300; i++) s = stepShuttle(s, TICK).shuttle;
  expect(speed(s)).toBeCloseTo(TERMINAL_SPEED, 1);
});

test('a clear rises over the net and drops steeply', () => {
  const { points, landing, time } = predictFlight({ x: 0, y: 2.3, z: 5.8, vx: 0, vy: 45, vz: -45 });
  expect(landing!.z).toBeLessThan(-5);
  expect(time).toBeGreaterThan(2);
  const above = points.filter((p) => p.y > 0 && p.y < 1);
  const [a, b] = [above[0]!, above.at(-1)!];
  expect((Math.atan2(a.y - b.y, Math.abs(b.z - a.z)) * 180) / Math.PI).toBeGreaterThan(75);
});

test('nothing gets through the net below the tape', () => {
  let tried = 0;
  for (const v of [20, 40, 75]) {
    for (let i = 0; i < 200; i++) {
      for (const from of [1, -1]) {
        // Straight at a point in the net, from a start spread over the whole half.
        const x = -2.9 + (5.8 * (i % 20)) / 19;
        const y = 0.05 + (netTop(x) - 0.4) * (Math.floor(i / 20) / 9);
        const start = { x: x * 0.3, y: 0.3 + (i % 7) * 0.35, z: (0.2 + (i % 11) * 0.13) * from };
        const [dx, dy, dz] = [x - start.x, y - start.y, -start.z];
        const share = v / Math.hypot(dx, dy, dz);
        const { points, net } = predictFlight({ ...start, vx: dx * share, vy: dy * share, vz: dz * share });
        if (!net) continue; // fell to the floor first
        tried++;
        expect(net.over).toBe(false);
        for (const p of points) expect(p.z * from).toBeGreaterThan(0);
      }
    }
  }
  expect(tried).toBeGreaterThan(900);
});

test('the net stops it at every offset within a step', () => {
  for (let i = 0; i < 200; i++) {
    const s: Shuttle = { x: 0.4, y: 1.2, z: 0.01 + i * 0.01, vx: 0, vy: 0, vz: -75 };
    expect(predictFlight(s).net, `from ${s.z}`).toMatchObject({ over: false });
  }
});

test('the tape lets it drop over', () => {
  const { net, landing } = predictFlight({ x: 0, y: 1.515, z: 0.3, vx: 0, vy: 0, vz: -20 });
  expect(net!.over).toBe(true);
  expect(landing!.z).toBeLessThan(0);
  expect(landing!.z).toBeGreaterThan(-1.98); // short of the service line
});

test('it flies free over the net and beside the posts', () => {
  expect(predictFlight({ x: 0, y: 1.8, z: 0.3, vx: 0, vy: 0, vz: -20 }).net).toBeNull();
  expect(predictFlight({ x: 3.4, y: 1, z: 0.3, vx: 0, vy: 0, vz: -20 }).net).toBeNull();
  expect(predictFlight({ x: 3.05, y: 1, z: 0.3, vx: 0, vy: 0, vz: -20 }).net).not.toBeNull();
});

test('it stops on the floor, where the line is judged', () => {
  let s: Shuttle = { x: 1, y: 0.2, z: -4, vx: 3, vy: -30, vz: -4 };
  const result = stepShuttle(s, TICK);
  expect(result.event).toMatchObject({ kind: 'floor', y: 0 });
  expect(result.event!.x).toBeCloseTo(1.02, 2);
  s = result.shuttle;
  expect(s.y).toBe(0);
  expect(speed(s)).toBe(0);
});

test('the prediction is exactly what then happens', () => {
  let s: Shuttle = { x: 1.2, y: 2.4, z: 5, vx: -4, vy: 9, vz: -31 };
  const { points, landing, time } = predictFlight(s);
  let ticks = 0;
  for (;;) {
    const next = stepShuttle(s, TICK);
    s = next.shuttle;
    expect(points[++ticks]).toEqual({ x: s.x, y: s.y, z: s.z });
    if (next.event?.kind === 'floor') break;
  }
  expect({ x: s.x, z: s.z }).toEqual(landing);
  expect(time).toBeGreaterThan((ticks - 1) * TICK);
  expect(time).toBeLessThanOrEqual(ticks * TICK);
});
