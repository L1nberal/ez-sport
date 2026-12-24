import { expect, test } from 'vitest';
import { CAMPUS } from '../../campus/layout.ts';
import { FixedLoop, TICK } from '../fixedLoop.ts';
import { clearance, type World } from './collision.ts';
import { createPlayer, MATCH_ABILITY, stepPlayer, type MoveInput, type PlayerState } from './movement.ts';

const OPEN: World = { bounds: { minX: -1e4, maxX: 1e4, minZ: -1e4, maxZ: 1e4 }, colliders: [] };
const R = CAMPUS.player.radius;
const still: MoveInput = { moveX: 0, moveZ: 0, jump: false };
const speed = (p: PlayerState) => Math.hypot(p.vx, p.vz);

function run(state: PlayerState, input: MoveInput, seconds: number, world: World, each?: (p: PlayerState) => void) {
  for (let i = 0; i < Math.round(seconds / TICK); i++) {
    state = stepPlayer(state, input, world, TICK);
    each?.(state);
  }
  return state;
}

/** Small seeded generator so failures can be repeated. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function expectLegal(p: PlayerState) {
  const { bounds } = CAMPUS;
  if (
    clearance(p.x, p.z, CAMPUS) < R - 0.001 ||
    p.x < bounds.minX + R - 0.001 || p.x > bounds.maxX - R + 0.001 ||
    p.z < bounds.minZ + R - 0.001 || p.z > bounds.maxZ - R + 0.001
  ) {
    throw new Error(`Illegal position ${p.x}, ${p.z}`);
  }
}

test('reaches 9.2 m/s within 0.2 s and stops within 0.2 s', () => {
  const fast = run(createPlayer(0, 0), { moveX: 0, moveZ: -1, jump: false }, 0.2, OPEN);
  expect(speed(fast)).toBeCloseTo(9.2, 6);
  const halfway = run(createPlayer(0, 0), { moveX: 0, moveZ: -1, jump: false }, 0.05, OPEN);
  expect(speed(halfway)).toBeLessThan(9.2 / 2);
  expect(speed(run(fast, still, 0.2, OPEN))).toBe(0);
});

test('diagonal running is no faster than straight running', () => {
  const p = run(createPlayer(0, 0), { moveX: 1, moveZ: 1, jump: false }, 5, OPEN);
  expect(speed(p)).toBeCloseTo(9.2, 6);
});

test('a half-pushed joystick gives half speed', () => {
  const p = run(createPlayer(0, 0), { moveX: 0.5, moveZ: 0, jump: false }, 1, OPEN);
  expect(speed(p)).toBeCloseTo(4.6, 6);
});

test('distance does not depend on the display refresh rate', () => {
  const distance = (fps: number) => {
    const loop = new FixedLoop();
    let p = createPlayer(0, 0);
    for (let i = 0; i <= fps * 5; i++) {
      loop.advance((i * 1000) / fps, () => {
        p = stepPlayer(p, { moveX: 1, moveZ: 0, jump: false }, OPEN, TICK);
      });
    }
    return p.x;
  };
  const oneTick = 9.2 * TICK + 1e-9;
  expect(Math.abs(distance(30) - distance(60))).toBeLessThanOrEqual(oneTick);
  expect(Math.abs(distance(120) - distance(60))).toBeLessThanOrEqual(oneTick);
});

test('a jump peaks at 2 m, lands, and cannot be repeated in the air', () => {
  let p = stepPlayer(createPlayer(0, 0), { ...still, jump: true }, OPEN, TICK);
  let peak = 0;
  let airTicks = 0;
  while (!p.grounded && airTicks < 200) {
    peak = Math.max(peak, p.y);
    p = stepPlayer(p, { ...still, jump: airTicks < 30 }, OPEN, TICK);
    airTicks++;
  }
  expect(peak).toBeGreaterThan(1.9);
  expect(peak).toBeLessThan(2.1);
  expect(p).toMatchObject({ y: 0, vy: 0, grounded: true });
  expect(airTicks * TICK).toBeCloseTo((2 * 9.8) / 24, 1);
});

test('turning takes the shorter way and is not instant', () => {
  const start = { ...createPlayer(0, 0), facing: 3 };
  // atan2(-0.14, -0.99) is about -3: across the +-pi seam from 3.
  const next = stepPlayer(start, { moveX: -0.14, moveZ: -0.99, jump: false }, OPEN, TICK);
  expect(Math.abs(next.facing)).toBeGreaterThan(3);
  const quarter = stepPlayer(createPlayer(0, 0), { moveX: 1, moveZ: 0, jump: false }, OPEN, TICK);
  expect(Math.abs(quarter.facing - createPlayer(0, 0).facing)).toBeLessThanOrEqual(14 * TICK + 1e-9);
});

test('running diagonally into the east fence slides along it', () => {
  const p = run(createPlayer(38, 20), { moveX: 1, moveZ: -1, jump: false }, 2, CAMPUS, expectLegal);
  expect(p.x).toBeCloseTo(42 - 0.4 - R, 3);
  expect(20 - p.z).toBeGreaterThan(11);
});

test('the input state is never changed', () => {
  const frozen = Object.freeze(createPlayer(0, 16.5));
  expect(() => stepPlayer(frozen, { moveX: 1, moveZ: 0, jump: true }, CAMPUS, TICK)).not.toThrow();
  expect(frozen).toEqual(createPlayer(0, 16.5));
});

test('broken or oversized input is made safe', () => {
  const p = run(createPlayer(0, 0), { moveX: NaN, moveZ: Infinity, jump: false }, 1, OPEN);
  expect(p).toMatchObject({ x: 0, z: 0 });
  expect(speed(run(createPlayer(0, 0), { moveX: 900, moveZ: 0, jump: false }, 1, OPEN))).toBeCloseTo(9.2, 6);
});

test('a very large step cannot tunnel through a fence', () => {
  const start = { ...createPlayer(20, 34), vz: 9.2 };
  expect(stepPlayer(start, { moveX: 0, moveZ: 1, jump: false }, CAMPUS, 1).z).toBeLessThan(36);
});

test('20 random one-minute walks never enter a solid or leave the campus', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const random = seeded(seed);
    let p = createPlayer(CAMPUS.spawn.x, CAMPUS.spawn.z);
    let input = still;
    for (let i = 0; i < 3600; i++) {
      if (i % 40 === 0) {
        const angle = random() * Math.PI * 2;
        input = { moveX: Math.sin(angle), moveZ: Math.cos(angle), jump: random() < 0.3 };
      }
      p = stepPlayer(p, input, CAMPUS, TICK);
      expectLegal(p);
    }
  }
});

test('no solid object can be entered from any side, running or jumping', () => {
  let attempts = 0;
  for (const c of CAMPUS.colliders) {
    const cx = c.kind === 'circle' ? c.x : (c.minX + c.maxX) / 2;
    const cz = c.kind === 'circle' ? c.z : (c.minZ + c.maxZ) / 2;
    const hx = (c.kind === 'circle' ? c.r : (c.maxX - c.minX) / 2) + 2;
    const hz = (c.kind === 'circle' ? c.r : (c.maxZ - c.minZ) / 2) + 2;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const x = cx + Math.sin(a) * hx;
      const z = cz + Math.cos(a) * hz;
      const { bounds } = CAMPUS;
      if (clearance(x, z, CAMPUS) < R || x < bounds.minX + R || x > bounds.maxX - R || z < bounds.minZ + R || z > bounds.maxZ - R) continue;
      attempts++;
      const towards = { moveX: cx - x, moveZ: cz - z, jump: k % 2 === 0 };
      run(createPlayer(x, z), towards, 1.5, CAMPUS, expectLegal);
    }
  }
  expect(attempts).toBeGreaterThan(200);
});

test('the fence can only be passed at the gates', () => {
  for (let x = -41; x <= 41; x += 0.5) {
    for (const dir of [1, -1]) {
      const start = createPlayer(x, dir * 33);
      if (clearance(x, dir * 33, CAMPUS) < R) continue;
      const p = run(start, { moveX: 0, moveZ: dir, jump: true }, 1.5, CAMPUS);
      if (Math.abs(p.z) > 36) expect(Math.abs(p.x)).toBeLessThan(5);
    }
  }
  expect(run(createPlayer(0, 33), { moveX: 0, moveZ: 1, jump: false }, 1.5, CAMPUS).z).toBeCloseTo(38.7, 6);
});

test('in a match everybody runs and jumps less', () => {
  let p = createPlayer(0, 0);
  let highest = 0;
  for (let i = 0; i < 60; i++) {
    p = stepPlayer(p, { moveX: 1, moveZ: 0, jump: i === 0 }, OPEN, TICK, MATCH_ABILITY);
    highest = Math.max(highest, p.y);
  }
  expect(speed(p)).toBeCloseTo(5.2, 6);
  expect(highest).toBeCloseTo((5.4 * 5.4) / (2 * CAMPUS.player.gravity), 1);
});
