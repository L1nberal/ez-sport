import { CAMPUS, type Zone } from '@racket/shared';

/** How far outside its ring a zone still counts, so that the prompt does not flicker at the edge. */
const LEAVE = 0.4;

/** The zone at a place, given the zone the player was in before. */
export function zoneAt(x: number, z: number, before: Zone | null): Zone | null {
  const distance = (zone: Zone) => Math.hypot(x - zone.x, z - zone.z);
  if (before && distance(before) <= before.radius + LEAVE) return before;
  return CAMPUS.zones.find((zone) => distance(zone) <= zone.radius) ?? null;
}
