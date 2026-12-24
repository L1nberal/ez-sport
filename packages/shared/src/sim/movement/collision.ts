export interface Bounds {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export type Collider =
  | { readonly id: string; readonly kind: 'circle'; readonly x: number; readonly z: number; readonly r: number }
  | ({ readonly id: string; readonly kind: 'box' } & Bounds);

export interface World {
  readonly bounds: Bounds;
  readonly colliders: readonly Collider[];
}

export interface Body {
  x: number;
  z: number;
  vx: number;
  vz: number;
}

/** Repeated because leaving one solid can push the body into its neighbour. */
const PASSES = 4;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** Distance from a point to a solid's surface (negative inside) and the direction straight out of it. */
function surface(c: Collider, x: number, z: number): { distance: number; nx: number; nz: number } {
  if (c.kind === 'circle') {
    const dx = x - c.x;
    const dz = z - c.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    return d === 0 ? { distance: -c.r, nx: 0, nz: 1 } : { distance: d - c.r, nx: dx / d, nz: dz / d };
  }
  const dx = x - clamp(x, c.minX, c.maxX);
  const dz = z - clamp(z, c.minZ, c.maxZ);
  const d = Math.sqrt(dx * dx + dz * dz);
  if (d > 0) return { distance: d, nx: dx / d, nz: dz / d };

  const west = x - c.minX;
  const east = c.maxX - x;
  const north = z - c.minZ;
  const south = c.maxZ - z;
  const nearest = Math.min(west, east, north, south);
  if (nearest === west) return { distance: -west, nx: -1, nz: 0 };
  if (nearest === east) return { distance: -east, nx: 1, nz: 0 };
  if (nearest === north) return { distance: -north, nx: 0, nz: -1 };
  return { distance: -south, nx: 0, nz: 1 };
}

/** Distance from a point to the nearest solid. Negative inside one. Ignores the outer bounds. */
export function clearance(x: number, z: number, world: Pick<World, 'colliders'>): number {
  let nearest = Infinity;
  for (const c of world.colliders) nearest = Math.min(nearest, surface(c, x, z).distance);
  return nearest;
}

/** Whether a body of this radius fits at a point, allowing `tolerance` metres of overlap. */
export function isFree(x: number, z: number, radius: number, world: World, tolerance = 0): boolean {
  const reach = radius - tolerance;
  const { minX, maxX, minZ, maxZ } = world.bounds;
  return (
    x >= minX + reach && x <= maxX - reach && z >= minZ + reach && z <= maxZ - reach &&
    clearance(x, z, world) >= reach
  );
}

/** Pushes a round body out of solids and into the bounds, keeping only speed along the surfaces it touches. */
export function resolveCollisions(body: Readonly<Body>, radius: number, world: World): Body {
  let { x, z, vx, vz } = body;
  const { bounds } = world;

  for (let pass = 0; pass < PASSES; pass++) {
    let moved = false;
    for (const c of world.colliders) {
      const { distance, nx, nz } = surface(c, x, z);
      if (distance >= radius) continue;
      x += nx * (radius - distance);
      z += nz * (radius - distance);
      const into = vx * nx + vz * nz;
      if (into < 0) {
        vx -= into * nx;
        vz -= into * nz;
      }
      moved = true;
    }
    const insideX = clamp(x, bounds.minX + radius, bounds.maxX - radius);
    const insideZ = clamp(z, bounds.minZ + radius, bounds.maxZ - radius);
    if (insideX !== x) {
      if (vx * (insideX - x) < 0) vx = 0;
      x = insideX;
      moved = true;
    }
    if (insideZ !== z) {
      if (vz * (insideZ - z) < 0) vz = 0;
      z = insideZ;
      moved = true;
    }
    if (!moved) break;
  }
  return { x, z, vx, vz };
}
