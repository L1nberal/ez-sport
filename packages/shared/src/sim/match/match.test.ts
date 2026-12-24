import { expect, test } from 'vitest';
import { DEFAULT_LOOK } from '../../profile/look.ts';
import type { End, Mode } from './court.ts';
import {
  createMatch,
  IDEAL_CHARGE,
  type MatchConfig,
  type MatchEvent,
  type MatchInput,
  type MatchState,
  NO_INPUT,
  receivingSeat,
  servingSeat,
  stepMatch,
} from './match.ts';
import { receiverOf, serverOf } from './rules.ts';
import { createLocalSession } from './session.ts';
import { predictFlight } from './shuttle.ts';

function config(mode: Mode = 'singles', seed = 1): MatchConfig {
  const seat = (side: 0 | 1, player: 0 | 1) => ({ side, player, name: `${side}${player}`, look: DEFAULT_LOOK, control: 'human' as const });
  return { mode, seed, seats: mode === 'singles' ? [seat(0, 0), seat(1, 0)] : [seat(0, 0), seat(0, 1), seat(1, 0), seat(1, 1)] };
}
type Play = (state: MatchState, seat: number) => MatchInput;
const nobody: Play = () => NO_INPUT;

/** Steps until `done`, collecting events. Fails if that never happens. */
function run(state: MatchState, play: Play, done: (s: MatchState, events: MatchEvent[]) => boolean, limit = 60 * 60 * 60) {
  const events: MatchEvent[] = [];
  for (let i = 0; i < limit; i++) {
    const next = stepMatch(state, state.config.seats.map((_, seat) => play(state, seat)));
    state = next.state;
    events.push(...next.events);
    if (done(state, events)) return { state, events };
  }
  throw new Error(`nothing after ${limit} ticks, phase ${state.phase}`);
}
const toServe = (state: MatchState, play: Play = nobody) => run(state, play, (s) => s.phase === 'serve').state;
const point = (events: MatchEvent[]) => events.find((e) => e.type === 'point');

/** Serves with a press of a given length. */
const serveFor =
  (ticks: number, shot: 'clear' | 'drop', aim = 0): Play =>
  (s, seat) =>
    s.phase === 'serve' && seat === servingSeat(s) && (s.charge?.ticks ?? 0) < ticks ? { ...NO_INPUT, shot } : { ...NO_INPUT, moveX: seat === servingSeat(s) ? aim : 0 };

/** Runs to the shuttle, hits it when it comes near and goes back to the middle. In doubles the nearer partner goes. */
const landings = new WeakMap<object, ReturnType<typeof predictFlight>['landing']>();
function landingOf(s: MatchState) {
  if (!landings.has(s.last!)) landings.set(s.last!, predictFlight(s.shuttle).landing);
  return landings.get(s.last!)!;
}
const chaser: Play = (s, seat) => {
  const me = s.config.seats[seat]!;
  const end: End = s.score.ends[me.side];
  if (s.phase === 'serve') return serveFor(IDEAL_CHARGE, me.side ? 'drop' : 'clear')(s, seat);
  if (s.phase !== 'rally' || !s.last) return NO_INPUT;
  const { x, z } = s.bodies[seat]!.move;
  const walk = (tx: number, tz: number) => {
    const [dx, dz] = [tx - x, tz - z];
    const pace = Math.min(1, Math.hypot(dx, dz) * 3) / Math.max(Math.hypot(dx, dz), 1e-6);
    return { moveX: dx * pace, moveZ: dz * pace };
  };
  if (s.last.side === me.side) return { ...NO_INPUT, ...walk(0, 3.6 * end) };
  const landing = landingOf(s);
  if (!landing || landing.z * end < 0) return NO_INPUT;
  const near = (i: number) => Math.hypot(s.bodies[i]!.move.x - landing.x, s.bodies[i]!.move.z - landing.z);
  const mates = s.config.seats.map((_, i) => i).filter((i) => s.config.seats[i]!.side === me.side);
  if (s.last.serve ? seat !== receivingSeat(s) : mates.some((i) => near(i) < near(seat))) return NO_INPUT;
  const close = Math.hypot(s.shuttle.x - x, s.shuttle.z - z) < 1.6 && s.shuttle.y < 3.2;
  const kinds = ['clear', 'drop', 'smash'] as const;
  return { ...NO_INPUT, ...walk(landing.x, landing.z + 0.3 * end), shot: close ? kinds[(s.hits + seat) % 3]! : null };
};

