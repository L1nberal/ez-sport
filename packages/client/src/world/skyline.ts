import { BACKDROP } from '@racket/shared';
import { Group, InstancedMesh, LatheGeometry, type Matrix4, PlaneGeometry, Vector2 } from 'three';
import { vi } from '../i18n/vi.ts';
import { PALETTE } from './palette.ts';
import { createSign } from './signs.ts';
import { ball, box, finishMaterial, matrixOf, mirrored, onDetail, rod, scatter, Shapes } from './stage.ts';

type Tower = (typeof BACKDROP.towers)[number];
const find = (id: Tower['id']) => BACKDROP.towers.find((t) => t.id === id)!;

const lathe = (points: readonly (readonly [number, number])[], sides: number) =>
  new LatheGeometry(points.map(([r, y]) => new Vector2(r, y)), sides);

/** Collects window panes. Some rooms stay dark at night. */
class Windows {
  readonly #lit: Matrix4[] = [];
  readonly #dark: Matrix4[] = [];
  readonly #random = scatter(1975);

  /** Rows of panes on a wall that looks along `ry`, `out` metres from (x, z). */
  wall(x: number, z: number, ry: number, out: number, width: number, from: number, to: number, columns: number, rows: number, dark = 0.34): void {
    const [w, h] = [width / columns, (to - from) / rows];
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const along = (column + 0.5) * w - width / 2;
        this.pane(x + Math.cos(ry) * along + Math.sin(ry) * out, from + (row + 0.5) * h, z - Math.sin(ry) * along + Math.cos(ry) * out, ry, w * 0.68, h * 0.6, dark);
      }
    }
  }

  pane(x: number, y: number, z: number, ry: number, width: number, height: number, dark = 0.34): void {
    (this.#random() < dark ? this.#dark : this.#lit).push(matrixOf({ x, y, z, ry, scale: [width, height, 1] }));
  }

  build(): Group {
    const group = new Group();
    for (const [finish, places] of [['lamp', this.#lit], ['glass', this.#dark]] as const) {
      const pane = new Shapes().add(new PlaneGeometry(1, 1), finish === 'lamp' ? PALETTE.glass : 0x5d8db0, {}, finish, 0);
      const mesh = new InstancedMesh(pane.geometry(finish), finishMaterial(finish), places.length);
      places.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.name = `windows-${finish}`;
      group.add(mesh);
    }
    return group;
  }
}

/** The round administrative centre: a glass column that swells and narrows, with a crown. */
function hanhChinh(s: Shapes, windows: Windows): void {
  const t = find('hanh-chinh');
  const h = t.height;
  const profile = [[6.6, 0], [7.3, 0.12], [7.8, 0.3], [7.7, 0.48], [7.0, 0.68], [5.9, 0.86], [5.2, 0.95]] as const;
  const radius = (y: number) => {
    const at = y / h;
    const i = Math.max(1, profile.findIndex(([, p]) => p >= at));
    const [a, b] = [profile[i - 1]!, profile[i]!];
    return a[0] + (b[0] - a[0]) * ((at - a[1]) / (b[1] - a[1]));
  };
  const place = s.at({ x: t.x, z: t.z });
  place.add(lathe(profile.map(([r, y]) => [r, y * h]), 36), 0x8fc3dc, {}, 'matte', 0.2);
  place.add(rod(9.4, 9.8, 3, 36), PALETTE.white, { y: 1.5 });
  const floors = 19;
  for (let floor = 1; floor <= floors; floor++) {
    const y = 2.5 + (floor / floors) * (h * 0.95 - 3.4);
    const r = radius(y);
    place.add(rod(r + 0.22, r + 0.22, 0.3, 36), PALETTE.white, { y }, 'matte', 0);
    if (floor === floors) break;
    const next = y + 1.25;
    for (let i = -6; i <= 6; i++) {
      const angle = i * 0.25;
      windows.pane(t.x + Math.sin(angle) * (radius(next) + 0.12), next, t.z + Math.cos(angle) * (radius(next) + 0.12), angle, 1.35, 1.5, 0.28);
    }
  }
  place.add(rod(3.6, 5.2, 2.6, 36), PALETTE.white, { y: h * 0.95 + 1.2 });
  place.add(rod(5.4, 5.4, 0.35, 36), PALETTE.warmLight, { y: h * 0.95 + 0.1 }, 'glow', 0);
  place.add(rod(0.12, 0.3, 7, 8), PALETTE.white, { y: h + 3.5 });
}

/** A slim blue slab with a white frame and a lit crown. */
function novotel(s: Shapes, windows: Windows): void {
  const t = find('novotel');
  const place = s.at({ x: t.x, z: t.z });
  const front = t.depth / 2;
  place.add(box(t.width, t.height, t.depth, 0.4), 0x5f93c9, { y: t.height / 2 });
  place.add(box(t.width + 8, 5, t.depth + 4, 0.4), PALETTE.cream, { y: 2.5 });
  for (const x of [-1, 1]) place.add(box(1.1, t.height + 3.4, t.depth + 0.7, 0.3), PALETTE.white, { x: x * (t.width / 2), y: (t.height + 3.4) / 2 });
  place.add(box(1.0, t.height - 5, 0.7, 0.2), PALETTE.white, { y: t.height / 2 + 2.5, z: front });
  place.add(box(t.width + 1, 1, t.depth + 0.9, 0.25), PALETTE.white, { y: t.height + 2.9 });
  place.add(box(t.width - 1, 0.5, 0.4, 0.15), 0x8fd4ff, { y: t.height + 2.1, z: front }, 'glow');
  for (const side of [-1, 1]) windows.wall(t.x + side * 3.75, t.z, 0, front + 0.06, 5.9, 5.8, t.height - 0.8, 3, 17);
  windows.wall(t.x, t.z, 0, front + 2.06, 21, 1, 4.4, 9, 1, 0);
}

/** Two towers of different height on one base, joined by a bridge. */
function vinpearl(s: Shapes, windows: Windows): void {
  const t = find('vinpearl');
  const place = s.at({ x: t.x, z: t.z });
  place.add(box(t.width + 5, 6, t.depth + 2, 0.5), PALETTE.cream, { y: 3 });
  place.add(box(t.width + 5.6, 0.6, t.depth + 2.6, 0.2), PALETTE.gold, { y: 6.1 });
  windows.wall(t.x, t.z, 0, t.depth / 2 + 1.06, 21, 1.2, 5.2, 8, 1, 0);
  for (const [x, height] of [[-5, t.height - 7], [5, t.height]] as const) {
    place.add(box(7.4, height, t.depth - 2, 1.4), 0xf6e3cf, { x, y: height / 2 });
    for (let i = 0; i < 4; i++) place.add(box(7.7, 0.4, t.depth - 1.7, 0.15), PALETTE.gold, { x, y: 9 + i * ((height - 9) / 4) }, 'matte', 0);
    windows.wall(t.x + x, t.z, 0, t.depth / 2 - 0.94, 6, 7.4, height - 1.2, 4, Math.round((height - 8) / 2.3));
    // A pointed roof.
    place.add(rod(0.2, 4.6, 3.6, 4), 0x2f8f8a, { x, y: height + 1.7, ry: Math.PI / 4 });
    place.add(ball(0.4, 10), PALETTE.gold, { x, y: height + 3.7 }, 'metal');
  }
  place.add(box(4, 2.6, 5, 0.4), PALETTE.glass, { y: t.height * 0.55 }, 'lamp');
}

/** A block of flats with balconies and plants, seen from the campus and from the streets. */
function flats(s: Shapes, windows: Windows, t: Tower, wall: number, trim: number, steps: number): void {
  const towards = t.x < 0 ? Math.PI / 2 : -Math.PI / 2;
  const place = s.at({ x: t.x, z: t.z });
  const levels = Math.floor((t.height - 5) / 2.9);
  place.add(box(t.width + 1.6, 4.6, t.depth + 1.6, 0.4), PALETTE.cream, { y: 2.3 });
  for (let i = 0; i < steps; i++) {
    const top = t.height * (1 - (steps - 1 - i) * 0.22);
    const w = t.width * (1 - i * 0.22);
    place.add(box(w, top, w, 0.5), wall, { y: top / 2 });
    place.add(box(w + 0.7, 0.6, w + 0.7, 0.2), trim, { y: top }, 'matte', 0);
  }
  for (const ry of [towards, 0, Math.PI]) {
    for (let level = 0; level < levels; level++) {
      const y = 6.2 + level * 2.9;
      const step = Math.min(steps - 1, Math.max(0, Math.ceil((y + 2 - t.height * (1 - (steps - 1) * 0.22)) / (t.height * 0.22))));
      const w = t.width * (1 - step * 0.22);
      windows.wall(t.x, t.z, ry, w / 2 + 0.06, w - 1.2, y - 0.9, y + 1.3, 4, 1);
      if (ry !== towards) continue;
      const side = place.at({ ry });
      side.add(box(w - 1, 0.2, 1.3, 0.08), trim, { y: y - 1.1, z: w / 2 + 0.6 }, 'matte', 0);
      side.add(box(w - 1, 0.7, 0.1, 0.05), PALETTE.white, { y: y - 0.65, z: w / 2 + 1.2 }, 'matte', 0);
      for (const x of [-0.3, 0.12, 0.36]) {
        if ((level + Math.round(x * 10)) % 3 !== 0) side.add(ball(0.5, 7), level % 2 ? PALETTE.leaf : PALETTE.leafDark, { x: x * w, y: y - 0.25, z: w / 2 + 0.95 });
      }
    }
  }
}

function sign(id: Tower['id'], width: number, height: number, board: string, accent: string, y: number, out: number): Group {
  const t = find(id);
  const group = new Group();
  const plate = createSign(vi.signs.towers[id], width, height, board, accent);
  plate.position.set(0, y, out);
  group.position.set(t.x, 0, t.z);
  if (t.z > 0) group.rotation.y = t.x < 0 ? Math.PI / 2 : -Math.PI / 2;
  group.add(plate);
  return group;
}

/** The city across the river, and one tall building on each side of the campus. */
export function buildSkyline(): Group {
  const group = new Group();
  group.name = 'skyline';
  const s = new Shapes();
  const windows = new Windows();
  hanhChinh(s, windows);
  novotel(s, windows);
  vinpearl(s, windows);
  flats(s, windows, find('danang-plaza'), 0xf4b69a, PALETTE.white, 1);
  flats(s, windows, find('han-tower'), 0x9fd0c4, PALETTE.white, 3);

  // Many simple houses behind, paler with distance.
  const random = scatter(5150);
  const farRow = new Shapes();
  const farWindows = new Windows();
  const walls = [0xf3dfc6, 0xd9e6ee, 0xf0c9b4, 0xcfe0d2, 0xe6dcee, 0xf7edd9];
  for (let i = 0; i < 46; i++) {
    const row = i % 2;
    const x = -230 + (i / 45) * 460 + (random() - 0.5) * 6;
    const z = -142 - row * 17 - random() * 6;
    const [w, d] = [8 + random() * 7, 8 + random() * 5];
    const h = 9 + random() * (row ? 27 : 17);
    const [into, panes] = row ? [farRow, farWindows] : [s, windows];
    into.add(box(w, h, d, 0.1), walls[Math.floor(random() * walls.length)]!, { x, y: h / 2, z });
    if (random() > 0.4) into.add(box(w * 0.4, 1.8, d * 0.4, 0.1), PALETTE.white, { x: x + w * 0.15, y: h + 0.8, z });
    panes.wall(x, z, 0, d / 2 + 0.08, w - 1.5, 2, h - 1, Math.max(2, Math.round(w / 3.4)), Math.max(2, Math.round(h / 3.6)), 0.45);
  }

  // Sơn Trà, the green mountain at the end of the city.
  for (const [x, z, w, h, color] of [[150, -262, 95, 46, PALETTE.hillFar], [70, -276, 70, 30, PALETTE.hill], [230, -240, 70, 34, PALETTE.hill], [-210, -262, 80, 27, PALETTE.hillFar], [-110, -282, 85, 22, PALETTE.hill]] as const) {
    s.add(ball(1, 24), color, { x, y: -6, z, scale: [w, h, 30] });
  }

  const behind = new Group().add(farRow.build('far-row', false), farWindows.build());
  onDetail('sparse', (on) => (behind.visible = !on));
  group.add(s.build('towers', false), windows.build(), behind);
  group.add(
    sign('hanh-chinh', 13, 2.6, '#1f5f86', '#d9f3ff', 5.2, 10),
    sign('novotel', 11.5, 2.5, '#17407c', '#9fd4ff', find('novotel').height + 0.2, 5.5),
    sign('vinpearl', 13, 2.6, '#8a5a1d', '#ffe3a3', 7.6, 8.2),
    sign('danang-plaza', 11, 2.4, '#a8452f', '#ffe0cf', 5.2, 8.6),
    sign('han-tower', 9.5, 2.3, '#1f6f63', '#cffaf0', 5.2, 8.6),
  );
  return mirrored(group);
}
