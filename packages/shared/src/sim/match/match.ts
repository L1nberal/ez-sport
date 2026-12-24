import type { Look } from '../../profile/look.ts';
import { TICK } from '../fixedLoop.ts';
import type { World } from '../movement/collision.ts';
import { createPlayer, MATCH_ABILITY, type PlayerState, stepPlayer } from '../movement/movement.ts';
import { COURT, type End, isIn, type Mode, serviceCourt } from './court.ts';
import { draw } from './random.ts';
import { awardRally, newScore, receiverOf, RULES_3X15, type RuleSet, type Score, type Side, serverOf, type Turn } from './rules.ts';
import { aimShot, type ShotKind } from './shots.ts';
import { type Shuttle, stepShuttle } from './shuttle.ts';
import { type Button, contactOf, HIT_REST, MISS_REST, type Place, qualityOf, stretch, strike, type Swing, SWING_TICKS } from './swing.ts';

export type BotLevel = 'easy' | 'medium' | 'hard';
export interface Seat {
  readonly side: Side;
  /** 0, or 1 for the partner in doubles. */
  readonly player: 0 | 1;
  readonly name: string;
  readonly look: Look;
  readonly control: 'human' | BotLevel;
}
export interface MatchConfig {
  readonly mode: Mode;
  /** In practice one seat; otherwise one or two for each side. */
  readonly seats: readonly Seat[];
  readonly seed: number;
  readonly rules?: RuleSet;
  /** Shuttles keep coming and nobody counts. With 'still' none comes yet. */
  readonly practice?: boolean | 'still';
}

/** All a player can ask for. Directions are in the world; `shot` stays set while the button is down. */
export interface MatchInput {
  readonly moveX: number;
  readonly moveZ: number;
  readonly jump: boolean;
  readonly shot: Button | null;
}
export const NO_INPUT: MatchInput = { moveX: 0, moveZ: 0, jump: false, shot: null };

export type Phase = 'ready' | 'serve' | 'rally' | 'point' | 'change' | 'over';
export type Reason = 'in' | 'out' | 'net' | 'body' | 'serviceShort' | 'serviceLong' | 'serviceWide';

export interface Body {
  readonly move: PlayerState;
  readonly swing: Swing | null;
  /** Ticks until the next swing can start. */
  readonly rest: number;
  /** The button is still down since it last did something. */
  readonly held: boolean;
}

export interface MatchState {
  readonly config: MatchConfig;
  readonly tick: number;
  readonly phase: Phase;
  /** Ticks since the phase began. */
  readonly age: number;
  readonly score: Score;
  readonly bodies: readonly Body[];
  readonly shuttle: Shuttle;
  /** The last hit: whose, and what the shuttle has met since. */
  readonly last: { readonly side: Side; readonly kind: ShotKind; readonly net: boolean; readonly serve: boolean } | null;
  /** The serve while its button is held. */
  readonly charge: { readonly button: Button; readonly ticks: number } | null;
  /** Hits in this rally, and records of the match. */
  readonly hits: number;
  readonly longestRally: number;
  /** Metres per second at the racket. */
  readonly fastestSmash: Pair;
  readonly point: { readonly winner: Side; readonly reason: Reason } | null;
  readonly seed: number;
}
type Pair = readonly [number, number];

export type MatchEvent =
  | { readonly type: 'serve'; readonly seat: number; readonly kind: ShotKind; readonly at: Place }
  | {
      readonly type: 'hit';
      readonly seat: number;
      readonly kind: ShotKind;
      readonly jump: boolean;
      readonly quality: number;
      readonly speed: number;
      readonly at: Place;
      readonly landing: { readonly x: number; readonly z: number };
    }
  | { readonly type: 'feed' }
  | { readonly type: 'net'; readonly at: Place; readonly over: boolean }
  | { readonly type: 'floor'; readonly x: number; readonly z: number; readonly in: boolean }
  | { readonly type: 'point'; readonly winner: Side; readonly reason: Reason }
  | { readonly type: 'game'; readonly winner: Side; readonly points: Pair }
  | { readonly type: 'ends' }
  | { readonly type: 'over'; readonly winner: Side };