/** A rally in which side 0 has just hit a shuttle that flies as given. Everybody stands far aside. */
function flying(shuttle: { x: number; y: number; z: number; vx: number; vy: number; vz: number }, mode: Mode = 'singles'): MatchState {
  const s = toServe(createMatch(config(mode)));
  const bodies = s.bodies.map((b) => ({ ...b, move: { ...b.move, x: 3.9 } }));
  return { ...s, phase: 'rally', age: 0, bodies, shuttle, last: { side: 0, kind: 'clear', net: false, serve: false }, hits: 3 };
}

test.each([
  ['in', 0, { x: 0, y: 3, z: -1, vx: 0, vy: 0, vz: -8 }],
  ['out', 1, { x: 0, y: 3, z: -5, vx: 0, vy: 5, vz: -30 }],
  ['net', 1, { x: 0, y: 1, z: 2, vx: 0, vy: 0, vz: -20 }],
  ['net', 1, { x: 0, y: 1, z: 6, vx: 0, vy: 0, vz: -4 }],
] as const)('a shuttle that ends as "%s" gives the point to side %i', (reason, winner, shuttle) => {
  const { events, state } = run(flying(shuttle), nobody, (s) => s.phase === 'point');
  expect(point(events)).toEqual({ type: 'point', winner, reason });
  expect(state.score.points[winner]).toBe(1);
  expect(state.score.serving).toBe(winner);
});

test('a shuttle in the side strip is out in singles and in for doubles', () => {
  const shuttle = { x: 2.8, y: 3, z: -1, vx: 0, vy: 0, vz: -8 };
  expect(point(run(flying(shuttle), nobody, (s) => s.phase === 'point').events)).toMatchObject({ reason: 'out' });
  expect(point(run(flying(shuttle, 'doubles'), nobody, (s) => s.phase === 'point').events)).toMatchObject({ reason: 'in' });
});

test('a shuttle on the body is a fault of that player', () => {
  const s = flying({ x: 0, y: 1.6, z: -1, vx: 0, vy: 0, vz: -20 });
  const bodies = s.bodies.map((b, i) => (i === 1 ? { ...b, move: { ...b.move, x: 0, z: -3 } } : b));
  const { events } = run({ ...s, bodies }, nobody, (n) => n.phase === 'point');
  expect(point(events)).toEqual({ type: 'point', winner: 0, reason: 'body' });
});

test('the length of the press decides the serve', () => {
  const served = (ticks: number, shot: 'clear' | 'drop', aim = 0, mode: Mode = 'singles') =>
    point(run(createMatch(config(mode)), serveFor(ticks, shot, aim), (s) => s.phase === 'point').events);
  for (const mode of ['singles', 'doubles'] as const) {
    for (const aim of [-1, 0, 1]) {
      for (const off of [-8, 0, 8]) {
        expect(served(IDEAL_CHARGE + off, 'clear', aim, mode)).toMatchObject({ reason: 'in' });
        expect(served(IDEAL_CHARGE + off, 'drop', aim, mode)).toMatchObject({ reason: 'in' });
      }
    }
  }
  expect(served(2, 'drop')).toMatchObject({ reason: 'net' });
  expect(served(68, 'clear')).toMatchObject({ reason: 'serviceLong' });
  const all = [];
  for (let ticks = 1; ticks < 72; ticks++) for (const aim of [-1, 0, 1]) for (const shot of ['drop', 'clear'] as const) all.push((served(ticks, shot, aim) as { reason: string }).reason);
  expect(new Set(all)).toContain('serviceWide');
});

test('a serve that drops in front of the line is short', () => {
  const s = { ...flying({ x: 0.5, y: 2, z: -0.8, vx: 0, vy: 0, vz: -1 }), last: { side: 0, kind: 'shortServe', net: false, serve: true } as const };
  expect(point(run(s, nobody, (n) => n.phase === 'point').events)).toMatchObject({ winner: 1, reason: 'serviceShort' });
});

test('in doubles only the receiver can return the serve', () => {
  const s = toServe(createMatch(config('doubles')));
  const receiver = receivingSeat(s);
  const partner = s.config.seats.findIndex((seat, i) => i !== receiver && seat.side === s.config.seats[receiver]!.side);
  // The partner stands where the shuttle comes down and swings all the time.
  const play: Play = (n, seat) => (seat === partner && n.phase === 'rally' ? { ...NO_INPUT, shot: n.tick % 2 ? 'clear' : null } : serveFor(IDEAL_CHARGE, 'drop')(n, seat));
  const spot = run(s, serveFor(IDEAL_CHARGE, 'drop'), (n) => n.phase === 'rally').state;
  const { landing } = predictFlight(spot.shuttle);
  const bodies = spot.bodies.map((b, i) => (i === partner ? { ...b, move: { ...b.move, x: landing!.x + 0.6, z: landing!.z } } : { ...b, move: { ...b.move, x: b.move.x * 3 } }));
  const { events } = run({ ...spot, bodies }, play, (n) => n.phase === 'point');
  expect(events.filter((e) => e.type === 'hit')).toEqual([]);
});

