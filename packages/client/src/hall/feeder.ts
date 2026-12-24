import { Group } from 'three';
import { PALETTE } from '../world/palette.ts';
import { ball, box, rod, Shapes } from '../world/stage.ts';

/** A friendly machine that sends shuttles for practice. */
export function createFeeder(): { readonly group: Group; shoot(): void; animate(time: number, dt: number): void } {
  const base = new Shapes();
  base.add(box(0.9, 0.16, 0.7, 0.06), PALETTE.ink, { y: 0.14 });
  for (const x of [-0.36, 0.36]) for (const z of [-0.24, 0.24]) base.add(ball(0.08, 10), 0x111827, { x, z, y: 0.08 });
  base.add(rod(0.06, 0.08, 0.6, 12), 0xcbd5e1, { y: 0.5 });
  const head = new Shapes();
  head.add(box(0.72, 0.62, 0.62, 0.16), PALETTE.gold, { y: 0 });
  head.add(box(0.56, 0.34, 0.06, 0.05), PALETTE.ink, { y: 0.06, z: 0.31 });
  for (const x of [-0.14, 0.14]) head.add(ball(0.055, 12), 0x7dfbd0, { x, y: 0.09, z: 0.345 }, 'glow');
  head.add(rod(0.1, 0.13, 0.3, 16), PALETTE.badminton, { y: -0.16, z: 0.42, rx: Math.PI / 2 });
  head.add(rod(0.05, 0.05, 0.7, 12), 0xffffff, { x: 0.2, y: 0.6, z: -0.08 });
  head.add(rod(0.05, 0.05, 0.55, 12), 0xffffff, { x: -0.1, y: 0.52, z: -0.08 });
  const group = base.build('feeder');
  const top = head.build('feeder-head');
  top.position.y = 1.15;
  group.add(top);
  group.position.set(0, 0, -4.2);
  let kick = 0;
  return {
    group,
    shoot: () => (kick = 1),
    animate(time, dt) {
      kick *= Math.exp(-7 * dt);
      top.position.z = -0.22 * kick;
      top.position.y = 1.15 + Math.sin(time * 2.4) * 0.015;
      top.rotation.x = -0.35 * kick;
    },
  };
}
