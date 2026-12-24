import { TICK } from '../fixedLoop.ts';
import { COURT, netTop } from './court.ts';

export interface Shuttle {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly vx: number;
  readonly vy: number;
  readonly vz: number;
}

export type ShuttleEvent =
  /** `over`: it touched the tape and drops onto the other side. */
  | { readonly kind: 'net'; readonly x: number; readonly y: number; readonly z: number; readonly over: boolean }
  | { readonly kind: 'floor'; readonly x: number; readonly y: 0; readonly z: number };

const GRAVITY = 9.81;
/** A falling shuttle gets no faster than this. Lower: it slows down sooner and drops more steeply. */
export const TERMINAL_SPEED = 6.8;
/** Loss of speed per metre flown. */
export const DRAG = GRAVITY / (TERMINAL_SPEED * TERMINAL_SPEED);
/** Fast shots fly over a metre in one tick. */
const SUBSTEPS = 4;
/** Length of the steps in which every flight is calculated. */
export const FLIGHT_STEP = TICK / SUBSTEPS;

/** So far below the top the tape still lets a shuttle through. */
const TAPE = 0.03;
const TAPE_KEEPS = 0.2;
/** The mesh gives way a little and lets the shuttle fall. */
const MESH_KEEPS = 0.05;
/** Where a shuttle is put after it touched the net, so that it is clearly on one side. */
const BESIDE_NET = 0.02;
const LONGEST_FLIGHT = 10;

/**
 * Speeds after a step of `h` seconds: drag solved exactly, then gravity.
 * `slow` belongs to the total speed, so the same numbers come out in any direction.
 */
export const slowdown = (speed: number, h: number): number => 1 / (1 + DRAG * speed * h);
export const pull = (h: number): number => GRAVITY * h;

/** Moves the shuttle on by `dt` seconds. It stops at the floor. Reports the first thing it touches. */
export function stepShuttle(shuttle: Shuttle, dt: number): { shuttle: Shuttle; event: ShuttleEvent | null } {
  let { x, y, z, vx, vy, vz } = shuttle;
  let event: ShuttleEvent | null = null;
  const h = dt / SUBSTEPS;
  for (let i = 0; i < SUBSTEPS; i++) {
    const keep = slowdown(Math.sqrt(vx * vx + vy * vy + vz * vz), h);
    const [wx, wy, wz] = [vx * keep, vy * keep - pull(h), vz * keep];
    let nx = x + ((vx + wx) / 2) * h;
    let ny = y + ((vy + wy) / 2) * h;
    let nz = z + ((vz + wz) / 2) * h;
    [vx, vy, vz] = [wx, wy, wz];

    if ((z > 0 && nz <= 0) || (z < 0 && nz >= 0)) {
      const share = z / (z - nz);
      const cx = x + (nx - x) * share;
      const cy = y + (ny - y) * share;
      const top = netTop(cx);
      // Beside the posts there is nothing. No aimed shot goes there below the top of the net.
      if (cy > 0 && cy < top && Math.abs(cx) <= COURT.postX + COURT.line / 2) {
        const over = cy >= top - TAPE;
        const from = z > 0 ? 1 : -1;
        event ??= { kind: 'net', x: cx, y: cy, z: 0, over };
        const keeps = over ? TAPE_KEEPS : MESH_KEEPS;
        [vx, vy, vz] = [vx * keeps, vy * keeps, vz * (over ? keeps : -keeps)];
        [nx, ny, nz] = [cx, cy, over ? -from * BESIDE_NET : from * BESIDE_NET];
      }
    }

    if (ny <= 0) {
      const share = y > 0 ? y / (y - ny) : 0;
      x += (nx - x) * share;
      z += (nz - z) * share;
      event ??= { kind: 'floor', x, y: 0, z };
      return { shuttle: { x, y: 0, z, vx: 0, vy: 0, vz: 0 }, event };
    }
    [x, y, z] = [nx, ny, nz];
  }
  return { shuttle: { x, y, z, vx, vy, vz }, event };
}

export interface Flight {
  /** Where it is now and after every further tick. */
  readonly points: readonly { readonly x: number; readonly y: number; readonly z: number }[];
  readonly landing: { readonly x: number; readonly z: number } | null;
  readonly net: Extract<ShuttleEvent, { kind: 'net' }> | null;
  /** Seconds until it lands, to the end of that tick. */
  readonly time: number;
}

/** The whole flight if nobody hits the shuttle, calculated with the same steps as the game. */
export function predictFlight(shuttle: Shuttle): Flight {
  const points = [{ x: shuttle.x, y: shuttle.y, z: shuttle.z }];
  let net: Flight['net'] = null;
  let landing: Flight['landing'] = null;
  let s = shuttle;
  while (!landing && points.length * TICK < LONGEST_FLIGHT) {
    const next = stepShuttle(s, TICK);
    s = next.shuttle;
    points.push({ x: s.x, y: s.y, z: s.z });
    if (next.event?.kind === 'net') net ??= next.event;
    if (s.y === 0) landing = { x: s.x, z: s.z };
  }
  return { points, landing, net, time: (points.length - 1) * TICK };
}
