import type { Collider, World } from '../sim/movement/collision.ts';

/**
 * The campus as data: metres, +x east, +z south, north is -z.
 * Solids are derived from the placements below, so what is drawn and what blocks cannot drift apart.
 */

export type SportId = 'badminton' | 'pickleball' | 'tabletennis';
export type StallId = 'fishball' | 'drinks';

export interface Zone {
  readonly id: SportId | StallId;
  readonly kind: 'arena' | 'stall';
  readonly x: number;
  readonly z: number;
  readonly radius: number;
}

const player = { radius: 0.5, runSpeed: 9.2, jumpSpeed: 9.8, gravity: 24 } as const;
const spawn = { x: 0, z: 16.5 } as const;

/** Stops at the pavement outside each gate, before the roads. */
const bounds = { minX: -42, maxX: 42, minZ: -39.2, maxZ: 39.2 } as const;

const plaza = { x: 0, z: 0, radius: 17 } as const;
const paths = [
  { x: 0, z: 0, width: 7.2, depth: 74 },
  { x: 0, z: 0, width: 64, depth: 7.2 },
] as const;
const fountain = { x: 0, z: 0, radius: 4.6 } as const;

const gates = [
  { id: 'gate-south', z: 36, columnX: 5.5, columnSize: 1.4, height: 6.2 },
  { id: 'gate-north', z: -36, columnX: 4.8, columnSize: 1.1, height: 5.2 },
] as const;

/** Half the thickness of the fence, pillars included. */
const FENCE_HALF = 0.4;
const fences = [
  { id: 'fence-south-west', x1: -42, z1: 36, x2: -5.5, z2: 36 },
  { id: 'fence-south-east', x1: 5.5, z1: 36, x2: 42, z2: 36 },
  { id: 'fence-north-west', x1: -42, z1: -36, x2: -4.8, z2: -36 },
  { id: 'fence-north-east', x1: 4.8, z1: -36, x2: 42, z2: -36 },
  { id: 'fence-west', x1: -42, z1: -36, x2: -42, z2: 36 },
  { id: 'fence-east', x1: 42, z1: -36, x2: 42, z2: 36 },
] as const;

const arenas = [
  { id: 'badminton', shape: 'box', x: 0, z: -24.5, width: 20, depth: 12.5, height: 7.5 },
  { id: 'pickleball', shape: 'box', x: -28, z: 0, width: 14, depth: 19, height: 7.2 },
  { id: 'tabletennis', shape: 'circle', x: 28, z: 0, radius: 8.8, height: 6.8 },
] as const;

const stalls = [
  { id: 'fishball', x: -10.5, z: 10.5 },
  { id: 'drinks', x: 10.5, z: 10.5 },
] as const;
/** Cart and the seller behind it, relative to the stall. */
const STALL_SOLID = { minX: -1.8, maxX: 1.8, minZ: -2, maxZ: 1.2 } as const;

const TREE_RADIUS = 0.5;
const trees = (
  [
    [-12, -12], [12, -12], [-14, 18], [14, 18],
    [-24, -18], [24, -18], [-24, 18], [24, 18],
    [-35, -26], [35, -26], [-35, 26], [35, 26],
    [-18, 39], [18, 39], [-18, -39], [18, -39],
  ] as const
).map(([x, z]) => ({ x, z }));

/** Garden lamps: a ring around the plaza, clear of the paths, and pairs along the way in. */
const lamps = [
  ...[16, 65, 115, 164, 196, 245, 295, 344].map((degrees) => {
    const angle = (degrees * Math.PI) / 180;
    return { x: Math.sin(angle) * 18.2, z: Math.cos(angle) * 18.2 };
  }),
  { x: -4.6, z: 25 },
  { x: 4.6, z: 25 },
  { x: -4.6, z: 32 },
  { x: 4.6, z: 32 },
] as const;
const LAMP_RADIUS = 0.25;

const NPC_RADIUS = 0.5;
const npcs = [
  { id: 'minh-hoang', name: 'Minh Hoàng', x: -5.5, z: -8 },
  { id: 'thao-vy', name: 'Thảo Vy', x: 6.2, z: -5 },
  { id: 'huu-phuoc', name: 'Hữu Phước', x: -6.8, z: 6.5 },
] as const;

const zones: readonly Zone[] = [
  { id: 'badminton', kind: 'arena', x: 0, z: -15, radius: 4.2 },
  { id: 'pickleball', kind: 'arena', x: -16.5, z: 0, radius: 4.2 },
  { id: 'tabletennis', kind: 'arena', x: 16.5, z: 0, radius: 4.2 },
  { id: 'fishball', kind: 'stall', x: -7.5, z: 10.5, radius: 3.4 },
  { id: 'drinks', kind: 'stall', x: 7.5, z: 10.5, radius: 3.4 },
];

const box = (id: string, x: number, z: number, width: number, depth: number): Collider => ({
  id,
  kind: 'box',
  minX: x - width / 2,
  maxX: x + width / 2,
  minZ: z - depth / 2,
  maxZ: z + depth / 2,
});
const circle = (id: string, x: number, z: number, r: number): Collider => ({ id, kind: 'circle', x, z, r });

const colliders: readonly Collider[] = [
  circle('fountain', fountain.x, fountain.z, fountain.radius),
  ...fences.map(
    (f): Collider => ({
      id: f.id,
      kind: 'box',
      minX: Math.min(f.x1, f.x2) - FENCE_HALF,
      maxX: Math.max(f.x1, f.x2) + FENCE_HALF,
      minZ: Math.min(f.z1, f.z2) - FENCE_HALF,
      maxZ: Math.max(f.z1, f.z2) + FENCE_HALF,
    }),
  ),
  ...gates.flatMap((g) => [
    box(`${g.id}-west`, -g.columnX, g.z, g.columnSize, g.columnSize),
    box(`${g.id}-east`, g.columnX, g.z, g.columnSize, g.columnSize),
  ]),
  ...arenas.map((a) => (a.shape === 'box' ? box(a.id, a.x, a.z, a.width, a.depth) : circle(a.id, a.x, a.z, a.radius))),
  ...stalls.map(
    (s): Collider => ({
      id: s.id,
      kind: 'box',
      minX: s.x + STALL_SOLID.minX,
      maxX: s.x + STALL_SOLID.maxX,
      minZ: s.z + STALL_SOLID.minZ,
      maxZ: s.z + STALL_SOLID.maxZ,
    }),
  ),
  ...trees.map((t, i) => circle(`tree-${i + 1}`, t.x, t.z, TREE_RADIUS)),
  ...lamps.map((l, i) => circle(`lamp-${i + 1}`, l.x, l.z, LAMP_RADIUS)),
  ...npcs.map((n) => circle(n.id, n.x, n.z, NPC_RADIUS)),
];

export const CAMPUS = {
  player,
  spawn,
  bounds,
  plaza,
  paths,
  fountain,
  gates,
  fences,
  arenas,
  stalls,
  trees,
  lamps,
  npcs,
  zones,
  colliders,
} as const satisfies World & Record<string, unknown>;