const seconds = (s: number) => Math.round(s / TICK);
/** Places for a serve are reached by walking; who is further away is put there at the end. */
const READY = seconds(1.2);
const READY_LIMIT = seconds(2.6);
const POINT = seconds(1.6);
const CHANGE = seconds(3);
const AUTO_SERVE = seconds(10);
const FEED_PAUSE = seconds(1.3);
/** Held so long, a serve goes exactly where it should. */
export const IDEAL_CHARGE = seconds(0.5);
export const FULL_CHARGE = seconds(1.2);
/** Room around the court. */
const AROUND = 1.5;
const BODY = { radius: 0.22, height: 1.6 };
const HOLD = { side: 0.3, up: 1.05, front: 0.45 };
const SAMPLES = 8;

const otherSide = (side: Side): Side => (side === 0 ? 1 : 0);
const FREE_COURT: Record<End, World> = {
  1: { colliders: [], bounds: { minX: -COURT.postX - AROUND, maxX: COURT.postX + AROUND, minZ: 0, maxZ: COURT.back + AROUND } },
  [-1]: { colliders: [], bounds: { minX: -COURT.postX - AROUND, maxX: COURT.postX + AROUND, minZ: -COURT.back - AROUND, maxZ: 0 } },
};
const endOf = (score: Score, seat: Seat): End => score.ends[seat.side];
/** +1 if the court lies at larger x. */
const signOf = (court: 'right' | 'left', end: End) => ((court === 'right') === (end === 1) ? 1 : -1);

export function seatOf(state: MatchState, turn: Pick<Turn, 'side' | 'player'>): number {
  return state.config.seats.findIndex((s) => s.side === turn.side && s.player === turn.player);
}
export const servingSeat = (state: MatchState): number => seatOf(state, serverOf(state.score));
export const receivingSeat = (state: MatchState): number => seatOf(state, receiverOf(state.score));

/** Where a player stands when the serve is played. */
export function homeOf(config: MatchConfig, score: Score, seat: Seat): { x: number; z: number } {
  const end = endOf(score, seat);
  if (config.practice) return { x: 0, z: 4 * end };
  const turn = serverOf(score);
  const serving = seat.side === turn.side;
  const active = serving ? turn : receiverOf(score);
  const sign = signOf(turn.court, end);
  if (seat.player !== active.player) return { x: -sign * 1.2, z: end * 4.9 };
  if (serving) return { x: sign * 0.65, z: end * 2.55 };
  return config.mode === 'singles' ? { x: sign * 1.15, z: end * 3.9 } : { x: sign * 1.3, z: end * 2.95 };
}

/** The serve is hit in front of the server, below the 1.15 m of Law 9.1.6. */
function heldShuttle(state: { config: MatchConfig; score: Score; bodies: readonly Body[] }): Shuttle {
  const turn = serverOf(state.score);
  const seat = state.config.seats.findIndex((s) => s.side === turn.side && s.player === turn.player);
  const { move } = state.bodies[seat]!;
  const end = state.score.ends[turn.side];
  return { x: move.x + HOLD.side * end, y: HOLD.up, z: move.z - HOLD.front * end, vx: 0, vy: 0, vz: 0 };
}

const RESTING: Shuttle = { x: 0, y: 0, z: -3, vx: 0, vy: 0, vz: 0 };

function standing(config: MatchConfig, score: Score): Body[] {
  return config.seats.map((seat) => {
    const home = homeOf(config, score, seat);
    const move = { ...createPlayer(home.x, home.z), facing: endOf(score, seat) === 1 ? Math.PI : 0 };
    return { move, swing: null, rest: 0, held: false };
  });
}

