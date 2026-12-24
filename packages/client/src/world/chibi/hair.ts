import type { HairStyle } from '@racket/shared';
import { type BufferGeometry, CatmullRomCurve3, ConeGeometry, LatheGeometry, SphereGeometry, TorusGeometry, Vector2, Vector3 } from 'three';
import { PALETTE } from '../palette.ts';
import { ball, fewer, rod, Shapes } from '../stage.ts';

export interface Hair {
  /** Moves with the head. */
  readonly firm: Shapes;
  /** Lags behind the head. `follow` says how much, 0 to 1, for a point relative to the middle of the head. */
  readonly loose: Shapes | null;
  follow(x: number, y: number, z: number): number;
}

/** Highest point above the middle of the head, and the point around which loose parts swing. */
export const HAIR_SHAPES: Readonly<Record<HairStyle, { readonly top: number; readonly pivot: readonly [y: number, z: number] }>> = {
  spiky: { top: 0.98, pivot: [0.5, 0] },
  bob: { top: 0.7, pivot: [0.35, 0] },
  bun: { top: 1.02, pivot: [0.5, -0.12] },
  ponytail: { top: 0.76, pivot: [0.32, -0.56] },
  cap: { top: 0.84, pivot: [0, 0] },
  'conical-hat': { top: 1.0, pivot: [0.5, 0] },
};

