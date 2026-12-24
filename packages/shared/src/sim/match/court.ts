import type { Bounds } from '../movement/collision.ts';

/**
 * The court in metres: the net stands at z = 0, x runs along it.
 * Taken from Diagram A of the BWF Laws. Lines belong to the area they mark, so every value is an outer edge.
 */

export type Mode = 'singles' | 'doubles';
/** Which half of the court: the sign of z. */
export type End = 1 | -1;
/** As seen by a player who faces the net. */
export type CourtSide = 'right' | 'left';

export const COURT = {
  length: 13.4,
  line: 0.04,
  halfWidth: { singles: 2.59, doubles: 3.05 },
  /** Distances from the net. */
  back: 6.7,
  shortService: 1.98,
  longService: { singles: 6.7, doubles: 5.94 },
  net: { middle: 1.524, posts: 1.55, depth: 0.76 },
  /** The posts stand on the side lines for doubles, in singles too. */
  postX: 3.05,
} as const;

/** Half a centimetre, so that rounding never decides a call. */
const TOLERANCE = 0.005;

/** Whether a shuttle that lands here is in: in the court of a mode, or in an area such as a service court. */
export function isIn(x: number, z: number, area: Mode | Bounds): boolean {
  const { minX, maxX, minZ, maxZ } =
    typeof area === 'string'
      ? { minX: -COURT.halfWidth[area], maxX: COURT.halfWidth[area], minZ: -COURT.back, maxZ: COURT.back }
      : area;
  return x >= minX - TOLERANCE && x <= maxX + TOLERANCE && z >= minZ - TOLERANCE && z <= maxZ + TOLERANCE;
}

/** The area a serve must land in. Courts with the same name are diagonally opposite. */
export function serviceCourt(end: End, side: CourtSide, mode: Mode): Bounds {
  const outer = COURT.halfWidth[mode];
  const inner = -COURT.line / 2; // the centre line belongs to both courts
  const [near, far] = [COURT.shortService, COURT.longService[mode]];
  const towardsPlusX = (side === 'right') === (end === 1);
  return {
    minX: towardsPlusX ? inner : -outer,
    maxX: towardsPlusX ? outer : -inner,
    minZ: end === 1 ? near : -far,
    maxZ: end === 1 ? far : -near,
  };
}

/** Height of the top of the net. */
export function netTop(x: number): number {
  const share = Math.min(1, Math.abs(x) / COURT.postX);
  return COURT.net.middle + (COURT.net.posts - COURT.net.middle) * share * share;
}
