import { BACKDROP } from '@racket/shared';
import { expect, test } from 'vitest';
import { BOATS, TRAFFIC_END, trafficPosition, VEHICLES } from './trafficPlan.ts';

const all = [...VEHICLES, ...BOATS];

test('ten cars, eight motorbikes and boats', () => {
  expect(VEHICLES.filter((v) => !v.kind.startsWith('bike'))).toHaveLength(10);
  expect(VEHICLES.filter((v) => v.kind.startsWith('bike'))).toHaveLength(8);
  expect(BOATS.length).toBeGreaterThanOrEqual(3);
  for (const v of VEHICLES) {
    expect(Math.abs(v.speed)).toBeGreaterThanOrEqual(7);
    expect(Math.abs(v.speed)).toBeLessThanOrEqual(12);
  }
});

test('nobody in a lane comes closer than 6 m during ten minutes', () => {
  const lanes = new Map(all.map((v) => [v.lane, all.filter((other) => other.lane === v.lane)]));
  for (let time = 0; time < 600; time += 0.5) {
    for (const [name, vehicles] of lanes) {
      const xs = vehicles.map((v) => trafficPosition(v, time).x).sort((a, b) => a - b);
      const gaps = xs.map((x, i) => (i ? x - xs[i - 1]! : x + TRAFFIC_END * 2 - xs.at(-1)!));
      expect(Math.min(...gaps), `${name} at ${time} s`).toBeGreaterThan(6);
    }
  }
});

test('positions depend only on time', () => {
  const first = all.map((v) => trafficPosition(v, 123.4));
  all.forEach((v) => trafficPosition(v, 999));
  expect(all.map((v) => trafficPosition(v, 123.4))).toEqual(first);
});

test('everyone drives on the right, on the road, and boats stay off the piers', () => {
  for (const v of VEHICLES) {
    const p = trafficPosition(v, 5);
    const road = BACKDROP.roads.find((r) => Math.abs(r.z - p.z) < r.depth / 2 - 1)!;
    expect(road).toBeDefined();
    expect(Math.sign(p.z - road.z)).toBe(Math.sign(v.speed));
  }
  for (const b of BOATS) {
    const { z } = trafficPosition(b, 5);
    expect(z + 3).toBeLessThan(BACKDROP.river.z + BACKDROP.river.depth / 2);
    expect(z - 3).toBeGreaterThan(BACKDROP.bridge.z + 5);
  }
});
