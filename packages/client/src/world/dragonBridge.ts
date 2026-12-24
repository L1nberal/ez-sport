import { BACKDROP } from '@racket/shared';
import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  ConeGeometry,
  type Curve,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  TubeGeometry,
  Vector3,
} from 'three';
import type { Quality } from '../engine/quality.ts';
import { vi } from '../i18n/vi.ts';
import { DRAGON_LIGHT, setShowTime, showTime } from './dragonGlow.ts';
import { DRAGON, dragonAt, dragonPoint } from './dragonPath.ts';
import { createFire, fireLevel, firePhase } from './fire.ts';
import { PALETTE } from './palette.ts';
import { createSign } from './signs.ts';
import { type Animate, ball, box, lampLevel, matrixOf, mirrored, rod, Shapes } from './stage.ts';

const { bridge, river } = BACKDROP;
const GOLD = 0xf6b32e;
const PALE = 0xffdb85;
const DEEP = 0xdb8420;
const FLAME = 0xe8502a;
const JAW = 0x8a1f1a;
const DECK = bridge.deckY + 0.65;
const HEAD = { x: 72, y: 16, size: 1.5, turn: -0.5, nod: -0.06 } as const;

/** A tube that changes its thickness along the way. */
function taper(curve: Curve<Vector3>, radius: (t: number, at: Vector3) => number, pieces: number, sides: number): BufferGeometry {
  const geometry = new TubeGeometry(curve, pieces, 1, sides);
  const [position, normal] = [geometry.getAttribute('position'), geometry.getAttribute('normal')];
  for (let i = 0; i <= pieces; i++) {
    const at = curve.getPointAt(i / pieces);
    const r = radius(i / pieces, at);
    for (let j = 0; j <= sides; j++) {
      const v = i * (sides + 1) + j;
      position.setXYZ(v, at.x + normal.getX(v) * r, at.y + normal.getY(v) * r, at.z + normal.getZ(v) * r);
    }
  }
  return geometry;
}
const horn = (points: readonly (readonly [number, number, number])[], thick: number, pieces: number, sides: number) =>
  taper(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), (t) => thick * (1 - t) ** 0.8 + 0.015, pieces, sides);

