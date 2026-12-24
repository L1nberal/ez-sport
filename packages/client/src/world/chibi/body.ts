import type { Look } from '@racket/shared';
import { BufferAttribute, type BufferGeometry, LatheGeometry, TorusGeometry, Vector2 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PALETTE } from '../palette.ts';
import { ball, box, fewer, rod, Shapes } from '../stage.ts';
import { HAIRS, SHIRTS } from './colors.ts';
import { buildHair } from './hair.ts';
import { type Joint, JOINTS, jointIndex } from './skeleton.ts';

export const HEAD_Y = 1.98;
export const HEAD_RADIUS = 0.62;

/** Half the height over which one bone hands over to the next. */
const BLEND = 0.06;
/** 0 below `from`, 1 above `to`, smooth in between. */
export function rampUp(value: number, from: number, to: number): number {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/** Which bones move a point, and how much. The rest goes to the first one. */
type Weigh = (x: number, y: number, z: number) => readonly [main: Joint, other?: Joint, share?: number];

function bindTo(shapes: Shapes, weigh: Weigh): BufferGeometry {
  const geometry = shapes.geometry();
  const position = geometry.getAttribute('position');
  const bones = new Uint8Array(position.count * 4);
  const weights = new Float32Array(position.count * 4);
  for (let i = 0; i < position.count; i++) {
    const [main, other = main, share = 0] = weigh(position.getX(i), position.getY(i), position.getZ(i));
    bones[i * 4] = jointIndex(main);
    bones[i * 4 + 1] = jointIndex(other);
    weights[i * 4] = 1 - share;
    weights[i * 4 + 1] = share;
  }
  geometry.setAttribute('skinIndex', new BufferAttribute(bones, 4));
  geometry.setAttribute('skinWeight', new BufferAttribute(weights, 4));
  return geometry;
}

/** A chain of bones along y: each hands over to the one above within the blend. */
const chain = (lower: Joint, joint: number, upper: Joint, blend = BLEND): Weigh => (_, y) => [lower, upper, rampUp(y, joint - blend, joint + blend)];

/** A round tube through [height, radius] points, with enough rings to bend smoothly. */
function tube(points: readonly (readonly [number, number])[], sides = 14): BufferGeometry {
  const rings: Vector2[] = [];
  points.forEach(([y, r], i) => {
    const next = points[i + 1];
    rings.push(new Vector2(r, y));
    if (!next) return;
    const extra = Math.floor(Math.abs(next[0] - y) / (0.09 / fewer(2, 1)));
    for (let k = 1; k <= extra; k++) {
      const t = k / (extra + 1);
      rings.push(new Vector2(r + (next[1] - r) * t, y + (next[0] - y) * t));
    }
  });
  return new LatheGeometry(rings, fewer(sides));
}

/** The whole character as one geometry, resting, with its bones' weights. At most 14,000 triangles. */
export function buildBody(look: Look): BufferGeometry {
  const { shirt, trim, shorts } = SHIRTS[look.shirt];
  const { hair } = HAIRS[look.hairColor];
  const parts: BufferGeometry[] = [];

  const torso = new Shapes()
    .add(tube([[0.64, 0], [0.655, 0.35], [0.76, 0.415], [1.02, 0.4], [1.2, 0.372], [1.32, 0.31], [1.41, 0.21], [1.43, 0]], 26), shirt, { scale: [1, 1, 0.86] }, 'matte', 0.22)
    .add(new TorusGeometry(0.19, 0.05, fewer(8), fewer(22)), trim, { y: 1.4, rx: Math.PI / 2 }, 'matte', 0)
    .add(new TorusGeometry(0.41, 0.027, fewer(8), fewer(32)), trim, { y: 0.88, rx: Math.PI / 2, scale: [1, 0.87, 1] }, 'matte', 0)
    .add(ball(0.415, 22), shorts, { y: 0.66, scale: [1, 0.52, 0.88] })
    // A small badge with a shuttlecock's round nose.
    .add(ball(0.055, 8), trim, { x: 0.15, y: 1.14, z: 0.305, ry: 0.45, rx: -0.2, scale: [1, 1, 0.35] }, 'matte', 0);
  parts.push(bindTo(torso, chain('hips', JOINTS.chest.at[1], 'chest', 0.12)));

  for (const [side, arm, elbow, leg, knee, foot] of [
    [-1, 'armL', 'elbowL', 'legL', 'kneeL', 'footL'],
    [1, 'armR', 'elbowR', 'legR', 'kneeR', 'footR'],
  ] as const) {
    const shoulder = JOINTS[arm].at;
    const arms = new Shapes();
    arms
      .at({ x: shoulder[0], y: shoulder[1] })
      .add(tube([[-0.42, 0.07], [-0.36, 0.085], [-0.2, 0.09], [-0.05, 0.085]]), PALETTE.skin, {}, 'matte', 0.08)
      .add(tube([[-0.19, 0.08], [-0.2, 0.15], [-0.17, 0.155], [-0.04, 0.14], [0.03, 0.115], [0.075, 0.075], [0.095, 0]], 16), shirt, {}, 'matte', 0.1)
      .add(tube([[-0.215, 0.1], [-0.21, 0.158], [-0.18, 0.16]], 16), trim, {}, 'matte', 0)
      .add(rod(0.1, 0.1, 0.08, 14), PALETTE.white, { y: -0.38 }, 'matte', 0)
      .add(ball(0.125, 14), PALETTE.skin, { y: -0.49 }, 'matte', 0.1)
      .add(ball(0.05, 8), PALETTE.skin, { x: -side * 0.05, y: -0.46, z: 0.105, scale: [0.9, 1.3, 1] }, 'matte', 0);
    const elbowY = JOINTS[elbow].at[1];
    parts.push(
      bindTo(arms, (x, y, z) =>
        y > shoulder[1] - 0.04
          ? [arm, 'chest', rampUp(y - Math.abs(x - shoulder[0]) * 0.3 * Math.sign((x - shoulder[0]) * side), shoulder[1], shoulder[1] + 0.13) * 0.7]
          : chain(elbow, elbowY, arm)(x, y, z),
      ),
    );

    const hip = JOINTS[leg].at;
    const legs = new Shapes();
    const at = legs.at({ x: hip[0], y: hip[1] });
    at.add(tube([[-0.45, 0.1], [-0.4, 0.115], [-0.25, 0.12], [-0.1, 0.125]]), PALETTE.skin, {}, 'matte', 0.08)
      .add(tube([[-0.17, 0.1], [-0.185, 0.19], [-0.15, 0.195], [0.02, 0.18], [0.09, 0.12], [0.11, 0]], 16), shorts, {}, 'matte', 0.12)
      .add(tube([[-0.47, 0.13], [-0.38, 0.132], [-0.365, 0.11]]), PALETTE.white, {}, 'matte', 0)
      .add(new TorusGeometry(0.131, 0.012, fewer(6), fewer(18)), shirt, { y: -0.395, rx: Math.PI / 2 }, 'matte', 0)
      .add(box(0.27, 0.19, 0.42, 0.095), PALETTE.white, { y: -0.505, z: 0.06 }, 'matte', 0.05)
      .add(box(0.12, 0.05, 0.14, 0.02), shirt, { y: -0.415, z: 0.12, rx: 0.28 }, 'matte', 0)
      .add(box(0.285, 0.07, 0.435, 0.03), shirt, { y: -0.575, z: 0.06 }, 'matte', 0);
    const [kneeY, ankleY] = [JOINTS[knee].at[1], JOINTS[foot].at[1]];
    parts.push(
      bindTo(legs, (x, y, z) => {
        if (y > hip[1] - 0.05) return [leg, 'hips', rampUp(y, hip[1] - 0.05, hip[1] + 0.09)];
        return y > (kneeY + ankleY) / 2 ? chain(knee, kneeY, leg)(x, y, z) : chain(foot, ankleY, knee, 0.03)(x, y, z);
      }),
    );
  }

  const skull = new Shapes();
  const head = skull.at({ y: HEAD_Y }).add(ball(HEAD_RADIUS, 28), PALETTE.skin, {}, 'matte', 0.12);
  for (const side of [-1, 1]) head.add(ball(0.12, 12), PALETTE.skin, { x: side * HEAD_RADIUS * 0.98, y: -0.08, scale: [0.6, 1, 0.8] });
  const { firm, loose, follow } = buildHair(look.hair, hair, HEAD_RADIUS);
  parts.push(bindTo(skull, () => ['head']));
  for (const [shapes, weigh] of [
    [firm, () => ['head']],
    [loose, (x: number, y: number, z: number) => ['head', 'hair', follow(x, y, z)]],
  ] as [Shapes | null, Weigh][]) {
    if (shapes) parts.push(bindTo(shapes, weigh).translate(0, HEAD_Y, 0));
  }
  const merged = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return merged;
}
