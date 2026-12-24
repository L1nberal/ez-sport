import { CAMPUS } from '@racket/shared';
import { type BufferGeometry, CylinderGeometry, Group, LatheGeometry, TorusGeometry, Vector2 } from 'three';
import { vi } from '../i18n/vi.ts';
import { PALETTE } from './palette.ts';
import { createSign } from './signs.ts';
import { type Animate, ball, box, opening, rod, Shapes } from './stage.ts';

const arena = <Id extends (typeof CAMPUS.arenas)[number]['id']>(id: Id) =>
  CAMPUS.arenas.find((a): a is Extract<(typeof CAMPUS.arenas)[number], { id: Id }> => a.id === id)!;

/** Keeps the edges of few-sided shapes crisp. */
function faceted(geometry: BufferGeometry): BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.computeVertexNormals();
  return flat;
}

/** A striped awning sloping down towards +z. */
export function awning(shapes: Shapes, width: number, depth: number, color: number): void {
  const stripes = Math.round(width / 0.55);
  const w = width / stripes;
  for (let i = 0; i < stripes; i++) {
    const x = -width / 2 + (i + 0.5) * w;
    const tint = i % 2 === 0 ? color : PALETTE.white;
    shapes.add(box(w, 0.1, depth, 0.03), tint, { x, rx: 0.3 }, 'matte', 0);
    const front = (depth / 2) * Math.cos(0.3);
    shapes.add(rod(w / 2, w / 2, 0.1, 12), tint, { x, y: -(depth / 2) * Math.sin(0.3) - 0.06, z: front, rx: Math.PI / 2 }, 'matte', 0);
  }
}

