import { BACKDROP } from '@racket/shared';
import { BufferAttribute, type BufferGeometry, Color, Group, type Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry } from 'three';
import type { Quality } from '../engine/quality.ts';
import { halos, lightPools, type Pool } from './lamps.ts';
import { PALETTE } from './palette.ts';
import { ball, box, fewer, matrixOf, mirrored, repeat, rod, scatter, Shapes, simpler } from './stage.ts';

const { roads, promenade, southPavement, river } = BACKDROP;
/** Details are drawn this far to each side. Beyond it they would vanish in the haze. */
const REACH = 132;
const LAMP_STEP = 12;
const LAMP_HEIGHT = 5.4;

/** A flat rectangle lying on the ground. */
const flat = (width: number, depth: number) => new PlaneGeometry(width, depth).rotateX(-Math.PI / 2);

function addRoad(s: Shapes, road: (typeof roads)[number]): void {
  const half = road.depth / 2;
  s.add(flat(road.width, road.depth), PALETTE.asphalt, { z: road.z, y: 0.02 }, 'matte', 0);
  for (const side of [-1, 1]) {
    s.add(box(REACH * 2, 0.2, 0.34, 0.06), PALETTE.stone, { z: road.z + side * (half - 0.1), y: 0.07 }, 'matte', 0);
    s.add(flat(REACH * 2, 0.13), PALETTE.white, { z: road.z + side * (half - 0.65), y: 0.035 }, 'matte', 0);
  }
  for (let x = -REACH; x <= REACH; x += 8) {
    if (Math.abs(x) > 6) s.add(flat(3.6, 0.2), PALETTE.gold, { x, z: road.z, y: 0.035 }, 'matte', 0);
  }
  // A crossing in front of the gate.
  for (let i = 0; i < 9; i++) s.add(flat(0.62, road.depth - 2), PALETTE.white, { x: (i - 4) * 1.05, z: road.z, y: 0.036 }, 'matte', 0);
}

/** A long palm leaf that rises, then bends down. Drawn once for each side. */
function leaf(length: number, under: boolean): BufferGeometry {
  const geometry = new PlaneGeometry(1, 1, 2, fewer(7, 3));
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const across = position.getX(i) * 2;
    const along = 0.5 - position.getY(i);
    const wide = 0.52 * Math.sin(Math.PI * Math.min(1, along * 0.93 + 0.07)) ** 0.7;
    const y = 0.75 * along - 2.1 * along * along - Math.abs(across) * wide * 0.45;
    position.setXYZ(i, -across * wide, y, along * length);
  }
  if (under) {
    const index = geometry.getIndex()!;
    for (let i = 0; i < index.count; i += 3) {
      const first = index.getX(i);
      index.setX(i, index.getX(i + 1));
      index.setX(i + 1, first);
    }
  }
  geometry.computeVertexNormals();
  return geometry;
}

function palm(): BufferGeometry {
  const s = new Shapes();
  for (let i = 0; i < 6; i++) {
    s.add(rod(0.15 - i * 0.012, 0.19 - i * 0.012, 1.0, 9), i % 2 === 0 ? 0xb58a5c : 0xa67c50, { x: i * i * 0.022, y: 0.45 + i * 0.92, rz: -0.03 * i }, 'matte', 0.3);
  }
  const top = s.at({ x: 0.66, y: 5.7 });
  for (let i = 0; i < 9; i++) {
    const frond = top.at({ ry: (i / 9) * Math.PI * 2 });
    const lift = i % 2 === 0 ? 0.25 : -0.05;
    const color = i % 2 === 0 ? PALETTE.leaf : PALETTE.leafDark;
    for (const under of [false, true]) frond.add(leaf(2.7 + lift, under), color, { y: 0.1 + lift }, 'matte', 0.25);
  }
  for (let i = 0; i < 3; i++) top.add(ball(0.17, 8), 0x9a7a3a, { x: Math.cos(i * 2.1) * 0.24, y: -0.18, z: Math.sin(i * 2.1) * 0.24 });
  return s.geometry();
}

function bench(): BufferGeometry {
  const s = new Shapes();
  for (const x of [-0.75, 0.75]) s.add(box(0.12, 0.44, 0.5, 0.04), PALETTE.iron, { x, y: 0.22 });
  for (const z of [-0.18, 0, 0.18]) s.add(box(1.9, 0.07, 0.15, 0.03), PALETTE.wood, { y: 0.47, z });
  for (const y of [0.68, 0.86]) s.add(box(1.9, 0.13, 0.06, 0.03), PALETTE.wood, { y, z: 0.27 });
  return s.geometry();
}