export function createMatch(config: MatchConfig): MatchState {
  const first = draw(config.seed | 0);
  const score = newScore(config.mode, config.practice || first.value < 0.5 ? 0 : 1);
  const bodies = standing(config, score);
  return {
    config,
    tick: 0,
    phase: 'ready',
    age: 0,
    score,
    bodies,
    shuttle: config.practice ? RESTING : heldShuttle({ config, score, bodies }),
    last: null,
    charge: null,
    hits: 0,
    longestRally: 0,
    fastestSmash: [0, 0],
    point: null,
    seed: first.seed,
  };
}

function clean(input: MatchInput | undefined): MatchInput {
  if (!input) return NO_INPUT;
  const shot = input.shot === 'clear' || input.shot === 'drop' || input.shot === 'smash' ? input.shot : null;
  const finite = Number.isFinite(input.moveX) && Number.isFinite(input.moveZ);
  return {
    moveX: finite ? Math.max(-1, Math.min(1, input.moveX)) : 0,
    moveZ: finite ? Math.max(-1, Math.min(1, input.moveZ)) : 0,
    jump: input.jump === true,
    shot,
  };
}

const enter = (state: MatchState, phase: Phase): MatchState => ({ ...state, phase, age: 0 });

/** Moves the match on by one tick. The same state and inputs always give the same result. */
export function stepMatch(state: MatchState, inputs: readonly (MatchInput | undefined)[]): { state: MatchState; events: MatchEvent[] } {
  const events: MatchEvent[] = [];
  const wishes = state.config.seats.map((_, i) => clean(inputs[i]));
  let next: MatchState = { ...state, tick: state.tick + 1, age: state.age + 1 };
  switch (state.phase) {
    case 'ready':
      next = ready(next, wishes);
      break;
    case 'serve':
      next = serve(next, wishes, events);
      break;
    case 'rally':
      next = rally(next, wishes, events);
      break;
    case 'point':
      next = afterPoint(next, wishes);
      break;
    case 'change':
      // Everybody walks round out of sight of the count; places are taken half-way.
      if (next.age === Math.round(CHANGE / 2)) next = { ...next, bodies: standing(next.config, next.score) };
      if (next.age >= CHANGE) next = enter(next, 'ready');
      if (next.age === 0 || next.age >= CHANGE / 2) next = { ...next, shuttle: heldShuttle(next) };
      break;
    case 'over':
      next = { ...next, bodies: next.bodies.map((b) => ({ ...b, swing: null, move: stepPlayer(b.move, still, OPEN, TICK) })) };
      break;
  }
  return { state: next, events };
}
const still = { moveX: 0, moveZ: 0, jump: false };
const OPEN: World = { colliders: [], bounds: { minX: -50, maxX: 50, minZ: -50, maxZ: 50 } };

function ready(state: MatchState, wishes: readonly MatchInput[]): MatchState {
  let arrived = true;
  const bodies = state.bodies.map((body, i): Body => {
    const seat = state.config.seats[i]!;
    const home = homeOf(state.config, state.score, seat);
    const [dx, dz] = [home.x - body.move.x, home.z - body.move.z];
    const away = Math.sqrt(dx * dx + dz * dz);
    if (away > 0.12) arrived = false;
    // Slower on the last half metre, so that nobody overshoots.
    const pace = Math.min(1, away * 2) / Math.max(away, 1e-6);
    const move = stepPlayer(body.move, { moveX: dx * pace, moveZ: dz * pace, jump: false }, OPEN, TICK, MATCH_ABILITY);
    // A button that is already down does not start the serve.
    return { move, swing: null, rest: 0, held: wishes[i]!.shot !== null };
  });
  let next: MatchState = { ...state, bodies };
  if ((arrived && state.age >= READY) || state.age >= READY_LIMIT) {
    if (!arrived) next = { ...next, bodies: standing(state.config, state.score) };
    next = enter(next, state.config.practice ? 'rally' : 'serve');
    return state.config.practice ? { ...next, shuttle: RESTING, age: FEED_PAUSE } : { ...next, shuttle: heldShuttle(next), charge: null, hits: 0, last: null };
  }
  return state.config.practice ? next : { ...next, shuttle: heldShuttle(next) };
}