/** A strip with the given cross-section along a path on the ground plan. Flat sides, sharp edges. */
interface Station { readonly x: number; readonly y: number; readonly z: number; readonly heading: number }
function sweep(stations: readonly Station[], section: readonly (readonly [across: number, up: number])[]): BufferGeometry {
  const positions: number[] = [];
  const at = (s: Station, [across, up]: readonly [number, number]) => [s.x - Math.sin(s.heading) * across, s.y + up, s.z + Math.cos(s.heading) * across];
  for (let i = 1; i < stations.length; i++) {
    const [a, b] = [stations[i - 1]!, stations[i]!];
    for (let j = 1; j < section.length; j++) {
      const [p, q] = [section[j - 1]!, section[j]!];
      const [a0, a1, b0, b1] = [at(a, p), at(a, q), at(b, p), at(b, q)];
      positions.push(...a0, ...a1, ...b0, ...a1, ...b1, ...b0);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}
/** Closed section of a beam, seen from its end. */
const beam = (from: number, to: number, low: number, high: number) => [[from, low], [from, high], [to, high], [to, low], [from, low]] as const;

/** From the far bank in the west over the river to the far bank in the east. Boats can pass below the middle. */
function route(): Station[] {
  const side: Station[] = [];
  const radius = 34;
  for (let i = 0; i <= 9; i++) {
    const angle = (i / 9) * (Math.PI / 2);
    side.push({
      x: bridge.width / 2 + Math.sin(angle) * radius,
      y: DECK - (DECK - 0.35) * Math.min(1, i / 8.2) ** 1.4,
      z: bridge.z - (1 - Math.cos(angle)) * radius,
      heading: -angle,
    });
  }
  const west = side.map((s) => ({ ...s, x: -s.x, heading: -s.heading })).reverse();
  return [...west, ...side];
}

/** Gold that shines by day and wears travelling colours at night. */
function dragonMaterial(): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.38, envMapIntensity: 1.3 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { showTime, level: lampLevel, fire: fireLevel });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPlace;\nvarying float vUp;')
      .replace('#include <project_vertex>', `
        vec4 placed = vec4(transformed, 1.0);
        vec3 facing = objectNormal;
        #ifdef USE_INSTANCING
          placed = instanceMatrix * placed;
          facing = mat3(instanceMatrix) * facing;
        #endif
        vPlace = (modelMatrix * placed).xyz;
        vUp = normalize(mat3(modelMatrix) * facing).y;
        #include <project_vertex>`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vPlace;\nvarying float vUp;\nuniform float showTime, level, fire;\n${DRAGON_LIGHT}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        // Spotlights on the deck shine up, so the underside is brighter.
        totalEmissiveRadiance += dragonLight(vPlace.x, showTime) * vColor.rgb * level * (0.95 - 0.55 * vUp);
        float near = max(0.0, 1.0 - distance(vPlace, vec3(${(HEAD.x + 6).toFixed(1)}, ${HEAD.y.toFixed(1)}, ${(bridge.z + 4).toFixed(1)})) / 15.0);
        totalEmissiveRadiance += vec3(1.0, 0.36, 0.06) * near * near * fire * 0.55;`);
  };
  return material;
}

/** Everything of the head except the body behind it. The nose points along +x. */
function head(s: Shapes, fine: boolean): void {
  const round = fine ? 20 : 10;
  const [pieces, sides] = fine ? [14, 8] : [6, 5];
  const gold = (g: BufferGeometry, color: number, p: Parameters<Shapes['add']>[2] = {}) => s.add(g, color, p, 'metal', 0.18);
  gold(ball(1, round), GOLD, { scale: [2.1, 1.55, 1.6] });
  gold(ball(1, round), GOLD, { x: 2.5, y: 0.3, rz: 0.05, scale: [2.7, 0.78, 1.15] });
  gold(ball(1, round), PALE, { x: 4.55, y: 0.72, scale: [0.72, 0.62, 0.95] });
  gold(ball(1, round), PALE, { x: 2.0, y: -1.45, rz: -0.36, scale: [2.4, 0.42, 0.95] });
  gold(ball(1, round), DEEP, { x: 0.3, y: -0.7, scale: [1.5, 1.05, 1.5] });
  s.add(ball(1, round), JAW, { x: 1.7, y: -0.5, rz: -0.16, scale: [2.2, 0.55, 0.88] }, 'metal', 0);
  s.add(ball(1, round), 0xff6a6a, { x: 2.6, y: -1.08, rz: -0.26, scale: [1.7, 0.13, 0.42] }, 'metal', 0);
  const tooth = new ConeGeometry(0.13, 0.5, fine ? 7 : 4);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const long = i === 4 ? 1.9 : 1;
      s.add(tooth, 0xfffbee, { x: 1.7 + i * 0.52, y: -0.32 - long * 0.12, z: side * (0.98 - i * i * 0.017), rx: Math.PI, scale: [1.1, long, 1.1] }, 'metal', 0);
      if (i < 5) s.add(tooth, 0xfffbee, { x: 1.7 + i * 0.5, y: -1.0 - i * 0.19, z: side * (0.8 - i * i * 0.02), scale: [1, i === 4 ? 1.6 : 0.85, 1] }, 'metal', 0);
    }
    s.add(ball(0.17, 8), JAW, { x: 5.12, y: 0.86, z: side * 0.42 }, 'metal', 0);
    // Eyes under heavy brows.
    s.add(ball(0.46, fine ? 14 : 8), PALETTE.warmLight, { x: 1.35, y: 0.98, z: side * 1.12 }, 'glow');
    s.add(ball(0.24, 8), 0x2a1208, { x: 1.62, y: 1.03, z: side * 1.42, scale: [0.8, 1.3, 0.8] }, 'metal', 0);
    gold(ball(1, 10), FLAME, { x: 1.15, y: 1.55, z: side * 1.05, rz: 0.32, ry: side * 0.25, scale: [1.15, 0.26, 0.44] });
    // Horns sweep back, with a branch.
    gold(horn([[-0.2, 1.2, side * 0.75], [-1.3, 2.7, side * 1.25], [-3.1, 3.7, side * 1.6], [-5.2, 3.9, side * 1.3], [-6.2, 4.6, side * 1.2]], 0.42, pieces, sides), PALE);
    gold(horn([[-2.3, 3.3, side * 1.5], [-2.9, 4.5, side * 2.0], [-4.0, 5.2, side * 2.2]], 0.24, pieces / 2, sides), PALE);
    // Whiskers.
    gold(horn([[4.5, 0.45, side * 0.85], [5.6, 0.2, side * 2.1], [4.6, -0.9, side * 3.2], [2.6, -0.8, side * 3.9], [1.4, 0.2, side * 4.4]], 0.14, pieces * 2, 4), FLAME);
    // Ears and cheek fins.
    for (let i = 0; i < 3; i++) gold(ball(1, 9), i % 2 ? DEEP : FLAME, { x: -1.4 - i * 0.35, y: 0.5 - i * 0.85, z: side * (1.6 + i * 0.05), ry: side * 0.75, rz: 0.35 + i * 0.3, scale: [1.5, 0.36, 0.13] });
  }
  // Mane: three rows of flames streaming back.
  const locks = fine ? 9 : 6;
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < locks; i++) {
      const a = (i / (locks - 1) - 0.5) * 3.7;
      const [y, z] = [Math.cos(a), Math.sin(a)];
      const [r, long, x] = [1.35 + row * 0.12, 2.6 - row * 0.3 + (i % 2) * 0.7, -0.9 - row * 1.1];
      gold(horn([[x, y * r, z * r], [x - long * 0.5, y * (r + 0.75), z * (r + 0.75)], [x - long, y * (r + 0.7) + 0.5, z * (r + 0.7)]], 0.34, fine ? 6 : 3, fine ? 6 : 4), [FLAME, 0xf07a2a, GOLD][row]!);
    }
  }
  for (let i = 0; i < 4; i++) {
    gold(horn([[1.1 + i * 0.7, -1.75 - i * 0.22, (i % 2 - 0.5) * 0.7], [0.7 + i * 0.6, -2.7 - i * 0.2, (i % 2 - 0.5) * 0.9], [-0.2 + i * 0.6, -3.3 - i * 0.2, 0]], 0.26, pieces / 2, sides), FLAME);
  }
}

/** A line of tubes like the steel arches of the real bridge, inside scales, ribs and a crest. */
function body(s: Shapes, fine: boolean): { scales: Matrix4[] } {
  const pieces = fine ? 170 : 84;
  const frame = (t: number) => {
    const [a, b] = [dragonPoint(Math.max(0, t - 0.002)), dragonPoint(Math.min(1, t + 0.002))];
    const slope = Math.atan2(b.y - a.y, b.x - a.x);
    const p = dragonPoint(t);
    return { ...p, slope, nx: -Math.sin(slope), ny: Math.cos(slope) };
  };
  for (let tube = 0; tube < 5; tube++) {
    const angle = Math.PI / 2 + (tube / 5) * Math.PI * 2 + Math.PI; // one tube at the very bottom
    const line = Array.from({ length: 90 }, (_, i) => {
      const f = frame(i / 89);
      const [up, out] = [Math.sin(angle) * f.radius * 0.6, Math.cos(angle) * f.radius * 0.6];
      return new Vector3(f.x + f.nx * up, f.y + f.ny * up, out);
    });
    const low = Math.sin(angle) < 0;
    s.add(taper(new CatmullRomCurve3(line), (_, at) => dragonAt(at.x).radius * 0.46, pieces, fine ? 9 : 6), low ? PALE : GOLD, {}, 'metal', 0);
  }

  // Ribs, and a crest of flames along the back.
  const ribs = fine ? 62 : 36;
  for (let i = 1; i < ribs; i++) {
    const f = frame(i / ribs);
    const ring = new TubeGeometry(new CatmullRomCurve3(Array.from({ length: 8 }, (_, k) => {
      const a = (k / 8) * Math.PI * 2;
      return new Vector3(0, Math.sin(a) * f.radius * 1.06, Math.cos(a) * f.radius * 1.06);
    }), true), fine ? 16 : 9, 0.13, fine ? 5 : 3, true);
    s.add(ring, DEEP, { x: f.x, y: f.y, rz: f.slope }, 'metal', 0);
  }
  const spikes = fine ? 88 : 56;
  for (let i = 0; i < spikes; i++) {
    const f = frame((i + 0.5) / spikes);
    const tall = (0.75 + f.radius * 0.75) * (i % 2 ? 1 : 0.78);
    const spike = new ConeGeometry(0.62, tall, 4);
    s.add(spike, i % 2 ? FLAME : 0xf4902c, { x: f.x + f.nx * (f.radius + tall * 0.4) - Math.cos(f.slope) * tall * 0.22, y: f.y + f.ny * (f.radius + tall * 0.4), rz: f.slope + 0.45, scale: [1, 1, 0.24] }, 'metal', 0.1);
  }

  // Tail: a flower of five petals and a long tip.
  const end = frame(0);
  const tail = s.at({ x: end.x, y: end.y });
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * 0.42 + (i / 6) * Math.PI * 0.95;
    const long = i % 2 ? 2.5 : 3.3;
    tail.add(ball(1, fine ? 12 : 7), i % 2 ? FLAME : PALE, { x: Math.cos(a) * long * 0.85, y: Math.sin(a) * long * 0.85 + 0.2, z: (i % 2) * 0.25, rz: a, scale: [long * 0.75, 0.62, 0.2] }, 'metal', 0);
  }
  tail.add(ball(0.85, 12), GOLD, { y: 0.1 }, 'metal', 0);

  // Places for overlapping scales over the back and sides.
  const scales: Matrix4[] = [];
  const across = fine ? 9 : 5;
  const step = fine ? 0.0068 : 0.0125;
  for (let row = 0, t = 0.02; t < 0.995; row++, t += step) {
    const f = frame(t);
    for (let i = 0; i < across; i++) {
      const a = ((i + (row % 2) * 0.5) / across - 0.5) * 3.9;
      const [up, out] = [Math.cos(a), Math.sin(a)];
      const outward = new Vector3(f.nx * up, f.ny * up, out);
      const forward = new Vector3(Math.cos(f.slope), Math.sin(f.slope), 0);
      const lifted = outward.clone().addScaledVector(forward, 0.22).normalize();
      const side = new Vector3().crossVectors(lifted, forward).normalize();
      const along = new Vector3().crossVectors(side, lifted);
      const size = f.radius * (fine ? 0.62 : 1.05);
      scales.push(new Matrix4()
        .makeBasis(along, lifted, side.negate())
        .scale(new Vector3(size * (fine ? 1.15 : 1.05), size, size))
        .setPosition(f.x + outward.x * f.radius * 1.03, f.y + outward.y * f.radius * 1.03, outward.z * f.radius * 1.03));
    }
  }
  return { scales };
}

/** One rounded scale: tip towards the tail, a raised middle. */
function scaleShape(): BufferGeometry {
  const rim = [[0.55, 0], [0.1, 0.62], [-0.5, 0.52], [-0.95, 0], [-0.5, -0.52], [0.1, -0.62]] as const;
  const positions: number[] = [];
  rim.forEach(([x, z], i) => {
    const [nx, nz] = rim[(i + 1) % rim.length]!;
    positions.push(-0.1, 0.17, 0, nx, 0, nz, x, 0, z);
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function deck(s: Shapes, fine: boolean): void {
  const line = route();
  const half = bridge.depth / 2;
  s.add(sweep(line, beam(half, -half, -1.1, 0)), 0xf0e6d4, {}, 'matte', 0);
  for (const side of [-1, 1]) {
    s.add(sweep(line, [[side * 3.9 - 1.75, 0.03], [side * 3.9 + 1.75, 0.03]]), PALETTE.asphalt, {}, 'matte', 0);
    s.add(sweep(line, [[side * 3.9 - 0.07, 0.05], [side * 3.9 + 0.07, 0.05]]), PALETTE.white, {}, 'matte', 0);
    s.add(sweep(line, beam(side * half + 0.16, side * half - 0.16, 0, 0.28)), PALETTE.stone, {}, 'matte', 0);
    s.add(sweep(line, beam(side * half + 0.07, side * half - 0.07, 1.0, 1.14)), PALETTE.white, {}, 'matte', 0);
    if (fine) s.add(sweep(line, beam(side * half + 0.04, side * half - 0.04, 0.6, 0.68)), PALETTE.white, {}, 'matte', 0);
    // A band of light along the edge, doubled by the water.
    const edge = side * (half + 0.03);
    s.add(sweep(line, side > 0 ? [[edge, -0.55], [edge, -0.3]] : [[edge, -0.3], [edge, -0.55]]), PALETTE.cream, {}, 'lamp', 0);
  }
  const place = s.at({ z: bridge.z });
  const post = new BoxGeometry(0.12, 1, 0.12);
  for (let x = -bridge.width / 2; x <= bridge.width / 2; x += fine ? 2.5 : 5) {
    for (const side of [-1, 1]) place.add(post, PALETTE.white, { x, y: DECK + 0.5, z: side * half }, 'matte', 0);
  }
  for (let x = -78; x <= 78; x += 12) {
    for (const side of [-1, 1]) {
      place.add(rod(0.06, 0.1, 4.4, 6), PALETTE.white, { x, y: DECK + 2.2, z: side * (half - 0.5) }, 'matte', 0);
      place.add(ball(0.34, 8), PALETTE.cream, { x, y: DECK + 4.5, z: side * (half - 0.5) }, 'lamp');
    }
  }

  // Piers where the body dips through the deck: a V on a footing in the water.
  const span = ((DRAGON.neckX - DRAGON.tailX) * DRAGON.neckFrom) / DRAGON.arches;
  for (let i = 0; i <= DRAGON.arches; i++) {
    const pier = place.at({ x: DRAGON.tailX + span * i });
    pier.add(box(4.6, 1.3, 9.5, 0.5), PALETTE.stoneDark, { y: river.y + 0.2 });
    for (const side of [-1, 1]) {
      pier.add(new BoxGeometry(1.15, 7.0, 6.4), 0xf7eddb, { x: side * 1.75, y: 2.2, rz: side * -0.4 }, 'matte', 0.2);
    }
  }
  // Round columns under the approach spans.
  for (const [i, s2] of line.entries()) {
    if (s2.y < 2.4 || i % 2 === 0 || Math.abs(s2.x) <= bridge.width / 2) continue;
    s.add(rod(0.8, 0.95, s2.y + 1.2, 12), 0xf7eddb, { x: s2.x, y: (s2.y - 1.1 + river.y - 1) / 2, z: s2.z });
  }

  // Hangers from the arches to the deck.
  for (let x = -62; x <= 64; x += 2.4) {
    const p = dragonAt(x);
    const foot = p.y - p.radius;
    if (foot < DECK + 0.9) continue;
    for (const side of [-1, 1]) {
      const [y0, z0, y1, z1] = [DECK, side * 1.9, foot + 0.5, side * p.radius * 0.6];
      place.add(rod(0.045, 0.045, Math.hypot(y1 - y0, z1 - z0), 4), PALETTE.white, { x, y: (y0 + y1) / 2, z: (z0 + z1) / 2, rx: Math.atan2(z1 - z0, y1 - y0) }, 'matte', 0);
    }
  }
}

/** Cầu Rồng: the golden dragon that carries a bridge over Sông Hàn and breathes fire. */
export function buildDragonBridge(quality: Quality): { group: Group; animate: Animate } {
  const fine = quality.bloom;
  const group = new Group();
  group.name = 'dragon-bridge';

  const road = new Shapes();
  deck(road, fine);
  group.add(road.build('bridge-deck', false));

  const s = new Shapes();
  const { scales } = body(s.at({ z: bridge.z }), fine);
  const headPlace = { x: HEAD.x, y: HEAD.y, z: bridge.z + 1.2, ry: HEAD.turn, rz: HEAD.nod, scale: HEAD.size };
  head(s.at(headPlace), fine);
  // The neck reaches into the head.
  const top = dragonPoint(1);
  s.add(
    taper(new CatmullRomCurve3([[top.x - 1.5, top.y - 0.1, bridge.z], [top.x + 1, top.y + 0.3, bridge.z], [top.x + 3.6, HEAD.y - 0.6, bridge.z + 0.4], [HEAD.x, HEAD.y, bridge.z + 1.2]].map((p) => new Vector3(...(p as [number, number, number])))), (t) => 1.45 + t * 0.55, 12, fine ? 16 : 9),
    GOLD, {}, 'metal', 0.1,
  );
  const material = dragonMaterial();
  const dragon = new Mesh(s.geometry('metal'), material);
  dragon.name = 'dragon';
  dragon.receiveShadow = false;

  const shape = new Shapes().add(scaleShape(), 0xffc548, {}, 'metal', 0);
  const plates = new InstancedMesh(shape.geometry('metal'), material, scales.length);
  const toBridge = new Matrix4().makeTranslation(0, 0, bridge.z);
  scales.forEach((m, i) => plates.setMatrixAt(i, m.premultiply(toBridge)));
  plates.name = 'dragon-scales';
  group.add(dragon, plates, s.build('dragon-eyes', false));

  const sign = createSign(vi.signs.bridge, 13, 2.7, '#5a1d0c', '#ffcf5c');
  sign.position.set(3.7, DECK - 0.1, bridge.z + bridge.depth / 2 + 0.45);
  group.add(sign);

  const fire = createFire(13);
  const mouth = new Vector3(3.6, -0.75, 0).applyMatrix4(matrixOf(headPlace));
  fire.mesh.position.copy(mouth);
  fire.mesh.quaternion.copy(new Quaternion().setFromRotationMatrix(matrixOf({ ry: HEAD.turn, rz: -0.12 })));
  group.add(fire.mesh);

  return {
    group: mirrored(group),
    animate(time) {
      setShowTime(time);
      fire.update(firePhase(time), time);
    },
  };
}
