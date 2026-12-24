import { CAMPUS } from '@racket/shared';

/** Metres shown around the playable area. */
const EDGE = 2.4;
const { minX, maxX, minZ, maxZ } = CAMPUS.bounds;
export const MAP_METRES = { width: maxX - minX + EDGE * 2, height: maxZ - minZ + EDGE * 2 } as const;

export interface MapPoint {
  readonly x: number;
  readonly y: number;
}

/** World to map, for a map `width` pixels wide with north at the top. Both axes use the same scale. */
export function worldToMap(world: { readonly x: number; readonly z: number }, width: number): MapPoint {
  const scale = width / MAP_METRES.width;
  return { x: (world.x - minX + EDGE) * scale, y: (world.z - minZ + EDGE) * scale };
}

export function mapToWorld(point: MapPoint, width: number): { x: number; z: number } {
  const scale = width / MAP_METRES.width;
  return { x: point.x / scale + minX - EDGE, z: point.y / scale + minZ - EDGE };
}