/** Everybody moves; `held` clears when the button is let go. */
function moveBodies(state: MatchState, wishes: readonly MatchInput[], frozen: (seat: number) => World | null): Body[] {
  return state.bodies.map((body, i) => {
    const wish = wishes[i]!;
    const world = frozen(i);
    const input = world ? { moveX: wish.moveX, moveZ: wish.moveZ, jump: wish.jump } : still;
    return {
      ...body,
      move: stepPlayer(body.move, input, world ?? OPEN, TICK, MATCH_ABILITY),
      rest: Math.max(0, body.rest - 1),
      held: body.held && wish.shot !== null,
    };
  });
}

const courtFor = (state: MatchState, seat: number): World => FREE_COURT[endOf(state.score, state.config.seats[seat]!)];

function serve(state: MatchState, wishes: readonly MatchInput[], events: MatchEvent[]): MatchState {
  const server = servingSeat(state);
  const receiver = receivingSeat(state);
  const turn = serverOf(state.score);
  const bodies = moveBodies(state, wishes, (i) => {
    if (i === server) return null;
    if (i !== receiver) return courtFor(state, i);
    // The feet stay inside the service court: the bounds hold the middle of the body, half a metre further in.
    const area = serviceCourt(endOf(state.score, state.config.seats[i]!), turn.court, state.config.mode);
    return { colliders: [], bounds: { minX: area.minX - 0.2, maxX: area.maxX + 0.2, minZ: area.minZ - 0.2, maxZ: area.maxZ + 0.2 } };
  });
  const next: MatchState = { ...state, bodies, shuttle: heldShuttle({ ...state, bodies }) };
  const body = bodies[server]!;
  const wish = wishes[server]!;

  if (state.charge) {
    if (wish.shot !== null) return { ...next, charge: { ...state.charge, ticks: Math.min(FULL_CHARGE, state.charge.ticks + 1) } };
    return playServe(next, server, state.charge.button, state.charge.ticks, wish, events);
  }
  if (wish.shot !== null && !body.held) return { ...next, charge: { button: wish.shot, ticks: 1 } };
  if (state.age >= AUTO_SERVE) return playServe(next, server, state.config.mode === 'singles' ? 'clear' : 'drop', IDEAL_CHARGE, NO_INPUT, events);
  return next;
}

/** 1 for a good length of press, below it is too weak and above it too strong. A little early or late does not matter. */
export function servePower(ticks: number): number {
  const off = ticks / IDEAL_CHARGE - 1;
  return 1 + 0.4 * (Math.abs(off) <= 0.3 ? 0 : off - Math.sign(off) * 0.3);
}

function playServe(state: MatchState, server: number, button: Button, ticks: number, wish: MatchInput, events: MatchEvent[]): MatchState {
  const kind: ShotKind = button === 'drop' ? 'shortServe' : 'longServe';
  const { shuttle, config, score } = state;
  const seat = config.seats[server]!;
  const to = score.ends[otherSide(seat.side)];
  const area = serviceCourt(to, serverOf(score).court, config.mode);
  const middle = (area.minX + area.maxX) / 2;
  const x = middle + wish.moveX * ((area.maxX - area.minX) / 2 - 0.35);
  const long = config.mode === 'singles' ? 6.1 : 5.4;
  const shot = aimShot(kind, shuttle, { x, z: to * (kind === 'shortServe' ? 2.45 : long) });
  const power = servePower(ticks);
  events.push({ type: 'serve', seat: server, kind, at: { x: shuttle.x, y: shuttle.y, z: shuttle.z } });
  return enter(
    {
      ...state,
      charge: null,
      hits: 1,
      shuttle: { ...shuttle, vx: shot.vx * power, vy: shot.vy * power, vz: shot.vz * power },
      last: { side: seat.side, kind, net: false, serve: true },
      bodies: state.bodies.map((b, i) => (i === server ? { ...b, held: true, rest: HIT_REST } : b)),
    },
    'rally',
  );
}

