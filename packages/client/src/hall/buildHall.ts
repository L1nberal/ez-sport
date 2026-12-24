import { DirectionalLight, Group, HemisphereLight, type Mesh, type Object3D } from 'three';
import type { Quality } from '../engine/quality.ts';
import { vi } from '../i18n/vi.ts';
import { PALETTE } from '../world/palette.ts';
import { createSign } from '../world/signs.ts';
import { ball, box, rod, Shapes } from '../world/stage.ts';
import { buildCityWindow, type CityWindow } from './cityWindow.ts';
import { HALL } from './size.ts';
import { buildFloor, buildNet, type Net } from './court.ts';

const SILL = 0.9;

export interface Hall {
  readonly group: Group;
  readonly net: Net;
  /** Seen from the end at +z, and from the other. */
  readonly windows: readonly [far: CityWindow, near: CityWindow];
  readonly sun: DirectionalLight;
  /** 1 at game point: the room steps back and the court stays bright. */
  setTension(level: number): void;
  setDetail(detail: { readonly sparse: boolean; readonly plain: boolean }): void;
}

function room(): Group {
  const { width, length, height } = HALL;
  const s = new Shapes();
  for (const side of [1, -1]) {
    const x = (side * width) / 2;
    s.add(box(0.3, height, length, 0.02), 0xf6e7cd, { x: x + side * 0.15, y: height / 2 });
    s.add(box(0.12, 1.5, length, 0.02), PALETTE.badmintonDark, { x: x - side * 0.06, y: 0.75 });
    s.add(box(0.18, 0.12, length, 0.03), PALETTE.gold, { x: x - side * 0.08, y: 1.54 });
    // Slats of warm wood, like the arena in the campus.
    for (let i = 0; i < 26; i++) s.add(box(0.1, 3.4, 0.16, 0.02), i % 2 ? PALETTE.wood : 0xcf9350, { x: x - side * 0.05, y: 7.6, z: -length / 2 + 0.8 + i * 1.5 });
    for (let i = 0; i < 6; i++) {
      const z = -length / 2 + 3.4 + i * 6.4;
      s.add(box(0.42, height, 0.42, 0.06), 0xe9d6b8, { x: x - side * 0.2, y: height / 2, z });
      s.add(box(0.5, 0.34, 0.5, 0.06), PALETTE.badminton, { x: x - side * 0.2, y: 5.5, z });
      s.add(ball(0.17, 12), 0xffe9bd, { x: x - side * 0.5, y: 5.05, z }, 'glow');
    }
  }
  for (const end of [1, -1]) {
    const z = (end * length) / 2;
    s.add(box(width, SILL, 0.3, 0.02), PALETTE.badmintonDark, { y: SILL / 2, z });
    s.add(box(width, 1.1, 0.3, 0.02), 0xf6e7cd, { y: height - 0.55, z });
  }
  // The roof: beams with rows of lamps.
  s.add(box(width, 0.2, length, 0.02), 0xf3e2c4, { y: height + 0.1 });
  for (let i = 0; i < 7; i++) {
    const z = -length / 2 + 2.6 + i * 5.6;
    s.add(box(width, 0.42, 0.3, 0.04), PALETTE.wood, { y: height - 0.45, z });
    for (const x of [-6.6, -2.2, 2.2, 6.6]) s.add(box(2.3, 0.08, 0.34, 0.03), 0xfff1d0, { x, y: height - 0.72, z: z + 1.6 }, 'glow');
  }
  return s.build('hall-room', false);
}