function buildBadminton(): { group: Group; animate: Animate } {
  const a = arena('badminton');
  const group = new Group();
  group.name = a.id;
  group.position.set(a.x, 0, a.z);
  const s = new Shapes();
  const wall = 6.4;
  const front = a.depth / 2;

  s.add(box(a.width, wall, a.depth, 0.3), PALETTE.cream, { y: wall / 2 });
  s.add(box(a.width + 0.16, 0.8, a.depth + 0.16, 0.12), PALETTE.badmintonDark, { y: 0.4 });
  s.add(box(a.width + 0.5, 0.36, a.depth + 0.5, 0.14), PALETTE.badminton, { y: wall });

  // Barrel roof with ribs, closed by glazed ends.
  const r = a.depth / 2 + 0.2;
  const roof = new CylinderGeometry(r, r, a.width + 0.3, 40, 1, false, 0, Math.PI);
  s.add(roof, PALETTE.badminton, { y: wall + 0.1, rz: Math.PI / 2 }, 'matte', 0.1);
  for (let i = 0; i <= 8; i++) {
    const x = -a.width / 2 + (i / 8) * a.width;
    s.add(new TorusGeometry(r + 0.05, 0.13, 8, 36, Math.PI), PALETTE.badmintonLight, { x, y: wall + 0.1, ry: Math.PI / 2 });
  }

  // Glass front between columns.
  for (const x of [-7.6, -4.9, 4.9, 7.6]) {
    s.add(box(2.1, 3.5, 0.2, 0.3), PALETTE.glass, { x, y: 2.85, z: front + 0.02 }, 'lamp');
    s.add(box(2.36, 0.2, 0.42, 0.07), PALETTE.badminton, { x, y: 4.72, z: front + 0.08 });
    s.add(box(2.36, 0.2, 0.42, 0.07), PALETTE.stone, { x, y: 1.0, z: front + 0.08 });
    s.add(box(0.1, 3.4, 0.24, 0.03), PALETTE.white, { x, y: 2.85, z: front + 0.05 });
  }
  for (const x of [-9.3, -6.25, -3.35, 3.35, 6.25, 9.3]) {
    s.add(rod(0.26, 0.3, wall - 0.2, 14), PALETTE.white, { x, y: wall / 2, z: front + 0.02 });
  }
  // Side windows.
  for (const side of [-1, 1]) {
    for (const z of [-3.6, 0, 3.6]) {
      s.add(box(0.2, 2.2, 2.3, 0.25), PALETTE.glass, { x: side * (a.width / 2 + 0.02), y: 3.6, z }, 'lamp');
      s.add(box(0.4, 0.18, 2.6, 0.06), PALETTE.badminton, { x: side * (a.width / 2 + 0.06), y: 4.8, z });
    }
  }
  // Entrance.
  s.add(box(4.6, 3.7, 0.5, 0.25), PALETTE.badmintonDark, { y: 1.85, z: front });
  for (const side of [-1, 1]) {
    s.add(box(1.8, 3.0, 0.2, 0.14), PALETTE.warmLight, { x: side * 0.98, y: 1.6, z: front + 0.22 }, 'glow', 0.12);
    s.add(rod(0.05, 0.05, 0.9, 8), PALETTE.gold, { x: side * 0.26, y: 1.6, z: front + 0.38 }, 'metal');
    s.add(box(0.1, 3.0, 0.06, 0.02), PALETTE.badmintonDark, { x: side * 0.98, y: 1.6, z: front + 0.34 });
  }
  awning(s.at({ y: 4.05, z: front + 0.85 }), 5.6, 1.7, PALETTE.badminton);

  // Sign above the door, on a raised panel in front of the roof.
  s.add(box(10.6, 2.5, 0.36, 0.3), PALETTE.badmintonDark, { y: 6.6, z: front + 0.42 });
  group.add(s.build('badminton-hall'));
  const sign = createSign(vi.signs.badminton, 10.1, 2.05, '#0b7f63', '#b9f7d9');
  sign.position.set(0, 6.6, front + 0.62);
  group.add(sign);

  // A giant shuttlecock on the roof.
  const shuttle = new Shapes();
  shuttle.add(ball(0.62, 22), PALETTE.cream, { y: 0.35 });
  shuttle.add(rod(0.63, 0.63, 0.22, 24), PALETTE.badminton, { y: 0.55 });
  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * Math.PI * 2;
    const feather = shuttle.at({ ry: angle });
    feather.add(box(0.44, 1.9, 0.07, 0.2), PALETTE.white, { y: 1.65, z: 0.93, rx: 0.33 }, 'matte', 0.25);
    feather.add(rod(0.03, 0.03, 2.2, 5), PALETTE.creamDark, { y: 1.45, z: 0.9, rx: 0.33 });
  }
  shuttle.add(new TorusGeometry(0.83, 0.035, 6, 32), PALETTE.badminton, { y: 1.15, rx: Math.PI / 2 });
  shuttle.add(new TorusGeometry(1.0, 0.035, 6, 32), PALETTE.badminton, { y: 1.62, rx: Math.PI / 2 });
  const icon = shuttle.build('giant-shuttle');
  icon.position.set(0, wall + r + 0.05, 0);
  icon.rotation.z = 0.24;
  group.add(icon);
  return {
    group,
    animate: (time) => {
      icon.rotation.y = time * 0.35;
      icon.position.y = wall + r + 0.12 + Math.sin(time * 1.3) * 0.1;
    },
  };
}

