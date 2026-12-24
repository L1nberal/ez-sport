import { CAMPUS } from '@racket/shared';
import { BufferGeometry, Float32BufferAttribute, LineBasicMaterial, LineSegments } from 'three';

/** Outlines of everything solid and of the playable area, for checking them against what is drawn. */
export function createColliderOutlines(): LineSegments {
  const points: number[] = [];
  const loop = (corners: (readonly [number, number])[]) => {
    corners.forEach(([x, z], i) => {
      const [nx, nz] = corners[(i + 1) % corners.length]!;
      for (const y of [0.1, 1.2]) points.push(x, y, z, nx, y, nz);
      points.push(x, 0.1, z, x, 1.2, z);
    });
  };
  const box = (b: { minX: number; maxX: number; minZ: number; maxZ: number }) =>
    loop([[b.minX, b.minZ], [b.maxX, b.minZ], [b.maxX, b.maxZ], [b.minX, b.maxZ]]);
  box(CAMPUS.bounds);
  for (const c of CAMPUS.colliders) {
    if (c.kind === 'box') box(c);
    else loop(Array.from({ length: 24 }, (_, i) => [c.x + Math.sin((i / 12) * Math.PI) * c.r, c.z + Math.cos((i / 12) * Math.PI) * c.r] as const));
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
  const lines = new LineSegments(geometry, new LineBasicMaterial({ color: 0xff0066, depthTest: false }));
  lines.renderOrder = 10;
  return lines;
}
