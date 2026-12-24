import { CAMPUS } from '@racket/shared';
import { Group, InstancedMesh, Matrix4, type BufferGeometry } from 'three';
import { vi } from '../i18n/vi.ts';
import { PALETTE } from './palette.ts';
import { createSign, createTwoSidedSign } from './signs.ts';
import { ball, box, finishMaterial, type Finish, matrixOf, rod, Shapes } from './stage.ts';

function instances(geometry: BufferGeometry, finish: Finish, matrices: Matrix4[], shadows: boolean): InstancedMesh {
  const mesh = new InstancedMesh(geometry, finishMaterial(finish), matrices.length);
  matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.castShadow = shadows;
  mesh.receiveShadow = true;
  return mesh;
}

export function buildFence(): Group {
  const group = new Group();
  group.name = 'fence';
  const shapes = new Shapes();
  const pillars: Matrix4[] = [];
  const bars: Matrix4[] = [];

  for (const f of CAMPUS.fences) {
    const length = Math.hypot(f.x2 - f.x1, f.z2 - f.z1);
    const ry = Math.atan2(f.x2 - f.x1, f.z2 - f.z1);
    const run = shapes.at({ x: (f.x1 + f.x2) / 2, z: (f.z1 + f.z2) / 2, ry });
    run.add(box(0.5, 0.75, length, 0.08), PALETTE.cream, { y: 0.37 });
    run.add(box(0.6, 0.12, length, 0.05), PALETTE.terracotta, { y: 0.79 });
    run.add(box(0.14, 0.12, length, 0.05), PALETTE.iron, { y: 2.12 });
    run.add(box(0.1, 0.08, length, 0.03), PALETTE.iron, { y: 1.1 });
    const at = (t: number) => ({ x: f.x1 + (f.x2 - f.x1) * t, z: f.z1 + (f.z2 - f.z1) * t, ry });
    const spans = Math.max(2, Math.round(length / 6));
    for (let i = 0; i <= spans; i++) pillars.push(matrixOf(at(i / spans)));
    const count = Math.floor(length / 0.55);
    for (let i = 0; i < count; i++) bars.push(matrixOf(at((i + 0.5) / count)));
  }

  const pillar = new Shapes()
    .add(box(0.74, 2.5, 0.74, 0.1), PALETTE.cream, { y: 1.25 })
    .add(box(0.86, 0.2, 0.86, 0.07), PALETTE.terracotta, { y: 2.5 });
  group.add(instances(pillar.geometry(), 'matte', pillars, true));
  const cap = new Shapes().add(ball(0.26, 14), PALETTE.gold, { y: 2.82 }, 'metal');
  group.add(instances(cap.geometry('metal'), 'metal', pillars, false));
  const bar = new Shapes()
    .add(rod(0.035, 0.035, 1.5, 6), PALETTE.iron, { y: 1.5 })
    .add(ball(0.075, 6), PALETTE.gold, { y: 2.26 });
  group.add(instances(bar.geometry(), 'matte', bars, true));

  for (const gate of CAMPUS.gates) {
    const south = gate.z > 0;
    const accent = south ? PALETTE.badminton : PALETTE.gold;
    const g = shapes.at({ z: gate.z });
    const span = gate.columnX * 2 + gate.columnSize;
    for (const side of [-1, 1]) {
      const x = side * gate.columnX;
      const s = gate.columnSize;
      g.add(box(s, gate.height, s, 0.16), PALETTE.cream, { x, y: gate.height / 2 });
      g.add(box(s * 1.18, 0.5, s * 1.18, 0.1), PALETTE.terracotta, { x, y: 0.25 });
      g.add(box(s * 1.02, 0.28, s * 1.02, 0.06), accent, { x, y: gate.height * 0.62 });
      // Lanterns hang inside the arch, clear of heads.
      g.add(rod(0.02, 0.02, 0.6, 5), PALETTE.woodDark, { x: x - side * 1.35, y: gate.height - 0.55 });
      g.add(ball(0.42, 14), PALETTE.lantern, { x: x - side * 1.35, y: gate.height - 1.2, scale: [1, 0.82, 1] }, 'glow', 0.2);
      g.add(rod(0.16, 0.16, 0.1, 10), PALETTE.gold, { x: x - side * 1.35, y: gate.height - 0.84 });
      g.add(rod(0.16, 0.12, 0.1, 10), PALETTE.gold, { x: x - side * 1.35, y: gate.height - 1.56 });
    }
    g.add(box(span + 1.2, 0.5, gate.columnSize * 1.3, 0.14), PALETTE.cream, { y: gate.height - 0.05 });
    g.add(box(span + 0.6, 1.5, gate.columnSize * 0.8, 0.2), accent, { y: gate.height + 0.85 });
    // Curved tiled roof in three stepped layers.
    for (let i = 0; i < 3; i++) {
      g.add(box(span + 2.2 - i * 1.5, 0.3, gate.columnSize * (1.9 - i * 0.42), 0.13), i === 1 ? PALETTE.pagoda : PALETTE.terracotta, {
        y: gate.height + 1.72 + i * 0.27,
      });
    }
    for (const side of [-1, 1]) {
      g.add(ball(0.24, 12), PALETTE.gold, { x: side * (span / 2 + 1.05), y: gate.height + 1.95 }, 'metal');
    }
    const text = south ? vi.signs.gateSouth : vi.signs.gateNorth;
    const face = createSign(text, 7.4, 1.72, south ? '#0b7f63' : '#8a3d1d', south ? '#ffe08a' : '#ffd76a');
    const sign = createTwoSidedSign(face, gate.columnSize * 0.8 + 0.06);
    sign.position.set(0, gate.height + 0.8, gate.z);
    group.add(sign);
  }
  group.add(shapes.build('fence-and-gates'));
  return group;
}
