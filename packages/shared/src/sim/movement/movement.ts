import { CAMPUS } from '../../campus/layout.ts';
import { isFree, resolveCollisions, type World } from './collision.ts';

const { radius: RADIUS, runSpeed, jumpSpeed, gravity: GRAVITY } = CAMPUS.player;

/** What a body can do, in metres per second. */
export interface Ability {
  readonly runSpeed: number;
  /** Speed at which a jump leaves the ground. */
  readonly jumpSpeed: number;
}
export const CAMPUS_ABILITY: Ability = { runSpeed, jumpSpeed };
/** In a match, for people and bots alike: half a court is small. */
export const MATCH_ABILITY: Ability = { runSpeed: 5.2, jumpSpeed: 5.4 };

/** Speeding up and stopping both take about 0.15 s: quick to respond without snapping. */
const ACCELERATION = 60;
const BRAKING = 70;
/** Radians per second. */
const TURN_SPEED = 14;
/** Largest overlap accepted before a step is undone. */
const TOLERANCE = 1e-4;

/** Wanted movement in world directions, length 0 to 1. Never keys, touches or camera angles. */
export interface MoveInput {
  readonly moveX: number;
  readonly moveZ: number;
  readonly jump: boolean;
}

export interface PlayerState {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly vx: number;
  readonly vy: number;
  readonly vz: number;
  /** Turn around the vertical axis in (-pi, pi]; 0 faces south (+z). For display only. */
  readonly facing: number;
  readonly grounded: boolean;
}

/** A player standing still and looking north, into the campus. */
export function createPlayer(x: number, z: number): PlayerState {
  return { x, y: 0, z, vx: 0, vy: 0, vz: 0, facing: Math.PI, grounded: true };
}

/** Makes any input safe: broken numbers become 0 and the length is at most 1. */
export function cleanMove(input: MoveInput): { x: number; z: number; length: number } {
  if (!Number.isFinite(input.moveX) || !Number.isFinite(input.moveZ)) return { x: 0, z: 0, length: 0 };
  const length = Math.sqrt(input.moveX * input.moveX + input.moveZ * input.moveZ);
  if (length <= 1) return { x: input.moveX, z: input.moveZ, length };
  return { x: input.moveX / length, z: input.moveZ / length, length: 1 };
}

function turnTowards(from: number, to: number, maxTurn: number): number {
  let difference = to - from;
  if (difference > Math.PI) difference -= Math.PI * 2;
  if (difference < -Math.PI) difference += Math.PI * 2;
  const next = from + Math.min(Math.max(difference, -maxTurn), maxTurn);
  if (next > Math.PI) return next - Math.PI * 2;
  if (next <= -Math.PI) return next + Math.PI * 2;
  return next;
}

/** Advances a player by `dt` seconds and returns the new state. */
export function stepPlayer(state: PlayerState, input: MoveInput, world: World, dt: number, ability: Ability = CAMPUS_ABILITY): PlayerState {
  const move = cleanMove(input);

  // Ease the ground speed towards what the player asks for.
  let { x, z, vx, vz } = state;
  const wantX = move.x * ability.runSpeed - vx;
  const wantZ = move.z * ability.runSpeed - vz;
  const change = Math.sqrt(wantX * wantX + wantZ * wantZ);
  const maxChange = (move.length > 0 ? ACCELERATION : BRAKING) * dt;
  const share = change <= maxChange ? 1 : maxChange / change;
  vx += wantX * share;
  vz += wantZ * share;

  // Short substeps, so no speed or step length can jump over a solid.
  const distance = Math.sqrt(vx * vx + vz * vz) * dt;
  const substeps = Math.max(1, Math.ceil(distance / (RADIUS / 2)));
  const h = dt / substeps;
  for (let i = 0; i < substeps; i++) {
    const next = resolveCollisions({ x: x + vx * h, z: z + vz * h, vx, vz }, RADIUS, world);
    if (!isFree(next.x, next.z, RADIUS, world, TOLERANCE)) {
      // Wedged between solids: stay at the last good place.
      vx = 0;
      vz = 0;
      break;
    }
    ({ x, z, vx, vz } = next);
  }

  let { y, vy, grounded } = state;
  if (grounded && input.jump) {
    vy = ability.jumpSpeed;
    grounded = false;
  }
  if (!grounded) {
    y += vy * dt - 0.5 * GRAVITY * dt * dt;
    vy -= GRAVITY * dt;
    if (y <= 0) {
      y = 0;
      vy = 0;
      grounded = true;
    }
  }

  const facing =
    move.length > 0.01 ? turnTowards(state.facing, Math.atan2(move.x, move.z), TURN_SPEED * dt) : state.facing;
  return { x, y, z, vx, vy, vz, facing, grounded };
}
