import { BACKDROP, CAMPUS, clearance } from '@racket/shared';
import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  type IUniform,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
} from 'three';
import type { Quality } from '../engine/quality.ts';
import { PALETTE } from './palette.ts';
import { softShadows } from './softShadow.ts';
import { type Animate, ball, matrixOf, mirrored, onDetail, rod, scatter, seeThrough, Shapes, standIn } from './stage.ts';

/** A vertex-coloured material that leans in the wind, more the higher a point is above its root. */
function swaying(time: IUniform<number>, strength: number): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.windTime = time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float windTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec2 root = instanceMatrix[3].xz;
          float gust = sin(windTime * 1.6 + root.x * 0.35 + root.y * 0.22) + 0.4 * sin(windTime * 3.7 + root.x * 1.3);
          transformed.xz += vec2(gust, gust * 0.6) * max(transformed.y, 0.0) * ${strength.toFixed(4)};
        #endif`,
      );
  };
  material.customProgramCacheKey = () => `sway-${strength}`;
  return material;
}

function crown(detail: number): BufferGeometry {
  const s = new Shapes();
  for (const [x, y, z, r, color] of [
    [0, 3.15, 0, 1.55, PALETTE.leaf],
    [0.95, 2.85, 0.45, 1.1, PALETTE.leafDark],
    [-0.95, 2.9, 0.25, 1.15, PALETTE.leaf],
    [0.1, 2.8, -0.95, 1.1, PALETTE.leafDark],
    [0.25, 4.25, 0.1, 1.12, PALETTE.leaf],
    [-0.35, 3.75, 0.65, 0.9, 0x6cc458],
  ] as const) {
    s.add(ball(r, detail), color, { x, y, z, scale: [1, 0.9, 1] }, 'matte', 0.45);
  }
  return s.geometry();
}

/** Three curved blades. */
function tuft(): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const low = new Color(PALETTE.grassDark);
  const high = new Color(PALETTE.grassLight);
  for (let i = 0; i < 3; i++) {
    const angle = i * 2.1;
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
    const [ox, oz] = [dz * 0.07, dx * 0.07];
    const tall = 0.26 + i * 0.05;
    const w = 0.035;
    positions.push(ox - dx * w, 0, oz - dz * w, ox + dx * w, 0, oz + dz * w, ox + dz * 0.12, tall, oz - dx * 0.12);
    for (let v = 0; v < 3; v++) normals.push(0, 1, 0); // lit like the lawn below
    colors.push(...low.toArray(), ...low.toArray(), ...high.toArray());
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return geometry;
}

function onLawn(x: number, z: number, room: number): boolean {
  if (Math.hypot(x - CAMPUS.plaza.x, z - CAMPUS.plaza.z) < CAMPUS.plaza.radius + 0.5 + room) return false;
  for (const p of CAMPUS.paths) {
    if (Math.abs(x - p.x) < p.width / 2 + 0.2 + room && Math.abs(z - p.z) < p.depth / 2 + 0.2 + room) return false;
  }
  return Math.abs(z) < 35.5 && clearance(x, z, CAMPUS) > 0.1 + room;
}

