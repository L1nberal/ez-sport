import { CAMPUS } from '@racket/shared';
import { Group, type Mesh, TorusGeometry } from 'three';
import { vi } from '../i18n/vi.ts';
import { awning } from './arenas.ts';
import { PALETTE } from './palette.ts';
import { createSign } from './signs.ts';
import { ball, box, rod, Shapes, withStandIn } from './stage.ts';

export function buildStalls(): Group {
  const group = new Group();
  group.name = 'stalls';
  const signs: Mesh[] = [];
  const carts = () => {
    signs.length = 0;
    const shapes = new Shapes();
    for (const stall of CAMPUS.stalls) {
      const fish = stall.id === 'fishball';
      const color = fish ? PALETTE.fishball : PALETTE.drinks;
      const s = shapes.at({ x: stall.x, z: stall.z });

      // Cart.
      s.add(box(3.1, 1.0, 1.7, 0.16), color, { y: 0.95 });
      s.add(box(3.14, 0.22, 1.74, 0.08), PALETTE.white, { y: 0.78 });
      s.add(box(3.4, 0.14, 2.0, 0.06), PALETTE.wood, { y: 1.5 });
      for (const x of [-1, 1]) {
        s.add(new TorusGeometry(0.36, 0.09, 8, 22), PALETTE.ink, { x: x * 0.95, y: 0.45, z: 0.92 });
        s.add(rod(0.09, 0.09, 0.14, 10), PALETTE.gold, { x: x * 0.95, y: 0.45, z: 0.92, rx: Math.PI / 2 });
        for (let i = 0; i < 3; i++) s.add(box(0.04, 0.66, 0.05, 0.02), PALETTE.stone, { x: x * 0.95, y: 0.45, z: 0.92, rz: (i * Math.PI) / 3 });
        for (const z of [-0.8, 0.8]) s.add(rod(0.06, 0.06, 1.9, 8), PALETTE.white, { x: x * 1.5, y: 2.35, z });
      }
      awning(s.at({ y: 3.32, z: 0.1 }), 3.85, 2.5, color);

      if (fish) {
        // Steaming pot and trays of skewers.
        s.add(rod(0.46, 0.4, 0.42, 20), PALETTE.stoneDark, { x: -0.95, y: 1.76, z: 0.1 }, 'metal');
        s.add(rod(0.4, 0.4, 0.05, 20), 0xe88a2e, { x: -0.95, y: 1.95, z: 0.1 });
        for (let i = 0; i < 7; i++) {
          const x = -0.1 + i * 0.24;
          s.add(rod(0.018, 0.018, 0.85, 5), PALETTE.wood, { x, y: 1.95, z: 0.35, rx: -0.5 });
          for (let j = 0; j < 3; j++) {
            s.add(ball(0.115, 10), i % 2 === 0 ? 0xf3a849 : 0xe06a3a, { x, y: 1.85 + j * 0.17, z: 0.41 - j * 0.094 });
          }
        }
      } else {
        // Row of iced tea cups and a big jar.
        s.add(rod(0.4, 0.4, 0.8, 20), 0xf6b63c, { x: -1.0, y: 1.98, z: 0 }, 'glass');
        s.add(rod(0.43, 0.43, 0.1, 20), PALETTE.white, { x: -1.0, y: 2.42, z: 0 });
        for (let i = 0; i < 5; i++) {
          const x = -0.25 + i * 0.36;
          s.add(rod(0.15, 0.11, 0.4, 14), i % 2 === 0 ? 0xf8b83a : 0xf5933a, { x, y: 1.77, z: 0.4 }, 'glass');
          s.add(rod(0.16, 0.16, 0.04, 14), PALETTE.white, { x, y: 1.98, z: 0.4 });
          s.add(rod(0.022, 0.022, 0.4, 6), color, { x: x + 0.04, y: 2.14, z: 0.4, rz: -0.15 });
          s.add(ball(0.09, 8), 0x9bd33a, { x: x + 0.12, y: 2.03, z: 0.46 });
        }
      }
      // Paper lanterns under the awning.
      for (const x of [-1.6, 1.6]) {
        s.add(ball(0.22, 12), x < 0 ? PALETTE.lantern : PALETTE.warmLight, { x, y: 2.55, z: 1.15, scale: [1, 0.85, 1] }, 'glow', 0.15);
        s.add(rod(0.012, 0.012, 0.35, 4), PALETTE.woodDark, { x, y: 2.85, z: 1.15 });
      }
      s.add(box(3.3, 0.92, 0.14, 0.2), PALETTE.woodDark, { y: 3.95, z: 0.35 });

      const sign = createSign(vi.signs[stall.id], 3.2, 0.86, fish ? '#c2284b' : '#4d8f12', '#fff1b8');
      sign.position.set(stall.x, 3.95, stall.z + 0.44);
      signs.push(sign);
    }
    return shapes.build('stall-carts');
  };
  group.add(withStandIn('plain', carts), ...signs);
  return group;
}
