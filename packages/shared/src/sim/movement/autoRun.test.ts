import { expect, test } from 'vitest';
import { CAMPUS } from '../../campus/layout.ts';
import { abilityWith } from '../../campus/snacks.ts';
import { TICK } from '../fixedLoop.ts';
import { AutoRun, type AutoRunStatus } from './autoRun.ts';
import { clearance } from './collision.ts';
import { CAMPUS_ABILITY, createPlayer, stepPlayer, type MoveInput, type PlayerState } from './movement.ts';
import { NavGrid } from './pathfinding.ts';

const nav = new NavGrid(CAMPUS, CAMPUS.player.radius);
const still: MoveInput = { moveX: 0, moveZ: 0, jump: false };

function go(from: { x: number; z: number }, target: { x: number; z: number }, each?: (p: PlayerState) => void, ability = CAMPUS_ABILITY) {
  const run = new AutoRun(nav);
  let p = createPlayer(from.x, from.z);
  let status: AutoRunStatus = 'running';
  let seconds = 0;
  run.start(target, p);
  while (status === 'running' && seconds < 30) {
    const out = run.update(p, still, TICK);
    status = out.status;
    p = stepPlayer(p, { moveX: out.moveX, moveZ: out.moveZ, jump: false }, CAMPUS, TICK, ability);
    each?.(p);
    seconds += TICK;
  }
  return { p, status, seconds };
}

const places = [{ id: 'spawn', ...CAMPUS.spawn }, ...CAMPUS.zones];
const pairs = places.flatMap((a) => places.filter((b) => b !== a).map((b) => [a.id, b.id, a, b] as const));

test('there are 30 pairs of places', () => expect(pairs).toHaveLength(30));

test.each(pairs)('runs from %s to %s', (_a, _b, from, to) => {
  const { p, status } = go(from, to);
  expect(status).toBe('arrived');
  expect(Math.hypot(p.x - to.x, p.z - to.z)).toBeLessThan(0.6);
});

test('with fish balls every run still arrives, and nobody ends up in a solid', () => {
  const fast = abilityWith({ fishball: 1, drinks: 0 });
  let top = 0;
  for (const [a, b, from, to] of pairs) {
    const { p, status } = go(from, to, (q) => {
      top = Math.max(top, Math.hypot(q.vx, q.vz));
      expect(clearance(q.x, q.z, CAMPUS)).toBeGreaterThan(CAMPUS.player.radius - 0.001);
    }, fast);
    expect(status, `${a} to ${b}`).toBe('arrived');
    expect(Math.hypot(p.x - to.x, p.z - to.z)).toBeLessThan(0.8);
  }
  expect(top).toBeCloseTo(12.42, 1);
});

test('the run north never touches the fountain', () => {
  const fountain = CAMPUS.fountain;
  go(CAMPUS.spawn, CAMPUS.zones[0]!, (p) => {
    expect(Math.hypot(p.x - fountain.x, p.z - fountain.z)).toBeGreaterThan(fountain.radius + CAMPUS.player.radius);
  });
});

test('starting pressed against a wall still works', () => {
  const start = { x: 41.1, z: 0 };
  expect(clearance(start.x, start.z, CAMPUS)).toBeCloseTo(CAMPUS.player.radius, 6);
  expect(go(start, CAMPUS.spawn).status).toBe('arrived');
});

test('300 runs between scattered places all arrive', () => {
  // Low-discrepancy points: spread evenly over the campus and the same every time.
  const point = (i: number) => ({
    x: -41.5 + 83 * ((i * 0.7548776662) % 1),
    z: -38.7 + 77.4 * ((i * 0.5698402909) % 1),
  });
  const failures: string[] = [];
  let from: { x: number; z: number } = CAMPUS.spawn;
  for (let i = 1; i <= 300; i++) {
    const { p, status, seconds } = go(from, point(i));
    if (status !== 'arrived') failures.push(`${JSON.stringify(from)} -> ${JSON.stringify(point(i))}: ${status} after ${seconds}`);
    from = { x: p.x, z: p.z };
  }
  expect(failures).toEqual([]);
});

test('the run slows down before it stops', () => {
  const speeds: number[] = [];
  go(CAMPUS.spawn, { x: 0, z: 30 }, (p) => speeds.push(Math.hypot(p.vx, p.vz)));
  expect(Math.max(...speeds)).toBeCloseTo(9.2, 3);
  expect(speeds.at(-1)!).toBeLessThan(3);
});

test.each([
  ['a movement key', { moveX: 0.3, moveZ: 0, jump: false }],
  ['a jump', { moveX: 0, moveZ: 0, jump: true }],
])('%s cancels on the same tick', (_name, input) => {
  const run = new AutoRun(nav);
  const p = createPlayer(CAMPUS.spawn.x, CAMPUS.spawn.z);
  run.start({ x: 0, z: 30 }, p);
  expect(run.update(p, still, TICK).status).toBe('running');
  expect(run.update(p, input, TICK)).toEqual({ moveX: 0, moveZ: 0, status: 'cancelled' });
  expect(run.active).toBe(false);
  expect(run.update(p, still, TICK).status).toBe('idle');
});

test('a player who cannot move gives up after 1.5 s', () => {
  const run = new AutoRun(nav);
  const p = createPlayer(CAMPUS.spawn.x, CAMPUS.spawn.z);
  run.start({ x: 0, z: 30 }, p);
  let ticks = 0;
  while (run.update(p, still, TICK).status === 'running' && ticks < 1000) ticks++;
  expect(ticks * TICK).toBeGreaterThan(1.4);
  expect(ticks * TICK).toBeLessThan(1.6);
  expect(run.active).toBe(false);
});

test('a run that creeps forward still ends after 20 s', () => {
  const run = new AutoRun(nav);
  run.start({ x: 0, z: 34 }, createPlayer(0, 17));
  let status: AutoRunStatus = 'running';
  let ticks = 0;
  while (status === 'running' && ticks < 5000) {
    status = run.update(createPlayer(0, 17 + ticks * 0.005), still, TICK).status;
    ticks++;
  }
  expect(status).toBe('blocked');
  expect(ticks * TICK).toBeCloseTo(20, 0);
});

test('starting again replaces the old target, and cancel stops quietly', () => {
  const run = new AutoRun(nav);
  const p = createPlayer(CAMPUS.spawn.x, CAMPUS.spawn.z);
  run.start({ x: 0, z: 30 }, p);
  run.start({ x: 10, z: 25 }, p);
  expect(run.path.at(-1)).toEqual({ x: 10, z: 25 });
  run.cancel();
  expect(run.update(p, still, TICK)).toEqual({ moveX: 0, moveZ: 0, status: 'idle' });
});