function buildPickleball(): { group: Group; animate: Animate } {
  const a = arena('pickleball');
  const group = new Group();
  group.name = a.id;
  group.position.set(a.x, 0, a.z);
  const s = new Shapes();
  const w = a.width;
  const d = a.depth;

  s.add(box(w, 0.3, d, 0.08), PALETTE.pickleballDark, { y: 0.15 });
  const flat = (width: number, depth: number, color: number, z: number, y: number) =>
    s.add(box(width, 0.04, depth, 0.01), color, { y, z }, 'matte', 0);
  const courtW = 9.4;
  const courtD = 16.2;
  flat(courtW, courtD, PALETTE.pickleballCourt, 0, 0.31);
  flat(courtW, 5, PALETTE.kitchen, 0, 0.325);
  for (const z of [-courtD / 2, -2.5, 2.5, courtD / 2]) flat(courtW + 0.12, 0.12, PALETTE.white, z, 0.34);
  for (const side of [-1, 1]) {
    s.add(box(0.12, 0.04, courtD, 0.01), PALETTE.white, { x: (side * courtW) / 2, y: 0.34 }, 'matte', 0);
    s.add(box(0.12, 0.04, courtD / 2 - 2.5, 0.01), PALETTE.white, { y: 0.34, z: side * (courtD / 4 + 1.25) }, 'matte', 0);
    s.add(rod(0.08, 0.08, 1.2, 10), PALETTE.ink, { x: side * (courtW / 2 + 0.3), y: 0.9 });
  }
  // Net.
  s.add(box(courtW + 0.6, 0.1, 0.06, 0.02), PALETTE.white, { y: 1.42 });
  for (let i = 0; i <= 30; i++) s.add(box(0.025, 0.72, 0.02, 0.005), PALETTE.ink, { x: -4.85 + (i / 30) * 9.7, y: 1.02 }, 'matte', 0);
  for (let i = 0; i < 4; i++) s.add(box(courtW + 0.4, 0.025, 0.02, 0.005), PALETTE.ink, { y: 0.72 + i * 0.18 }, 'matte', 0);

  // Low barrier all around: the court is not open yet.
  for (const side of [-1, 1]) {
    for (const [length, along] of [[w, true], [d, false]] as const) {
      const place = (y: number, t = 0) =>
        along ? { x: t, y, z: side * (d / 2 - 0.12) } : { x: side * (w / 2 - 0.12), y, z: t, ry: Math.PI / 2 };
      s.add(box(length, 0.5, 0.16, 0.06), PALETTE.pickleball, place(0.75));
      s.add(box(length, 0.12, 0.2, 0.05), PALETTE.white, place(1.1));
      const posts = Math.round(length / 2);
      for (let i = 0; i <= posts; i++) s.add(rod(0.09, 0.09, 1.05, 8), PALETTE.white, place(0.72, -length / 2 + 0.1 + (i / posts) * (length - 0.2)));
    }
  }

  // Canopy on four posts: a gentle wave of white and cyan panels.
  const top = a.height;
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      s.add(rod(0.2, 0.26, top, 14), PALETTE.white, { x: x * (w / 2 - 0.35), y: top / 2, z: z * (d / 2 - 0.35) });
      s.add(rod(0.36, 0.42, 0.5, 14), PALETTE.pickleball, { x: x * (w / 2 - 0.35), y: 0.5, z: z * (d / 2 - 0.35) });
    }
  }
  const panels = 10;
  for (let i = 0; i < panels; i++) {
    const t = (i + 0.5) / panels - 0.5;
    const arch = Math.cos(t * Math.PI) * 1.7;
    s.add(box(15.4, 0.22, 20.6 / panels + 0.1, 0.08), i % 2 === 0 ? PALETTE.pickleball : PALETTE.white, {
      y: top + arch,
      z: t * 20.2,
      rx: Math.sin(t * Math.PI) * 0.26,
    }, 'matte', 0);
  }
  for (const side of [-1, 1]) s.add(box(0.3, 0.34, 19.2, 0.1), PALETTE.pickleballDark, { x: side * (w / 2 - 0.35), y: top - 0.1 });
  // Lamps under the canopy.
  for (const x of [-4, 4]) {
    for (const z of [-6, 0, 6]) s.add(box(0.5, 0.14, 2.4, 0.07), PALETTE.white, { x, y: top + Math.cos((z / 20.2) * Math.PI) * 1.7 - 0.24, z }, 'lamp');
  }
  s.add(box(0.36, 2.4, 10.4, 0.3), PALETTE.pickleballDark, { x: w / 2 + 0.1, y: top - 0.2 });
  group.add(s.build('pickleball-court'));

  const sign = createSign(vi.signs.pickleball, 9.9, 1.95, '#0e7490', '#c5f6ff');
  sign.rotation.y = Math.PI / 2;
  sign.position.set(w / 2 + 0.31, top - 0.2, 0);
  group.add(sign);

  // Giant pickleball with holes.
  const big = new Shapes();
  big.add(ball(1.15, 28), 0xffe14a, {}, 'matte', 0.1);
  for (let i = 0; i < 26; i++) {
    const y = 1 - (2 * (i + 0.5)) / 26;
    const ring = Math.sqrt(1 - y * y);
    const angle = i * 2.39996;
    big.add(ball(0.17, 10), 0xb98d12, { x: Math.cos(angle) * ring * 1.05, y: y * 1.05, z: Math.sin(angle) * ring * 1.05 }, 'matte', 0);
  }
  const icon = big.build('giant-pickleball');
  group.add(icon);
  return {
    group,
    animate: (time) => {
      icon.rotation.set(0.3, time * 0.5, 0);
      icon.position.set(0, top + 3.15 + Math.abs(Math.sin(time * 1.5)) * 0.35, 0);
    },
  };
}