/** Both roads, the riverside promenade, and the stone walls of Sông Hàn. */
export function buildStreets(quality: Quality): Group {
  const group = new Group();
  group.name = 'streets';
  const s = new Shapes();
  for (const road of roads) addRoad(s, road);

  // Pavements in two tones, with a band of terracotta on the promenade.
  for (const p of [promenade, southPavement]) {
    const out = Math.sign(p.z);
    s.add(flat(p.width, p.depth), PALETTE.cream, { z: p.z, y: p.height }, 'matte', 0);
    s.add(flat(REACH * 2, 0.5), PALETTE.terracotta, { z: p.z - out * 0.9, y: p.height + 0.012 }, 'matte', 0);
    for (let x = -REACH; x <= REACH; x += 3) s.add(flat(0.07, p.depth), PALETTE.stone, { x, z: p.z, y: p.height + 0.006 }, 'matte', 0);
  }

  // Railing above the water.
  const edge = promenade.z - promenade.depth / 2;
  const rail = s.at({ z: edge + 0.35, y: promenade.height });
  rail.add(box(REACH * 2, 0.14, 0.26, 0.05), PALETTE.white, { y: 1.1 }, 'matte', 0);
  rail.add(box(REACH * 2, 0.2, 0.34, 0.06), PALETTE.stone, { y: 0.1 }, 'matte', 0);
  rail.add(box(REACH * 2, 0.06, 0.08, 0.02), PALETTE.white, { y: 0.62 }, 'matte', 0);
  group.add(s.build('streets', false));

  const posts: Matrix4[] = [];
  for (let x = -REACH; x <= REACH; x += 2) posts.push(matrixOf({ x, y: promenade.height, z: edge + 0.35 }));
  const post = () =>
    new Shapes()
      .add(rod(0.07, 0.11, 1.1, 8), PALETTE.white, { y: 0.55 })
      .add(ball(0.12, 6), PALETTE.gold, { y: 1.24 }, 'matte', 0)
      .geometry();
  group.add(repeat(post(), 'matte', posts, false, ['sparse', simpler(post)]));

  // Quay walls on both banks, seen above the water and in it.
  const walls = new Shapes();
  for (const side of [-1, 1]) {
    const z = river.z + side * (river.depth / 2);
    walls.add(box(river.width, 2.4, 0.5, 0.1), PALETTE.stoneDark, { y: -1.1, z: z + side * 0.24 }, 'matte', 0.4);
    walls.add(box(river.width, 0.3, 0.8, 0.1), PALETTE.stone, { y: side > 0 ? 0.02 : 0.1, z: z + side * 0.3 }, 'matte', 0);
  }
  group.add(mirrored(walls.build('quay', false)));

  // Lamps on both pavements and on the far bank.
  const lamps: { x: number; z: number; far: boolean }[] = [];
  for (let x = -REACH + 6; x <= REACH; x += LAMP_STEP) {
    if (Math.abs(x) < 4) continue;
    lamps.push({ x, z: edge + 1, far: false }, { x, z: southPavement.z + 1.4, far: false });
    lamps.push({ x: x + 5, z: river.z - river.depth / 2 - 2, far: true });
  }
  const stand = () => new Shapes()
    .add(rod(0.16, 0.22, 0.5, 8), PALETTE.iron, { y: 0.25 })
    .add(rod(0.05, 0.08, LAMP_HEIGHT, 8), PALETTE.iron, { y: LAMP_HEIGHT / 2 })
    .add(rod(0.04, 0.04, 1.3, 6), PALETTE.iron, { y: LAMP_HEIGHT - 0.35, rx: Math.PI / 2 })
    .add(rod(0.05, 0.2, 0.14, 10), PALETTE.gold, { y: LAMP_HEIGHT + 0.05 })
    .geometry();
  const light = new Shapes();
  for (const z of [-0.65, 0.65]) light.add(ball(0.27, 8), PALETTE.cream, { y: LAMP_HEIGHT - 0.62, z }, 'lamp');
  const places = lamps.map((l) => matrixOf({ x: l.x, z: l.z, y: 0.1 }));
  group.add(repeat(stand(), 'matte', places, false, ['sparse', simpler(stand)]), mirrored(repeat(light.geometry('lamp'), 'lamp', places)));
  const pools: Pool[] = lamps.filter((l) => !l.far).map((l) => ({ x: l.x, z: l.z, r: 6.5, y: promenade.height + 0.03 }));
  group.add(lightPools(pools));
  if (!quality.bloom) group.add(halos(lamps.map((l) => [l.x, LAMP_HEIGHT - 0.5, l.z, l.far ? 2.4 : 1.7])));

  // Palms and benches between the lamps.
  const random = scatter(88);
  const palms: Matrix4[] = [];
  const seats: Matrix4[] = [];
  for (let x = -REACH; x <= REACH; x += LAMP_STEP) {
    if (Math.abs(x) < 7) continue;
    palms.push(matrixOf({ x, y: promenade.height, z: promenade.z + 1.4, ry: random() * 6.3, scale: 0.9 + random() * 0.3 }));
    palms.push(matrixOf({ x: x + 4, y: southPavement.height, z: southPavement.z + 1.5, ry: random() * 6.3, scale: 0.9 + random() * 0.3 }));
    seats.push(matrixOf({ x: x + 3, y: promenade.height, z: promenade.z - 0.5 }));
  }
  group.add(repeat(palm(), 'matte', palms, false, ['sparse', simpler(palm)]), repeat(bench(), 'matte', seats, false, ['sparse', simpler(bench)]));
  return group;
}

/** Lawn with patches of light and dark, leaving out the river. */
export function buildLawn(): Group {
  const group = new Group();
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  const [dark, light, base, mixed] = [new Color(PALETTE.grassDark), new Color(PALETTE.grassLight), new Color(PALETTE.grass), new Color()];
  const north = river.z - river.depth / 2;
  const south = river.z + river.depth / 2;
  for (const [from, to] of [[south, 300], [-300, north]] as const) {
    const geometry = new PlaneGeometry(river.width, to - from, 128, Math.round((to - from) / 5));
    geometry.rotateX(-Math.PI / 2).translate(0, 0, (from + to) / 2);
    const position = geometry.getAttribute('position');
    const colors = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
      const [x, z] = [position.getX(i), position.getZ(i)];
      const patches = Math.sin(x * 0.13 + Math.sin(z * 0.09) * 2) * Math.cos(z * 0.11 + Math.sin(x * 0.07) * 2);
      mixed.copy(base).lerp(patches > 0 ? light : dark, Math.abs(patches) * 0.5).toArray(colors, i * 3);
    }
    geometry.setAttribute('color', new BufferAttribute(colors, 3));
    const mesh = new Mesh(geometry, material);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
