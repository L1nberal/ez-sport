import { CAMPUS } from './layout.ts';

/**
 * The city around the campus: metres, +x east, north is -z. Nobody can walk here.
 * Kept as data so that streets, traffic, boats and reflections agree on where things are.
 */

/** Where the planted border in front of the campus ends and the road begins. */
const kerb = CAMPUS.bounds.maxZ + 0.95;
const roads = [
  { id: 'bach-dang', x: 0, z: -(kerb + 4.8), width: 460, depth: 9.6 },
  { id: 'south-road', x: 0, z: kerb + 4.8, width: 460, depth: 9.6 },
] as const;
const promenade = { x: 0, z: -52, width: 460, depth: 4.5, height: 0.16 } as const;
const southPavement = { x: 0, z: 52, width: 460, depth: 4.5, height: 0.16 } as const;

/** The surface lies below the promenade, between two stone walls. */
const river = { x: 0, z: -85.125, width: 640, depth: 61.75, y: -1.25 } as const;
const bridge = { x: 0, z: -85, width: 170, depth: 12.5, deckY: 6.2 } as const;
const wheel = { x: 82, y: 28, z: -125, radius: 18 } as const;

const towers = [
  { id: 'hanh-chinh', x: -75, z: -128, width: 16, depth: 16, height: 52 },
  { id: 'novotel', x: -42, z: -126, width: 15, depth: 10, height: 46 },
  { id: 'vinpearl', x: 45, z: -126, width: 18, depth: 14, height: 48 },
  { id: 'danang-plaza', x: -72, z: 10, width: 14, depth: 14, height: 36 },
  { id: 'han-tower', x: 72, z: 12, width: 14, depth: 14, height: 38 },
] as const;

export const BACKDROP = { kerb, roads, promenade, southPavement, river, bridge, wheel, towers } as const;