function furniture(): Group {
  const s = new Shapes();
  // The chair of the umpire beside the net.
  const chair = s.at({ x: -4.5 });
  for (const x of [-0.32, 0.32]) for (const z of [-0.32, 0.32]) chair.add(rod(0.03, 0.035, 1.5, 8), 0xf8fafc, { x, z, y: 0.75 });
  for (const y of [0.4, 0.8, 1.2]) chair.add(box(0.68, 0.05, 0.08, 0.02), 0xf8fafc, { y, x: 0, z: 0.32 });
  chair.add(box(0.8, 0.1, 0.76, 0.04), PALETTE.badminton, { y: 1.52 });
  chair.add(box(0.1, 0.8, 0.76, 0.04), PALETTE.badminton, { x: -0.36, y: 1.95 });
  // Benches with towels, bags and drinks.
  for (const side of [1, -1]) {
    for (const z of [-5.2, 5.2]) {
      const bench = s.at({ x: side * 6.6, z });
      bench.add(box(0.62, 0.1, 2.8, 0.04), PALETTE.wood, { y: 0.5 });
      for (const dz of [-1.1, 1.1]) bench.add(box(0.5, 0.46, 0.12, 0.03), PALETTE.ink, { y: 0.23, z: dz });
      bench.add(box(0.5, 0.05, 0.7, 0.02), side * z > 0 ? 0x7dd3fc : 0xfda4af, { y: 0.57, z: -0.8 });
      bench.add(rod(0.07, 0.07, 0.3, 10), 0x38bdf8, { y: 0.7, z: 0.2 });
      bench.add(box(0.4, 0.36, 0.95, 0.12), side > 0 ? PALETTE.pickleball : PALETTE.fishball, { x: side * 0.1, y: 0.2, z: 2.1 });
    }
  }
  // Steps of wood for people to sit on.
  for (const side of [1, -1]) {
    for (let i = 0; i < 3; i++) {
      s.add(box(1, 0.45 * (i + 1), 24, 0.05), i % 2 ? 0xd9a566 : 0xe3b679, { x: side * (9.2 + i), y: 0.225 * (i + 1) });
    }
  }
  return s.build('hall-furniture');
}

function banners(): Group {
  const group = new Group();
  const { width } = HALL;
  const hang = (sign: Mesh, x: number, z: number, turn: number) => {
    sign.position.set(x, 3.6, z);
    sign.rotation.y = turn;
    group.add(sign);
  };
  for (const side of [1, -1]) {
    hang(createSign(vi.signs.badminton, 5.6, 1.4, '#0b7f63', '#f5b83d'), side * (width / 2 - 0.3), 0, (-side * Math.PI) / 2);
    hang(createSign(vi.hall.banner, 4.6, 1.3, '#0e7490', '#fde68a'), side * (width / 2 - 0.3), side * 6.3, (-side * Math.PI) / 2);
  }
  return group;
}

/** A sports hall with the city behind glass at both ends. */
export function buildHall(quality: Quality): Hall {
  const group = new Group();
  group.name = 'hall';
  const net = buildNet();
  const height = HALL.height - 1.1 - SILL;
  const windows = [buildCityWindow(HALL.width, height, SILL), buildCityWindow(HALL.width, height, SILL)] as const;
  windows[0].group.position.z = -HALL.length / 2;
  windows[1].group.position.z = HALL.length / 2;
  windows[1].group.rotation.y = Math.PI;
  const things = furniture();
  const signs = banners();
  group.add(buildFloor(HALL.width, HALL.length), net.group, room(), things, signs, windows[0].group, windows[1].group);

  const sun = new DirectionalLight(0xfff1dc, 2.1);
  sun.position.set(3.2, 15, 4.5);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(quality.shadowMapSize);
  sun.shadow.radius = 3;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  sun.shadow.intensity = 0.62;
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 11, bottom: -11, near: 2, far: 24 });
  const air = new HemisphereLight(0xfff6e6, 0xb8a27c, 1.75);
  group.add(air, sun, sun.target);

  const casting: Object3D[] = [];
  things.traverse((o) => void (o.castShadow && casting.push(o)));
  return {
    group,
    net,
    windows,
    sun,
    setTension(level) {
      air.intensity = 1.75 - 0.6 * level;
      sun.intensity = 2.1 + 0.35 * level;
    },
    setDetail({ sparse, plain }) {
      signs.visible = !plain;
      for (const o of casting) o.castShadow = !sparse;
    },
  };
}
