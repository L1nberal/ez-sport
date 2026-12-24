import { BACKDROP } from '@racket/shared';
import { Group, TorusGeometry } from 'three';
import { PALETTE } from './palette.ts';
import { ball, box, rod, Shapes, withStandIn } from './stage.ts';

const { promenade, southPavement } = BACKDROP;

function planter(s: Shapes, flowers: number): void {
  s.add(box(1.9, 0.6, 0.8, 0.09), PALETTE.terracotta, { y: 0.3 });
  for (let i = 0; i < 4; i++) {
    s.add(ball(0.34, 7), i % 2 ? PALETTE.leaf : PALETTE.leafDark, { x: -0.63 + i * 0.42, y: 0.72 });
    s.add(ball(0.11, 5), flowers, { x: -0.6 + i * 0.4, y: 1.02, z: i % 2 ? 0.12 : -0.1 }, 'matte', 0);
  }
}
function bin(s: Shapes): void {
  s.add(rod(0.3, 0.25, 0.85, 10), 0x2f8f6b, { y: 0.43 });
  s.add(rod(0.12, 0.33, 0.16, 10), PALETTE.gold, { y: 0.93 });
}
function umbrella(s: Shapes, color: number): void {
  s.add(rod(0.05, 0.06, 2.5, 6), PALETTE.white, { y: 1.25 });
  for (let i = 0; i < 8; i++) {
    // Eight pieces in two colours.
    s.add(rod(0.03, 0.62, 0.62, 3), i % 2 ? PALETTE.white : color, { x: Math.sin((i * Math.PI) / 4) * 0.72, z: Math.cos((i * Math.PI) / 4) * 0.72, y: 2.42, ry: (i * Math.PI) / 4, scale: [1.05, 0.75, 1.25] }, 'matte', 0);
  }
  s.add(rod(0.02, 0.95, 0.5, 12), color, { y: 2.72 }, 'matte', 0);
  s.add(rod(0.5, 0.5, 0.06, 12), PALETTE.wood, { y: 0.68 });
  for (const x of [-0.95, 0.95]) s.add(rod(0.23, 0.18, 0.4, 8), 0xf2476a, { x, y: 0.2 }); // low plastic stools
}
function bicycle(s: Shapes, color: number): void {
  for (const x of [-0.55, 0.55]) s.add(new TorusGeometry(0.33, 0.035, 4, 14), PALETTE.ink, { x, y: 0.35 }, 'matte', 0);
  for (const [x, y, rz, long] of [[-0.05, 0.62, Math.PI / 2, 0.85], [-0.28, 0.5, -0.45, 0.62], [0.16, 0.5, 0.85, 0.72], [0.48, 0.68, -0.2, 0.72]] as const) {
    s.add(rod(0.035, 0.035, long, 5), color, { x, y, rz }, 'matte', 0);
  }
  s.add(box(0.28, 0.07, 0.14, 0.03), PALETTE.woodDark, { x: -0.4, y: 0.83 }, 'matte', 0);
  s.add(rod(0.025, 0.025, 0.5, 5), PALETTE.iron, { x: 0.42, y: 1.02, rx: Math.PI / 2 }, 'matte', 0);
}

/** Small things on both pavements. Nobody can walk there, so they need no colliders. */
export function buildProps(): Group {
  const group = new Group();
  group.name = 'props';
  const line = (side: typeof promenade | typeof southPavement, edge: 1 | -1) => {
    const s = new Shapes();
    for (let i = -7; i <= 7; i++) {
      const x = i * 12 + (edge > 0 ? 9 : 8.6);
      const place = (dx: number, dz: number, ry = 0) => s.at({ x: x + dx, y: side.height, z: side.z + dz, ry });
      if (Math.abs(x) < 7) continue;
      const kind = Math.abs(i) % 4;
      if (kind === 0) umbrella(place(0, edge * 0.1), i > 0 ? PALETTE.fishball : 0x35a7e0);
      else if (kind === 1) planter(place(0, edge * 1.5), [PALETTE.gold, 0xff7aa8][i & 1]!);
      else if (kind === 2) bicycle(place(0, edge * 1.4, 0.12), [0x35c08a, 0xf2476a][(i >> 1) & 1]!);
      else planter(place(0, edge * 1.5), PALETTE.white);
      if (kind === 1) bin(place(1.6, edge * 1.5));
    }
    return s.build('street-props', false);
  };
  group.add(withStandIn('sparse', () => line(promenade, 1)), withStandIn('sparse', () => line(southPavement, -1)));
  return group;
}