test('one press is one swing, also with the button held or two buttons in turn', () => {
  let s = flying({ x: 0, y: 9, z: -4, vx: 0, vy: 0, vz: 0 });
  let swings = 0;
  for (let i = 0; i < 120; i++) {
    const before = s.bodies[1]!.swing;
    s = stepMatch(s, [NO_INPUT, { ...NO_INPUT, shot: i % 9 < 4 ? 'clear' : 'smash' }]).state;
    if (s.phase !== 'rally') break;
    if (!before && s.bodies[1]!.swing) swings++;
  }
  expect(swings).toBe(1);
});

test('without any input a match still ends', () => {
  for (const mode of ['singles', 'doubles'] as const) {
    const { state, events } = run(createMatch(config(mode)), nobody, (s) => s.phase === 'over');
    expect([...state.score.games].sort()).toEqual([0, 2]);
    expect(state.score.history.every((g) => g.includes(0) && g.includes(15))).toBe(true);
    expect(events.filter((e) => e.type === 'over')).toHaveLength(1);
    expect(events.filter((e) => e.type === 'ends')).toHaveLength(1);
  }
});

test.each(['singles', 'doubles'] as const)('%s: whole matches with rallies, played by the laws', { timeout: 30_000 }, (mode) => {
  for (let seed = 1; seed <= 6; seed++) {
    let previous = createMatch(config(mode, seed));
    const { state, events } = run(previous, chaser, (s) => {
      if (s.phase === 'serve' && previous.phase !== 'serve') {
        const turn = serverOf(s.score);
        for (const [seat, court] of [
          [servingSeat(s), turn.court],
          [receivingSeat(s), receiverOf(s.score).court],
        ] as const) {
          const { x, z } = s.bodies[seat]!.move;
          const end = s.score.ends[s.config.seats[seat]!.side];
          expect(z * end, 'stands on the own side').toBeGreaterThan(1.98);
          expect(x * end * (court === 'right' ? 1 : -1), 'stands in the service court').toBeGreaterThan(0.2);
        }
      }
      if (s.phase === 'rally') for (const [i, b] of s.bodies.entries()) if (b.move.z * s.score.ends[s.config.seats[i]!.side] < 0.4) throw new Error('over the net');
      previous = s;
      return s.phase === 'over';
    });
    expect(state.longestRally).toBeGreaterThan(5);
    // Nobody hits twice in a row, neither one player nor a pair.
    let side = -1;
    for (const e of events) {
      if (e.type === 'point') side = -1;
      if (e.type !== 'hit' && e.type !== 'serve') continue;
      expect(state.config.seats[e.seat]!.side).not.toBe(side);
      side = state.config.seats[e.seat]!.side;
    }
  }
});

test('the same seed and inputs give the same match, another seed does not', () => {
  const play = (seed: number) => {
    let s = createMatch(config('singles', seed));
    for (let i = 0; i < 20_000; i++) s = stepMatch(s, [chaser(s, 0), chaser(s, 1)]).state;
    return JSON.stringify(s);
  };
  const first = play(5);
  expect(play(5)).toBe(first);
  expect(play(6)).not.toBe(first);
});

test('broken input does no harm', () => {
  const s = toServe(createMatch(config()));
  const bad = { moveX: Number.NaN, moveZ: Infinity, jump: 'x', shot: 'kill' } as unknown as MatchInput;
  const { state } = stepMatch(s, [bad]);
  expect(state.phase).toBe('serve');
  expect(state.charge).toBeNull();
  expect(state.bodies.every((b) => Number.isFinite(b.move.x) && Number.isFinite(b.move.z))).toBe(true);
});

test('practice: shuttles keep coming, nobody counts', () => {
  const session = createLocalSession({ ...config(), seats: [config().seats[0]!], practice: true });
  let [feeds, hits] = [0, 0];
  for (let i = 0; i < 60 * 60; i++) {
    session.input(0, chaser(session.state, 0));
    for (const e of session.advance()) {
      if (e.type === 'feed') feeds++;
      if (e.type === 'hit') hits++;
      expect(e.type).not.toBe('point');
    }
  }
  expect(feeds).toBeGreaterThan(12);
  expect(hits / feeds).toBeGreaterThan(0.8);
  expect(session.state.score.points).toEqual([0, 0]);
});

test('a match is quick to calculate', () => {
  const start = performance.now();
  run(createMatch(config('singles', 3)), nobody, (s) => s.phase === 'over');
  expect(performance.now() - start).toBeLessThan(1500);
});
