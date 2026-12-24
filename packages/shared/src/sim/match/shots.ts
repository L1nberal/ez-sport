import { COURT, netTop } from './court.ts';
import { FLIGHT_STEP, pull, slowdown } from './shuttle.ts';

export type ShotKind = 'clear' | 'drop' | 'smash' | 'drive' | 'shortServe' | 'longServe';
export interface Spot {
  readonly x: number;
  readonly z: number;
}
export interface Shot {
  readonly vx: number;
  readonly vy: number;
  readonly vz: number;
  /** Where it will land. Nearer than the target if that cannot be reached. */
  readonly landing: Spot;
}

const TOP_SPEED = 75;
/** Below this a smash cannot go down over the net. */
const SMASH_HEIGHT = 2.2;
/** How far above the net each kind passes at least, in metres. */
const MARGIN: Record<ShotKind, number> = { clear: 1.5, drop: 0.12, smash: 0.12, drive: 0.12, shortServe: 0.08, longServe: 2.5 };
/** The flattest angle in degrees. A clear always goes up. A drop is pushed, not hit down, also right at the net. */
const LOWEST: Record<ShotKind, number> = { clear: 25, drop: 0, smash: -60, drive: -35, shortServe: 0, longServe: 0 };
/** From nearer to the net than this a clear may pass it lower: otherwise it would go up and not far. */
const FULL_MARGIN_DEPTH = 2;
const HIGHEST = 87;
/** The search uses longer steps; only the shot it finds is worked out with the steps of the game. */
const ROUGH_STEP = FLIGHT_STEP * 4;
/** Above this angle a higher shot is a shorter one. */
const FURTHEST = 30;

/** A smash from too low becomes a flat drive. */
export const shotFrom = (kind: ShotKind, height: number): ShotKind => (kind === 'smash' && height < SMASH_HEIGHT ? 'drive' : kind);

/** Result of the last `fly`: distance to the landing and height above the net. One object, because thousands are needed. */
const flown = { distance: 0, atNet: 0 };

/** The steps of `stepShuttle`, seen from the side: a shuttle without wind stays in one upright plane. */
function fly(height: number, toNet: number, speed: number, cos: number, sin: number, h: number): void {
  let d = 0;
  let y = height;
  let vd = speed * cos;
  let vy = speed * sin;
  const fall = pull(h);
  flown.atNet = -1;
  for (;;) {
    const keep = slowdown(Math.sqrt(vd * vd + vy * vy), h);
    const wd = vd * keep;
    const wy = vy * keep - fall;
    const nd = d + ((vd + wd) / 2) * h;
    const ny = y + ((vy + wy) / 2) * h;
    if (d < toNet && nd >= toNet) flown.atNet = y + ((ny - y) * (toNet - d)) / (nd - d);
    if (ny <= 0) {
      flown.distance = d + ((nd - d) * y) / (y - ny);
      return;
    }
    d = nd;
    y = ny;
    vd = wd;
    vy = wy;
  }
}

/** Speed that lands at `distance` for one angle, or 0 if even the fastest shot falls short. */
function speedFor(height: number, toNet: number, distance: number, cos: number, sin: number, h: number): number {
  fly(height, toNet, TOP_SPEED, cos, sin, h);
  let high = TOP_SPEED;
  let tooFar = flown.distance - distance;
  if (tooFar < 0) return 0;
  let low = 0;
  let tooShort = -distance;
  let speed = high;
  for (let i = 0; i < 20; i++) {
    // Distance grows slowly with speed, so a straight guess is mixed with halving.
    speed = i % 3 === 2 ? (low + high) / 2 : low + ((high - low) * -tooShort) / (tooFar - tooShort);
    fly(height, toNet, speed, cos, sin, h);
    const error = flown.distance - distance;
    if (Math.abs(error) < (h === FLIGHT_STEP ? 0.01 : 0.03)) break;
    if (error > 0) {
      high = speed;
      tooFar = error;
    } else {
      low = speed;
      tooShort = error;
    }
  }
  return speed;
}

/** The lowest, and so the fastest, shot of a kind that passes the net and lands on the target. */
export function aimShot(kind: ShotKind, from: Spot & { readonly y: number }, target: Spot): Shot {
  const end = from.z >= 0 ? 1 : -1;
  const height = Math.max(from.y, 0.05);
  const depth = Math.max(Math.abs(from.z), 0.05);
  let tx = Number.isFinite(target.x) ? target.x : 0;
  // At least a little behind the net, on the other side.
  let deep = Number.isFinite(target.z) ? Math.max(-target.z * end, 0.4) : COURT.back / 2;

  const margin = kind === 'clear' ? MARGIN.clear * Math.min(1, depth / FULL_MARGIN_DEPTH) : MARGIN[kind];

  for (;;) {
    const dx = tx - from.x;
    const dz = depth + deep;
    const distance = Math.sqrt(dx * dx + dz * dz);
    const toNet = (distance * depth) / dz;
    const needed = netTop(from.x + (dx * depth) / dz) + margin;

    let low = LOWEST[kind];
    let high = HIGHEST;
    let best: { cos: number; sin: number } | null = null;
    for (let i = 0; i < 10; i++) {
      const angle = (low + high) / 2;
      const cos = Math.cos((angle * Math.PI) / 180);
      const sin = Math.sin((angle * Math.PI) / 180);
      const speed = speedFor(height, toNet, distance, cos, sin, ROUGH_STEP);
      if (speed === 0) {
        if (angle < FURTHEST) low = angle;
        else high = angle;
      } else if (flown.atNet < needed) {
        low = angle;
      } else {
        high = angle;
        best = { cos, sin };
      }
    }
    const speed = best ? speedFor(height, toNet, distance, best.cos, best.sin, FLIGHT_STEP) : 0;
    if (best && speed > 0) {
      const across = (speed * best.cos) / distance;
      const share = flown.distance / distance;
      return {
        vx: dx * across,
        vy: speed * best.sin,
        vz: -dz * across * end,
        landing: { x: from.x + dx * share, z: (depth - dz * share) * end },
      };
    }
    // Out of reach: try a target closer to the middle of the net.
    tx *= 0.9;
    deep = Math.max(0.3, deep * 0.9);
  }
}
