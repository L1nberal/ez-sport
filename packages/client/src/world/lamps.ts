import { CAMPUS } from '@racket/shared';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  DstColorFactor,
  Float32BufferAttribute,
  Group,
  Mesh,
  OneFactor,
  ShaderMaterial,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Quality } from '../engine/quality.ts';
import { PALETTE } from './palette.ts';
import { ball, lampLevel, rod, seeThroughGroup, Shapes, withStandIn } from './stage.ts';

const WARM = 0xffb45e;
const POLE = 3.7;

export interface Pool {
  readonly x: number;
  readonly z: number;
  readonly r: number;
  readonly color?: number;
  readonly y?: number;
}

/** Where light falls on the ground. */
const POOLS: readonly Pool[] = [
  ...CAMPUS.lamps.map((l) => ({ ...l, r: 7.5 })),
  ...CAMPUS.gates.map((g) => ({ x: 0, z: g.z, r: 8, color: 0xff9a5a })),
  ...CAMPUS.stalls.map((s) => ({ x: s.x, z: s.z + 1.6, r: 5 })),
  { x: 0, z: -16.5, r: 9 },
  { x: 17.5, z: 0, r: 8, color: 0xff9a5a },
  { x: -28, z: -4.6, r: 8.5, color: 0xbfeaff, y: 0.37 },
  { x: -28, z: 4.6, r: 8.5, color: 0xbfeaff, y: 0.37 },
  { x: 0, z: 0, r: 15, color: 0xffc98a },
];

/** Brightens what lies below it, like real light does, instead of laying a colour over it. */
function poolMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: CustomBlending,
    blendSrc: DstColorFactor,
    blendDst: OneFactor,
    uniforms: { level: lampLevel },
    vertexShader: /* glsl */ `
      attribute vec3 light;
      varying vec3 vLight;
      varying vec2 vPlace;
      void main() {
        vLight = light;
        vPlace = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float level;
      varying vec3 vLight;
      varying vec2 vPlace;
      void main() {
        float away = 1.0 - min(length(vPlace), 1.0);
        vec3 brighter = vLight * away * away * level * 5.0;
        #ifdef TONE_MAPPING
          // Straight to the screen: the colours below are already prepared for the eye.
          brighter = (pow(1.0 + brighter, vec3(0.4545)) - 1.0) * 0.62;
        #endif
        gl_FragColor = vec4(brighter, 1.0);
      }`,
  });
}

let poolLight: ShaderMaterial | null = null;
/** Light on the ground, drawn in one go. */
export function lightPools(pools: readonly Pool[]): Mesh {
  const squares = pools.map(({ x, z, r, color = WARM, y = 0.055 }) => {
    const square = new BufferGeometry();
    const corners = [[-1, -1], [-1, 1], [1, 1], [-1, -1], [1, 1], [1, -1]] as const;
    square.setAttribute('position', new Float32BufferAttribute(corners.flatMap(([u, v]) => [x + u * r, y, z + v * r]), 3));
    square.setAttribute('uv', new Float32BufferAttribute(corners.flat(), 2));
    const light = new Color(color);
    square.setAttribute('light', new BufferAttribute(new Float32Array(corners.flatMap(() => light.toArray())), 3));
    return square;
  });
  const mesh = new Mesh(mergeGeometries(squares), (poolLight ??= poolMaterial()));
  mesh.name = 'light-pools';
  mesh.renderOrder = 0.5; // above the ground, below the zone rings
  return mesh;
}

/** Soft light around each lamp, for screens without bloom. */
export function halos(places: readonly (readonly [x: number, y: number, z: number, size: number])[]): Mesh {
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const;
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(places.flatMap(([x, y, z]) => corners.flatMap(() => [x, y, z])), 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(places.flatMap(() => corners.flat()), 2));
  geometry.setAttribute('size', new Float32BufferAttribute(places.flatMap(([, , , size]) => corners.map(() => size)), 1));
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { level: lampLevel, color: { value: new Color(WARM) } },
    vertexShader: /* glsl */ `
      attribute float size;
      varying vec2 vPlace;
      void main() {
        vPlace = uv;
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        view.xy += uv * size;
        view.z += 0.4; // in front of its own lamp
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: /* glsl */ `
      uniform float level;
      uniform vec3 color;
      varying vec2 vPlace;
      void main() {
        float away = 1.0 - min(length(vPlace), 1.0);
        gl_FragColor = vec4(color, away * away * away * level * 0.75);
      }`,
  });
  const mesh = new Mesh(geometry, material);
  mesh.name = 'lamp-halos';
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return mesh;
}

/** Garden lamps with strings of small bulbs around the plaza, and the light they throw. */
export function buildLamps(quality: Quality): Group {
  const group = new Group();
  group.name = 'lamps';
  const garden = () => {
    const s = new Shapes();
    for (const { x, z } of CAMPUS.lamps) {
      const lamp = s.at({ x, z });
      lamp.add(rod(0.2, 0.26, 0.36, 12), PALETTE.iron, { y: 0.18 });
      lamp.add(rod(0.055, 0.085, POLE, 10), PALETTE.iron, { y: POLE / 2 });
      lamp.add(rod(0.2, 0.09, 0.16, 12), PALETTE.gold, { y: POLE });
      lamp.add(ball(0.3, 16), PALETTE.cream, { y: POLE + 0.32 }, 'lamp');
      lamp.add(rod(0.05, 0.24, 0.16, 12), PALETTE.iron, { y: POLE + 0.62 });
    }

    // Bulbs hang between neighbours around the plaza.
    const ring = CAMPUS.lamps
      .filter((l) => Math.hypot(l.x, l.z) < CAMPUS.plaza.radius + 2)
      .sort((a, b) => Math.atan2(a.x, a.z) - Math.atan2(b.x, b.z));
    const [from, to, here, before] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
    ring.forEach((lamp, i) => {
      const next = ring[(i + 1) % ring.length]!;
      from.set(lamp.x, POLE, lamp.z);
      to.set(next.x, POLE, next.z);
      const length = from.distanceTo(to);
      const count = Math.round(length / 1.05);
      before.copy(from);
      for (let j = 1; j <= count; j++) {
        const t = j / count;
        here.lerpVectors(from, to, t);
        here.y -= 4 * t * (1 - t) * length * 0.045;
        const wire = before.distanceTo(here);
        s.at({ x: (here.x + before.x) / 2, y: (here.y + before.y) / 2, z: (here.z + before.z) / 2, ry: Math.atan2(here.x - before.x, here.z - before.z) })
          .add(rod(0.012, 0.012, wire, 4), PALETTE.woodDark, { rx: Math.PI / 2 + Math.asin((before.y - here.y) / wire) }, 'matte', 0);
        if (j < count) s.add(ball(0.085, 8), j % 3 === 0 ? 0xffc27a : PALETTE.warmLight, { x: here.x, y: here.y - 0.11, z: here.z }, 'glow');
        before.copy(here);
      }
    });
    return s.build('garden-lamps');
  };
  group.add(seeThroughGroup(withStandIn('plain', garden)), lightPools(POOLS));
  if (!quality.bloom) {
    group.add(halos([
      ...CAMPUS.lamps.map((l) => [l.x, POLE + 0.32, l.z, 1.5] as const),
      ...CAMPUS.gates.flatMap((g) => [-1, 1].map((side) => [side * (g.columnX - 1.35), g.height - 1.2, g.z, 1.6] as const)),
    ]));
  }
  return group;
}