/** A lock that follows a curve in the y-z plane, `[y, z, radius]` from root to tip. */
function strand(points: readonly (readonly [y: number, z: number, radius: number])[]): BufferGeometry {
  const RINGS = fewer(22);
  const path = new CatmullRomCurve3(points.map(([y, z, r]) => new Vector3(r, y, z)));
  const samples = Array.from({ length: RINGS + 1 }, (_, i) => path.getPoint(i / RINGS));
  // A straight body of revolution first, then each ring moves to its place on the curve.
  const geometry = new LatheGeometry([new Vector2(0, 0), ...samples.map((s, i) => new Vector2(s.x, i)), new Vector2(0, RINGS)], fewer(14));
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const ring = Math.round(position.getY(i));
    const here = samples[ring]!;
    const along = samples[Math.min(RINGS, ring + 1)]!.clone().sub(samples[Math.max(0, ring - 1)]!);
    const angle = Math.atan2(along.z, along.y);
    position.setXYZ(i, position.getX(i), here.y - position.getZ(i) * Math.sin(angle), here.z + position.getZ(i) * Math.cos(angle));
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function buildHair(style: HairStyle, color: number, radius: number): Hair {
  const firm = new Shapes();
  const loose = new Shapes();
  const shell = (reach: number, tilt: number, grow = 1.08) =>
    firm.add(new SphereGeometry(radius * grow, fewer(28), fewer(18), 0, Math.PI * 2, 0, Math.PI * reach), color, { y: 0.02, rx: tilt }, 'matte', 0.3);
  /** A rounded lock of hair lying on the head. */
  const lock = (yaw: number, pitch: number, length: number, width: number, lift = 1.03, into = firm, roll = 0, detail = 9) => {
    into
      .at({ ry: yaw })
      .at({ rx: pitch })
      .add(ball(1, detail), color, { z: radius * lift, rz: roll, scale: [width, length, 0.11] }, 'matte', 0.3);
  };
  const fringe = (pitch = -0.72, lift = 1.03) => {
    for (const [yaw, length, roll] of [[-0.62, 0.24, -0.25], [-0.3, 0.26, -0.12], [0.02, 0.22, 0.05], [0.34, 0.27, 0.16], [0.66, 0.24, 0.28]] as const) {
      lock(yaw, pitch, length, 0.17, lift, firm, roll);
    }
  };
  const band = (grow: number) =>
    firm.add(new TorusGeometry(radius * grow, 0.062, fewer(10), fewer(40)), PALETTE.white, { y: 0.26, z: -0.03, rx: Math.PI / 2 - 0.34, scale: [0.97, 0.97, 1.35] }, 'matte', 0);
  let hasLoose = true;
  let follow = (_x: number, _y: number, _z: number) => 1;

  if (style === 'spiky') {
    shell(0.53, -0.42);
    fringe();
    for (const side of [-1, 1]) lock(side * 1.28, -0.15, 0.32, 0.17);
    // Rows of thick overlapping locks, longest at the neck, with a tuft on top.
    for (const [pitch, count, length, width] of [[0.42, 7, 0.27, 0.19], [-0.02, 7, 0.32, 0.22], [-0.5, 6, 0.34, 0.24], [-0.98, 5, 0.34, 0.25]] as const) {
      for (let i = 0; i < count; i++) lock(Math.PI + (i - (count - 1) / 2) * (3.5 / count), pitch, length, width, 0.97, firm, 0, 8);
    }
    for (const [x, z, rx, rz, size] of [[-0.13, 0.05, -0.35, 0.7, 0.32], [0.04, 0.1, 0.45, -0.2, 0.38], [0.18, 0, -0.45, -0.8, 0.3]] as const) {
      loose.at({ x, y: radius * 1.02, z, rx, rz }).add(new ConeGeometry(0.15, size, 12, 3).translate(0, size * 0.3, 0), color, {}, 'matte', 0.3);
    }
    follow = (_, y) => Math.min(1, Math.max(0, (y - 0.55) / 0.35)) * 0.7;
    band(1.03);
  } else if (style === 'bob') {
    shell(0.55, -0.42, 1.1);
    fringe();
    // Long rounded locks all the way round, a little open at the face.
    for (let i = 0; i < 11; i++) {
      const yaw = 1.26 + (i / 10) * (Math.PI * 2 - 2.52);
      lock(yaw, 0.2, i === 0 || i === 10 ? 0.4 : 0.46, 0.22, 0.98, loose);
    }
    follow = (_, y) => Math.min(1, Math.max(0, (0.1 - y) / 0.5)) * 0.32;
    firm.add(ball(0.1, 10), PALETTE.gold, { x: 0.5, y: 0.36, z: 0.36, ry: 0.9, scale: [1.3, 0.55, 0.4] }, 'matte', 0); // hair clip
  } else if (style === 'bun') {
    shell(0.53, -0.42);
    fringe();
    for (const side of [-1, 1]) lock(side * 1.28, -0.02, 0.36, 0.12);
    for (let i = 0; i < 7; i++) lock(Math.PI + (i - 3) * 0.42, -0.1, 0.5, 0.17, 0.99);
    loose.add(ball(0.27, 18), color, { y: 0.74, z: -0.2 }, 'matte', 0.3);
    for (const turn of [0, 1.05, 2.1]) loose.at({ y: 0.74, z: -0.2, ry: turn }).add(new TorusGeometry(0.225, 0.055, fewer(7), fewer(20)), color, { rx: 0.5 }, 'matte', 0.2);
    loose.add(new TorusGeometry(0.18, 0.055, fewer(8), fewer(20)), PALETTE.fishball, { y: 0.56, z: -0.14, rx: Math.PI / 2 - 0.25 });
    follow = () => 0.35;
  } else if (style === 'ponytail') {
    shell(0.53, -0.42);
    fringe();
    for (const side of [-1, 1]) lock(side * 1.25, -0.05, 0.4, 0.13);
    for (let i = 0; i < 7; i++) lock(Math.PI + (i - 3) * 0.42, -0.08, 0.5, 0.17, 0.98);
    firm.add(new TorusGeometry(0.12, 0.055, fewer(8), fewer(18)), PALETTE.gold, { y: 0.34, z: -0.63, rx: 0.5 }, 'matte', 0);
    // A thick tail that falls in a curve and ends in a tip.
    loose.add(strand([[0.32, -0.58, 0.09], [0.41, -0.74, 0.17], [0.33, -0.93, 0.21], [0.12, -1.04, 0.21], [-0.12, -1.06, 0.18], [-0.32, -1.04, 0.12], [-0.5, -1.1, 0.02]]), color, {}, 'matte', 0.3);
    for (const x of [-1, 1]) {
      loose.add(strand([[0.36, -0.66, 0.05], [0.36, -0.88, 0.1], [0.1, -0.98, 0.11], [-0.16, -0.99, 0.08], [-0.34, -1.05, 0.015]]), color, { x: x * 0.13 }, 'matte', 0.35);
    }
    follow = (_, y, z) => Math.min(1, Math.max(0, Math.hypot(y - 0.34, z + 0.63) / 0.7));
  } else if (style === 'cap') {
    hasLoose = false;
    // Hair only below the cap.
    for (let i = 0; i < 11; i++) lock(1.12 + (i / 10) * (Math.PI * 2 - 2.24), 0.0, 0.3, 0.19, 0.98);
    for (const [yaw, roll] of [[-0.5, -0.3], [-0.15, -0.1], [0.22, 0.12], [0.58, 0.3]] as const) lock(yaw, -0.42, 0.16, 0.16, 0.99, firm, roll);
    firm.add(new SphereGeometry(radius * 1.17, fewer(28), fewer(16), 0, Math.PI * 2, 0, Math.PI * 0.42), PALETTE.fishball, { y: 0.06, rx: -0.12 }, 'matte', 0.15);
    firm.add(new TorusGeometry(radius * 1.135, 0.035, fewer(8), fewer(36)), 0xc92f54, { y: 0.235, z: -0.02, rx: Math.PI / 2 - 0.12 }, 'matte', 0);
    firm.add(rod(0.52, 0.52, 0.06, 28), PALETTE.white, { y: 0.26, z: 0.52, rx: 0.14, scale: [1, 1, 0.8] });
    firm.add(ball(0.07, 8), PALETTE.white, { y: 0.78, z: -0.09 });
    firm.add(ball(0.13, 14), PALETTE.white, { y: 0.5, z: 0.565, rx: -0.75, scale: [1, 1, 0.25] }, 'matte', 0);
  } else {
    shell(0.5, -0.36, 1.05);
    fringe(-0.6, 1.0);
    for (const side of [-1, 1]) lock(side * 1.25, 0.05, 0.42, 0.14, 1.0);
    for (let i = 0; i < 8; i++) lock(Math.PI + (i - 3.5) * 0.4, 0.12, 0.42, 0.18, 0.98, firm, 0, 8);
    loose.add(new ConeGeometry(1.02, 0.62, 36, 2, true), 0xf2dba4, { y: 0.68, rx: -0.08 }, 'matte', 0.18);
    loose.add(new ConeGeometry(0.99, 0.6, 36, 2, true).scale(-1, 1, 1), 0xd9bd80, { y: 0.67, rx: -0.08 }, 'matte', 0);
    // Woven rings, and a ribbon under the chin.
    for (const [r, y, z] of [[1.01, 0.375, 0.02], [0.72, 0.555, 0.008], [0.42, 0.735, -0.004]] as const) {
      loose.add(new TorusGeometry(r, r > 1 ? 0.027 : 0.012, fewer(6), fewer(40)), 0xc9a865, { y, z, rx: Math.PI / 2 - 0.08 }, 'matte', 0);
    }
    firm.add(new TorusGeometry(radius * 1.055, 0.022, fewer(6), fewer(40), Math.PI * 1.06), PALETTE.fishball, { y: 0.0, z: 0.1, rz: Math.PI * 0.97 }, 'matte', 0);
    follow = () => 0.22;
  }
  return { firm, loose: hasLoose ? loose : null, follow };
}