function rally(state: MatchState, wishes: readonly MatchInput[], events: MatchEvent[]): MatchState {
  const { config, score, shuttle: from } = state;
  const practice = Boolean(config.practice);
  let bodies = moveBodies(state, wishes, (i) => courtFor(state, i)).map((body, i): Body => {
    const { shot } = wishes[i]!;
    if (body.swing) return body.swing.age >= SWING_TICKS ? { ...body, swing: null } : { ...body, swing: { ...body.swing, age: body.swing.age + 1 } };
    if (shot === null || body.held || body.rest > 0) return body;
    return { ...body, swing: { button: shot, age: 0 }, held: true, rest: MISS_REST };
  });

  if (practice && !state.last) {
    const waiting = { ...state, bodies };
    return state.age >= FEED_PAUSE && config.practice !== 'still' ? feed(waiting, events) : waiting;
  }

  const moved = stepShuttle(from, TICK);
  const to = moved.shuttle;
  const last = state.last!;
  const after = stepShuttle(to, TICK).shuttle;
  const receiver = last.serve ? receivingSeat(state) : -1;

  // The racket comes before the floor and the body: whoever swings in time has hit it.
  for (let i = 0; i < bodies.length; i++) {
    const body = bodies[i]!;
    const seat = config.seats[i]!;
    if (!body.swing || seat.side === last.side || (receiver !== -1 && i !== receiver)) continue;
    const end = endOf(score, seat);
    const at = contactOf(body.swing, body.move, end, from, to, after);
    if (!at) continue;
    const quality = qualityOf(body.swing.age, stretch(body.move, end, at));
    const stroke = strike(body.swing.button, at, body.move, end, config.mode, wishes[i]!, quality, state.seed);
    const { vx, vy, vz } = stroke.shuttle;
    const speed = Math.sqrt(vx * vx + vy * vy + vz * vz);
    events.push({ type: 'hit', seat: i, kind: stroke.kind, jump: stroke.jump, quality, speed, at, landing: stroke.landing });
    bodies = bodies.map((b, j) => (j === i ? { ...b, swing: null, rest: HIT_REST } : config.seats[j]!.side === seat.side ? { ...b, swing: null } : b));
    const [a, b] = state.fastestSmash;
    const best = stroke.kind === 'smash' ? Math.max(state.fastestSmash[seat.side], speed) : state.fastestSmash[seat.side];
    return {
      ...state,
      bodies,
      shuttle: stroke.shuttle,
      seed: stroke.seed,
      hits: state.hits + 1,
      last: { side: seat.side, kind: stroke.kind, net: false, serve: false },
      fastestSmash: seat.side === 0 ? [best, b] : [a, best],
    };
  }

  const next: MatchState = { ...state, bodies, shuttle: to, last: moved.event?.kind === 'net' ? { ...last, net: true } : last };
  if (moved.event?.kind === 'net') events.push({ type: 'net', at: { x: moved.event.x, y: moved.event.y, z: 0 }, over: moved.event.over });

  if (to.y === 0) {
    const { reason, winner } = judge(next, to.x, to.z);
    events.push({ type: 'floor', x: to.x, z: to.z, in: reason === 'in' });
    return practice ? enter({ ...next, last: null, shuttle: to }, 'rally') : end(next, winner, reason, events);
  }
  if (!practice && bodies.some((b, i) => config.seats[i]!.side !== last.side && !b.swing && touches(b.move, from, to))) {
    // It falls down from here.
    return end({ ...next, shuttle: { ...to, vx: 0, vy: 0, vz: 0 } }, last.side, 'body', events);
  }
  return next;
}

