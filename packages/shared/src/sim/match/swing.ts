import type { PlayerState } from '../movement/movement.ts';
import type { End, Mode } from './court.ts';
import { COURT } from './court.ts';
import { draw } from './random.ts';
import { aimShot, shotFrom, type ShotKind, type Spot } from './shots.ts';
import type { Shuttle } from './shuttle.ts';

/** The three shot buttons. */
export type Button = 'clear' | 'drop' | 'smash';
export interface Place extends Spot {
  readonly y: number;
}
/** A swing on its way to the shuttle. Lasts as long as an early press is forgiven. */
export interface Swing {
  readonly button: Button;
  /** Ticks since the button was pressed. */
  readonly age: number;
}

/** Side of the body, on the ground plane. */
export const REACH = 1.35;
const REACH_LOW = 0.1;
/** Standing. A jump adds its height. */
export const REACH_TOP = 2.6;
const SHOULDER = 1.6;
/** An arm that points up reaches less far to the side. */
const NARROW_AT_TOP = 0.6;

/** The racket needs this many ticks to come round. Pressed later than that, it is a rushed shot. */
const WIND_UP = 5;
const BEST_UNTIL = 12;
/** 0.35 s: so long a swing waits for the shuttle. */
export const SWING_TICKS = 21;
/** From one press until the next swing can start. */
export const MISS_REST = 24;
export const HIT_REST = 15;
/** The path of a tick is looked at in this many places. */
const SAMPLES = 8;
/** In the air by more than this, a clear at a high shuttle becomes a jump smash. */
const JUMPING = 0.15;
const JUMP_SMASH_HEIGHT = 2.4;

/** Share of the reach that is used: 1 is the edge, more is out of reach. */
export function stretch(player: PlayerState, end: End, at: Place): number {
  const y = at.y - player.y;
  if (y < REACH_LOW || y > REACH_TOP || at.z * end <= 0) return 2;
  const high = Math.max(0, (y - SHOULDER) / (REACH_TOP - SHOULDER));
  const reach = REACH * (1 - (1 - NARROW_AT_TOP) * high * high);
  const [dx, dz] = [at.x - player.x, at.z - player.z];
  return Math.sqrt(dx * dx + dz * dz) / reach;
}

/**
 * Where the racket meets the shuttle in this tick, or null.
 * `from` to `to` is the way of the shuttle in the tick, `next` where it will be one tick later.
 */
export function contactOf(swing: Swing, player: PlayerState, end: End, from: Place, to: Place, next: Place): Place | null {
  if (swing.age > SWING_TICKS) return null;
  // A rushed swing waits for its wind-up as long as the shuttle can still be reached afterwards.
  if (swing.age < WIND_UP && next.y > REACH_LOW && stretch(player, end, next) <= 1) return null;
  for (let i = 1; i <= SAMPLES; i++) {
    const share = i / SAMPLES;
    const at = { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share, z: from.z + (to.z - from.z) * share };
    if (stretch(player, end, at) <= 1) return at;
  }
  return null;
}

/** 1 for a swing pressed in good time at a shuttle close by, down to about 0.2. */
export function qualityOf(age: number, stretched: number): number {
  const timing = age < WIND_UP ? 0.4 + (0.6 * age) / WIND_UP : 1 - (0.5 * Math.max(0, age - BEST_UNTIL)) / (SWING_TICKS - BEST_UNTIL);
  return timing * (1 - (0.6 * Math.max(0, stretched - 0.7)) / 0.3);
}

export interface Wish {
  /** Held direction in the world, each from -1 to 1. */
  readonly moveX: number;
  readonly moveZ: number;
}

const DEPTH: Record<ShotKind, readonly [middle: number, shift: number]> = {
  clear: [5.8, 0.4],
  drop: [1.5, 0.4],
  smash: [4.5, 1],
  drive: [4.6, 0.8],
  shortServe: [2.35, 0],
  longServe: [6.1, 0],
};
/** The widest aim stays this far inside the side line. */
const INSIDE = 0.45;
const STEADY = 0.12;
const WILD = 1.9;

export interface Stroke {
  readonly kind: ShotKind;
  readonly jump: boolean;
  readonly shuttle: Shuttle;
  readonly landing: Spot;
  readonly seed: number;
}

/** The shot that leaves the racket. Bad quality spreads it around the place it was meant for. */
export function strike(button: Button, at: Place, player: PlayerState, end: End, mode: Mode, wish: Wish, quality: number, seed: number): Stroke {
  const jump = player.y > JUMPING;
  const kind = shotFrom(button === 'clear' && jump && at.y >= JUMP_SMASH_HEIGHT ? 'smash' : button, at.y);
  const [middle, shift] = DEPTH[kind];
  const wide = COURT.halfWidth[mode] - INSIDE;
  const a = draw(seed);
  const b = draw(a.seed);
  const c = draw(b.seed);
  const spread = STEADY + (1 - quality) * WILD;
  // Without a direction the shot goes roughly straight on.
  const x = Math.abs(wish.moveX) > 0.2 ? wish.moveX * wide : Math.max(-wide, Math.min(wide, at.x * 0.4));
  // Towards the net means deeper: away from the player.
  const depth = middle - wish.moveZ * end * shift;
  const shot = aimShot(kind, at, { x: x + (a.value * 2 - 1) * spread, z: -end * (depth + (b.value * 2 - 1) * spread) });
  // A bad hit is also too soft or too hard, which brings flat shots into the net.
  const power = 1 + (c.value * 2 - 1) * (1 - quality) * 0.14;
  return {
    kind,
    jump: jump && kind === 'smash',
    shuttle: { x: at.x, y: at.y, z: at.z, vx: shot.vx * power, vy: shot.vy * power, vz: shot.vz * power },
    landing: shot.landing,
    seed: c.seed,
  };
}