export function buildPlants(quality: Quality): { group: Group; animate: Animate } {
  const group = new Group();
  group.name = 'plants';
  const time: IUniform<number> = { value: 0 };
  const random = scatter(404);
  const tint = new Color();

  const add = (geometry: BufferGeometry, material: MeshStandardMaterial, matrices: Matrix4[], shadow: boolean) => {
    const mesh = new InstancedMesh(geometry, material, matrices.length);
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  // Trees people walk around.
  const trees = CAMPUS.trees.map((t) => matrixOf({ ...t, ry: random() * 6.3, scale: 0.98 + random() * 0.28 }));
  const leaves = swaying(time, 0.011);
  const crowns = add(crown(quality.bloom ? 16 : 11), seeThrough(swaying(time, 0.011)), trees, true);
  standIn(crowns, 'plain', crown(6));
  const patches = softShadows([
    ...CAMPUS.trees.map((t) => matrixOf({ x: t.x, z: t.z, y: 0.045, scale: 3.4 })),
    ...[...CAMPUS.npcs, ...CAMPUS.stalls.map((s) => ({ x: s.x, z: s.z - 1.4 }))].map(({ x, z }) => matrixOf({ x, z, y: 0.05 })),
  ]);
  patches.visible = false;
  onDetail('plain', (on) => (patches.visible = on));
  group.add(patches);
  trees.forEach((_, i) => crowns.setColorAt(i, tint.setHSL(0.27 + random() * 0.06, 0.25, 0.86 + random() * 0.1)));
  const trunk = new Shapes()
    .add(rod(0.2, 0.36, 2.6, 12), PALETTE.trunk, { y: 1.3 })
    .add(rod(0.36, 0.5, 0.35, 12), PALETTE.trunk, { y: 0.17 })
    .add(rod(0.09, 0.13, 1.1, 8), PALETTE.trunk, { x: 0.42, y: 2.2, rz: -0.75 });
  add(trunk.geometry(), seeThrough(new MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })), trees, true);

  // A soft belt of trees outside the fence hides the empty distance.
  const belt: Matrix4[] = [];
  for (let i = 0; i < 230; i++) {
    const angle = random() * Math.PI * 2;
    const x = Math.sin(angle) * (52 + random() * 52);
    const z = Math.cos(angle) * (50 + random() * 52);
    if (z < 0 ? z < -38 : z > 38 && z < 58) continue; // streets and river
    if (Math.abs(x) < 50 && Math.abs(z) < 60) continue; // leaves room for the camera
    if (BACKDROP.towers.some((t) => Math.hypot(t.x - x, t.z - z) < 14)) continue;
    belt.push(matrixOf({ x, y: -1.4, z, ry: random() * 6.3, scale: 1.5 + random() * 1.5 }));
  }
  // More of them on the far bank, in front of the city. Nobody gets close, so they are simpler.
  const opposite: Matrix4[] = [];
  for (let i = 0; i < 90; i++) {
    opposite.push(matrixOf({ x: (random() - 0.5) * 400, y: -1.6, z: BACKDROP.river.z - BACKDROP.river.depth / 2 - 4 - random() * 5, ry: random() * 6.3, scale: 0.8 + random() * 0.7 }));
  }
  // Two halves, so the one behind the camera is not drawn.
  const far = crown(7);
  mirrored(add(crown(5), leaves, opposite, false));
  const farSimple = crown(5);
  for (const north of [true, false]) standIn(add(far, leaves, belt.filter((m) => m.elements[14]! < 0 === north), false), 'sparse', farSimple);

  // Grass and flowers.
  const lawnSpots = (count: number, room: number, scale: () => number) => {
    const spots: Matrix4[] = [];
    for (let tries = 0; spots.length < count && tries < count * 6; tries++) {
      const x = (random() - 0.5) * 83;
      const z = (random() - 0.5) * 71;
      if (onLawn(x, z, room)) spots.push(matrixOf({ x, z, ry: random() * 6.3, scale: scale() }));
    }
    return spots;
  };
  const blades = swaying(time, 0.16);
  blades.side = 2;
  /** Meshes that thin out, a few plants with each frame. */
  const thinning: { mesh: InstancedMesh; all: number; wanted: number }[] = [];
  const thin = (mesh: InstancedMesh) => {
    const entry = { mesh, all: mesh.count, wanted: mesh.count };
    let [sparse, plain] = [false, false];
    const count = () => (entry.wanted = Math.ceil(entry.all / (plain ? 4 : sparse ? 2 : 1)));
    onDetail('sparse', (on) => ((sparse = on), count()));
    onDetail('plain', (on) => ((plain = on), count()));
    thinning.push(entry);
    return mesh;
  };
  thin(add(tuft(), blades, lawnSpots(quality.grassTufts, 0, () => 0.8 + random() * 0.9), false));

  const round = quality.bloom ? 5 : 4;
  const flower = new Shapes().add(rod(0.012, 0.016, 0.3, 4), PALETTE.leafDark, { y: 0.15 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    flower.add(ball(0.062, round), PALETTE.white, { x: Math.cos(a) * 0.075, y: 0.32, z: Math.sin(a) * 0.075, scale: [1, 0.55, 1] }, 'matte', 0);
  }
  flower.add(ball(0.05, round), PALETTE.gold, { y: 0.345 }, 'matte', 0);
  const flowers = lawnSpots(quality.flowers, 0.1, () => 1 + random() * 0.8);
  const flowerMesh = thin(add(flower.geometry(), swaying(time, 0.12), flowers, false));
  const tints = [0xffffff, 0xffb3cc, 0xffe38a, 0xc9b6ff, 0xff9a8a];
  flowers.forEach((_, i) => flowerMesh.setColorAt(i, tint.set(tints[Math.floor(random() * tints.length)]!)));

  // Hazy hills far away.
  const hills = new Shapes();
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2 + random() * 0.25;
    const distance = 150 + random() * 45;
    const width = 30 + random() * 26;
    if (Math.cos(angle) * distance < -20) continue; // the city stands there
    hills.add(ball(1, 20), i % 2 === 0 ? PALETTE.hill : PALETTE.hillFar, {
      x: Math.sin(angle) * distance,
      z: Math.cos(angle) * distance,
      y: -4,
      ry: angle,
      scale: [width, 14 + random() * 17, width * 0.6],
    });
  }
  group.add(hills.build('hills', false));

  return {
    group,
    animate(now, dt) {
      time.value = now;
      for (const { mesh, all, wanted } of thinning) {
        if (mesh.count === wanted) continue;
        const step = now < 1 ? all : Math.max(1, Math.ceil(all * dt));
        mesh.count = mesh.count < wanted ? Math.min(wanted, mesh.count + step) : Math.max(wanted, mesh.count - step);
      }
    },
  };
}