function touches(player: PlayerState, from: Place, to: Place): boolean {
  for (let i = 1; i <= SAMPLES; i++) {
    const share = i / SAMPLES;
    const y = from.y + (to.y - from.y) * share - player.y;
    const dx = from.x + (to.x - from.x) * share - player.x;
    const dz = from.z + (to.z - from.z) * share - player.z;
    if (y > 0 && y < BODY.height && dx * dx + dz * dz < BODY.radius * BODY.radius) return true;
  }
  return false;
}

/** Who gets the point for a shuttle on the floor. */
function judge(state: MatchState, x: number, z: number): { winner: Side; reason: Reason } {
  const { side, serve: served } = state.last!;
  const other = otherSide(side);
  const far = state.score.ends[other];
  if (z * far <= 0) return { winner: other, reason: 'net' };
  if (!served) return isIn(x, z, state.config.mode) ? { winner: side, reason: 'in' } : { winner: other, reason: 'out' };
  const area = serviceCourt(far, serverOf(state.score).court, state.config.mode);
  if (isIn(x, z, area)) return { winner: side, reason: 'in' };
  const depth = Math.abs(z);
  const reason = depth < COURT.shortService ? 'serviceShort' : depth > COURT.longService[state.config.mode] ? 'serviceLong' : 'serviceWide';
  return { winner: other, reason };
}

function end(state: MatchState, winner: Side, reason: Reason, events: MatchEvent[]): MatchState {
  const before = state.score;
  const score = awardRally(before, winner, state.config.rules ?? RULES_3X15);
  events.push({ type: 'point', winner, reason });
  if (score.history.length > before.history.length) events.push({ type: 'game', winner, points: score.history.at(-1)! });
  if (score.winner !== null) events.push({ type: 'over', winner });
  else if (score.ends[0] !== before.ends[0]) events.push({ type: 'ends' });
  // The new score counts from now on, but everybody stays where they are until the break is over.
  return enter({ ...state, score, point: { winner, reason }, longestRally: Math.max(state.longestRally, state.hits) }, 'point');
}

/** After a change of ends the players are still on their old sides during the break. */
const changing = (state: MatchState) => state.bodies.some((b, i) => b.move.z * endOf(state.score, state.config.seats[i]!) < 0);

function afterPoint(state: MatchState, wishes: readonly MatchInput[]): MatchState {
  const bodies = moveBodies(state, wishes, (i) => FREE_COURT[state.bodies[i]!.move.z > 0 ? 1 : -1]).map((b) => ({ ...b, swing: null }));
  const shuttle = state.shuttle.y > 0 ? stepShuttle(state.shuttle, TICK).shuttle : state.shuttle;
  const next = { ...state, bodies, shuttle };
  if (state.age < POINT) return next;
  if (state.score.winner !== null) return enter(next, 'over');
  return enter({ ...next, point: null }, changing(next) ? 'change' : 'ready');
}

/** Practice: a shuttle from the other side, high and deep or short, by turns of chance. */
function feed(state: MatchState, events: MatchEvent[]): MatchState {
  const far = state.score.ends[1];
  const [a, b, c] = [draw(state.seed), draw(draw(state.seed).seed), draw(draw(draw(state.seed).seed).seed)];
  const high = a.value < 0.7;
  const from = { x: 0, y: 1.3, z: far * 4 };
  const depth = high ? 3.6 + b.value * 1.8 : 1.9 + b.value * 0.6;
  const shot = aimShot(high ? 'clear' : 'drop', from, { x: (c.value * 2 - 1) * 1.8, z: -far * depth });
  events.push({ type: 'feed' });
  return enter(
    { ...state, seed: c.seed, hits: 0, shuttle: { ...from, vx: shot.vx, vy: shot.vy, vz: shot.vz }, last: { side: 1, kind: high ? 'clear' : 'drop', net: false, serve: false } },
    'rally',
  );
}
