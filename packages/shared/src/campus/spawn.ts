import { CAMPUS } from './layout.ts';

/** New players spread out over this much around the way in, so that they do not stand inside each other. */
export const SPAWN_RADIUS = 2.5;

/** Somewhere at the way into the plaza. `random` gives numbers from 0 up to 1. */
export function spawnAt(random: () => number): { x: number; z: number } {
  const angle = random() * Math.PI * 2;
  const distance = Math.sqrt(random()) * SPAWN_RADIUS;
  return { x: CAMPUS.spawn.x + Math.sin(angle) * distance, z: CAMPUS.spawn.z + Math.cos(angle) * distance };
}