function buildTableTennis(): { group: Group; animate: Animate } {
  const a = arena('tabletennis');
  const group = new Group();
  group.name = a.id;
  group.position.set(a.x, 0, a.z);
  const s = new Shapes();
  const r = 8.3;
  const flatTurn = Math.PI / 8; // a flat side faces the plaza
  const face = r * Math.cos(Math.PI / 8);
  const octagon = (top: number, bottom: number, height: number) => faceted(new CylinderGeometry(top, bottom, height, 8));

  s.add(octagon(8.7, 8.8, 0.7), PALETTE.stone, { y: 0.35, ry: flatTurn });
  s.add(octagon(r, r, 5.6), PALETTE.cream, { y: 3.3, ry: flatTurn });
  s.add(octagon(r + 0.12, r + 0.12, 0.5), PALETTE.pagoda, { y: 0.95, ry: flatTurn });
  s.add(octagon(r + 0.2, r + 0.2, 0.45), PALETTE.pagodaDark, { y: 6.0, ry: flatTurn });

  // Curved eaves: eight-sided profiles that sweep outwards.
  const eaves = (radius: number, height: number, inner: number) =>
    faceted(new LatheGeometry(
      [[radius, 0.32], [radius + 0.12, 0.42], [radius * 0.82, 0.75], [radius * 0.6, height * 0.5], [inner, height], [0, height]].map(
        ([x, y]) => new Vector2(x, y),
      ), 8));
  s.add(octagon(9.6, 10.1, 0.24), PALETTE.gold, { y: 6.42, ry: flatTurn });
  s.add(eaves(10.2, 3, 4.6), PALETTE.pagoda, { y: 6.2, ry: flatTurn }, 'matte', 0.1);
  s.add(octagon(4.5, 4.5, 1.7), PALETTE.cream, { y: 9.7, ry: flatTurn });
  s.add(octagon(5.4, 5.8, 0.2), PALETTE.gold, { y: 10.62, ry: flatTurn });
  s.add(eaves(5.9, 2.7, 0.7), PALETTE.pagoda, { y: 10.45, ry: flatTurn }, 'matte', 0.1);
  s.add(rod(0.2, 0.34, 0.8, 12), PALETTE.gold, { y: 13.4 }, 'metal');

  for (let i = 0; i < 8; i++) {
    const corner = s.at({ ry: (i / 8) * Math.PI * 2 + flatTurn });
    corner.add(rod(0.24, 0.28, 5.4, 12), PALETTE.pagoda, { y: 3.3, z: r + 0.02 });
    corner.add(ball(0.26, 12), PALETTE.gold, { y: 6.72, z: 10.25 }, 'metal');
    corner.add(rod(0.02, 0.02, 0.7, 5), PALETTE.woodDark, { y: 6.0, z: 9.5 });
    corner.add(ball(0.42, 14), PALETTE.lantern, { y: 5.3, z: 9.5, scale: [1, 0.85, 1] }, 'glow', 0.2);
    corner.add(rod(0.16, 0.16, 0.1, 10), PALETTE.gold, { y: 5.67, z: 9.5 });
    const wall = s.at({ ry: (i / 8) * Math.PI * 2 });
    wall.add(box(1.5, 0.8, 0.16, 0.2), PALETTE.warmLight, { y: 9.7, z: 4.5 * Math.cos(Math.PI / 8) }, 'glow');
    if (i === 6) continue; // the entrance side
    // Round moon windows.
    wall.add(rod(1.35, 1.35, 0.2, 32), PALETTE.pagoda, { y: 3.5, z: face, rx: Math.PI / 2 });
    wall.add(rod(1.12, 1.12, 0.28, 32), PALETTE.warmLight, { y: 3.5, z: face, rx: Math.PI / 2 }, 'glow');
    for (const t of [-0.5, 0, 0.5]) {
      wall.add(box(0.09, 2.2, 0.1, 0.03), PALETTE.pagodaDark, { x: t, y: 3.5, z: face + 0.15 });
      wall.add(box(2.2, 0.09, 0.1, 0.03), PALETTE.pagodaDark, { y: 3.5 + t, z: face + 0.15 });
    }
  }

  // Entrance towards the plaza (-x).
  const door = s.at({ ry: -Math.PI / 2 });
  door.add(box(4.2, 3.6, 0.4, 0.2), PALETTE.pagodaDark, { y: 2.2, z: face });
  for (const side of [-1, 1]) {
    door.add(box(1.7, 3.0, 0.2, 0.1), PALETTE.warmLight, { x: side * 0.92, y: 2.1, z: face + 0.18 }, 'glow', 0.12);
    for (const y of [1.3, 2.1, 2.9]) door.add(box(1.7, 0.09, 0.08, 0.03), PALETTE.pagodaDark, { x: side * 0.92, y, z: face + 0.31 });
    door.add(box(0.09, 3, 0.08, 0.03), PALETTE.pagodaDark, { x: side * 0.92, y: 2.1, z: face + 0.31 });
  }
  door.add(box(6.6, 2.0, 0.3, 0.25), PALETTE.pagodaDark, { y: 5.15, z: face + 0.42 });
  group.add(s.build('tabletennis-pagoda'));

  const sign = createSign(vi.signs.tabletennis, 6.2, 1.66, '#97341f', '#ffd98a');
  sign.rotation.y = -Math.PI / 2;
  sign.position.set(-face - 0.6, 5.15, 0);
  group.add(sign);

  // Crossed giant bats with a ball.
  const bats = new Shapes();
  for (const side of [-1, 1]) {
    const bat = bats.at({ z: side * 0.12, rz: side * 0.55 });
    bat.add(rod(1.05, 1.05, 0.2, 32), side > 0 ? PALETTE.fishball : PALETTE.ink, { y: 1.5, rx: Math.PI / 2 }, 'matte', 0);
    bat.add(rod(1.1, 1.1, 0.12, 32), PALETTE.wood, { y: 1.5, rx: Math.PI / 2 }, 'matte', 0);
    bat.add(box(0.34, 1.2, 0.24, 0.1), PALETTE.wood, { y: 0.1 });
  }
  bats.add(ball(0.34, 18), PALETTE.white, { y: 2.9 });
  const icon = bats.build('giant-bats');
  icon.position.y = 14.1;
  group.add(icon);
  return { group, animate: (time) => void (icon.rotation.y = time * 0.4) };
}

export function buildArenas(): { group: Group; animate: Animate } {
  const arenas = [buildBadminton(), buildPickleball(), buildTableTennis()];
  const group = new Group();
  group.name = 'arenas';
  for (const a of arenas) group.add(a.group);
  return { group: opening(group), animate: (time, dt) => arenas.forEach((a) => a.animate(time, dt)) };
}

