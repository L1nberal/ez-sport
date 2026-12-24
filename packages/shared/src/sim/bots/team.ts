import { MATCH_ABILITY } from '../movement/movement.ts';
import { TICK } from '../fixedLoop.ts';
import { type End, isIn } from '../match/court.ts';
import { type MatchState, receivingSeat } from '../match/match.ts';
import type { Side } from '../match/rules.ts';
import { predictFlight } from '../match/shuttle.ts';
import { REACH, REACH_TOP } from '../match/swing.ts';

interface Spot {
  readonly x: number;
  readonly z: number;
}
/** Who does what until the next hit. Both partners work it out for themselves and come to the same answer. */
export interface TeamPlan {
  /** The hit it belongs to: number and side. */
  readonly key: string;
  /** The seat that plays the shuttle; null while it flies away. */
  readonly owner: number | null;
  /** The owner did not go for it, and the partner has taken over. */
  readonly taken: boolean;
  /** Where everybody stands who does not play it, by seat. */
  readonly places: Readonly<Record<number, Spot>>;
  /** Where the shuttle can be met, and when. */
  readonly meet: Spot;
  readonly start: number;
  readonly due: number;
  /** Where the owner was at the beginning. */
  readonly from: Spot;
  /** Ticks since each person of the side last moved. */
  readonly idle: Readonly<Record<number, number>>;
}

/** How far the one behind stands from the middle. */
const ASIDE = 0.75;
/** Between two who are equally near, within this distance, the person plays it, or else the one with the forehand. */
const EQUAL = 0.7;
/** So much of the time may pass before a person must be on the way. */
const PATIENCE = 0.6;
/** Nobody is expected to run before this many ticks. */
const REACTION = 36;
/** After so many ticks without a step a person counts as away from the keys. */
const ABSENT = 180;
const FRONT = 1.9;
const BACK = 4.9;
const BESIDE = { x: 1.5, z: 3.5 };
/** The partner keeps out of the way by this much. */
const ROOM = 1.7;

const apart = (a: Spot, b: Spot) => Math.sqrt((a.x - b.x) ** 2 + (a.z - b.z) ** 2);

export function planTeam(state: MatchState, side: Side, before: TeamPlan | null): TeamPlan {
  const { config, last, bodies } = state;
  const seats = config.seats.flatMap((s, i) => (s.side === side ? [i] : []));
  const end: End = state.score.ends[side];
  const at = (seat: number): Spot => bodies[seat]!.move;
  const human = (seat: number) => config.seats[seat]!.control === 'human';

  const idle: Record<number, number> = {};
  for (const seat of seats) {
    const { vx, vz } = bodies[seat]!.move;
    idle[seat] = human(seat) && Math.abs(vx) + Math.abs(vz) < 0.2 && !bodies[seat]!.swing ? (before?.idle[seat] ?? 0) + 1 : 0;
  }
  const absent = (seat: number) => human(seat) && idle[seat]! > ABSENT;

  const key = `${state.hits} ${last?.side ?? '-'}`;
  if (before?.key === key) {
    const { owner } = before;
    if (owner === null || before.taken || !human(owner) || bodies[owner]!.swing) return { ...before, idle };
    const gone = (state.tick - before.start) / Math.max(1, before.due - before.start);
    const me = at(owner);
    const { points, landing } = predictFlight(state.shuttle);
    // Standing still is fine for a shuttle that comes by, and right for one that will be out.
    const leftAlone = landing !== null && !isIn(landing.x, landing.z, config.mode);
    const comes = points.some((p) => p.y < REACH_TOP && p.z * end > 0 && apart(p, me) < REACH * 0.9);
    const waits = gone > PATIENCE && state.tick - before.start > REACTION && idle[owner]! > 0 && apart(me, before.from) < 0.3 && !comes && !leftAlone;
    if (!waits && !absent(owner)) return { ...before, idle };
    const partner = seats.find((s) => s !== owner)!;
    return { ...before, idle, owner: partner, taken: true };
  }

  const [a, b] = seats as [number, number];
  if (!last || last.side === side) {
    // An own smash or drop is followed up in front and behind; after a high shot both guard a half.
    const attack = last?.kind === 'smash' || last?.kind === 'drop' || last?.kind === 'drive' || last?.kind === 'shortServe';
    const places: Record<number, Spot> = {};
    if (attack) {
      const front = Math.abs(at(a).z) <= Math.abs(at(b).z) ? a : b;
      // Not in one line, so that the one behind sees past the other, and so does the camera.
      const toSide = at(front === a ? b : a).x >= at(front).x ? ASIDE : -ASIDE;
      for (const seat of seats) places[seat] = seat === front ? { x: -toSide * 0.6, z: end * FRONT } : { x: toSide, z: end * BACK };
    } else {
      const right = at(a).x >= at(b).x ? a : b;
      for (const seat of seats) places[seat] = { x: seat === right ? BESIDE.x : -BESIDE.x, z: end * BESIDE.z };
    }
    return { key, owner: null, taken: false, places, meet: { x: 0, z: 0 }, start: state.tick, due: state.tick, from: { x: 0, z: 0 }, idle };
  }

  // The last moment at a good height, on the own half.
  const { points } = predictFlight(state.shuttle);
  let due = points.length - 1;
  while (due > 1 && points[due]!.y < 1.5) due--;
  if (points[due]!.z * end < 0.3) due = Math.max(0, points.findIndex((p) => p.z * end >= 0.3));
  const meet = { x: points[due]!.x, z: points[due]!.z };

  let owner: number;
  if (last.serve) owner = receivingSeat(state);
  else {
    const [da, db] = [apart(at(a), meet), apart(at(b), meet)];
    if (absent(a) !== absent(b)) owner = absent(a) ? b : a;
    else if (Math.abs(da - db) > EQUAL) owner = da < db ? a : b;
    else if (human(a) !== human(b)) owner = human(a) ? a : b;
    else {
      // On the right of the body, as seen towards the net.
      const forehand = (seat: number) => (meet.x - at(seat).x) * end > 0;
      owner = forehand(a) !== forehand(b) ? (forehand(a) ? a : b) : da <= db ? a : b;
    }
  }
  const places: Record<number, Spot> = {};
  for (const seat of seats) {
    const own = before?.places[seat] ?? at(seat);
    places[seat] = apart(own, meet) >= ROOM ? own : { x: meet.x > 0 ? -BESIDE.x : BESIDE.x, z: end * (Math.abs(meet.z) > 3.4 ? 2.6 : 4.4) };
  }
  return { key, owner, taken: false, places, meet, start: state.tick, due: state.tick + due, from: { x: at(owner).x, z: at(owner).z }, idle };
}

/** A push away from a partner who comes too close, in shares of full speed. */
export function giveWay(me: Spot, partner: Spot): Spot {
  const away = apart(me, partner);
  if (away >= 1.3) return { x: 0, z: 0 };
  const push = (1.3 - away) / 0.5;
  const share = away < 0.01 ? 0 : push / away;
  return away < 0.01 ? { x: push, z: 0 } : { x: (me.x - partner.x) * share, z: (me.z - partner.z) * share };
}

/** Whether somebody at `me` could be at `meet` in time. */
export const canReach = (me: Spot, meet: Spot, ticks: number): boolean => (apart(me, meet) - REACH) / MATCH_ABILITY.runSpeed <= ticks * TICK;
