import { BACKDROP } from '@racket/shared';
import {
  AdditiveBlending,
  BatchedMesh,
  type BufferGeometry,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from 'three';
import type { AssetId } from '../assets/manifest.ts';
import { loadModel } from '../assets/models.ts';
import { PALETTE } from './palette.ts';
import { ambientLight, type Animate, ball, box, type Finish, finishMaterial, lampLevel, mirrored, onDetail, rod, Shapes } from './stage.ts';
import { BOATS, TRAFFIC_END, trafficPosition, type Vehicle, type VehicleKind, VEHICLES } from './trafficPlan.ts';

/** What a vehicle looks like: a body, and lamps that shine after dark. */
type Look = Partial<Record<'matte' | 'glow', BufferGeometry>>;

const finish = (s: Shapes): Look => ({ matte: s.geometry('matte'), glow: s.geometry('glow') });

/** A soft dark patch below, since the city has no shadows of its own. */
const patch = (s: Shapes, wide: number, long: number) =>
  s.add(rod(1, 1, 0.01, 14), 0x4f5a6b, { y: 0.03, scale: [wide / 2, 1, long / 2] }, 'matte', 0);

/** Front is +z. */
function carLights(s: Shapes, wide: number, long: number, y: number): void {
  for (const side of [-1, 1]) {
    s.add(box(0.36, 0.2, 0.08, 0.04), PALETTE.warmLight, { x: side * wide * 0.33, y, z: long / 2 }, 'glow');
    s.add(box(0.3, 0.18, 0.08, 0.04), 0xd8211c, { x: side * wide * 0.34, y: y + 0.08, z: -long / 2 }, 'glow');
  }
}

/** Drives until the real model arrives, and stays if it never does. */
function simpleCar(color: number, tall: number): Look {
  const s = new Shapes();
  patch(s, 2.3, 4.6);
  s.add(box(2, 0.75, 4.2, 0.3), color, { y: 0.8 });
  s.add(box(1.7, tall, 2.3, 0.3), PALETTE.glass, { y: 1.1 + tall / 2, z: -0.25 });
  s.add(box(1.72, 0.14, 2.1, 0.06), color, { y: 1.12 + tall, z: -0.25 });
  for (const x of [-0.95, 0.95]) for (const z of [-1.3, 1.3]) s.add(rod(0.42, 0.42, 0.28, 12), PALETTE.ink, { x, y: 0.42, z, rz: Math.PI / 2 });
  carLights(s, 2, 4.22, 0.85);
  return finish(s);
}

function motorbike(style: 'helmet' | 'hat' | 'box', paint: number, shirt: number): Look {
  const s = new Shapes();
  patch(s, 0.9, 2);
  for (const z of [-0.62, 0.66]) {
    s.add(rod(0.31, 0.31, 0.13, 14), 0x2b3140, { y: 0.31, z, rz: Math.PI / 2 }, 'matte', 0);
    s.add(rod(0.16, 0.16, 0.15, 10), 0xd6dde6, { y: 0.31, z, rz: Math.PI / 2 }, 'matte', 0);
  }
  s.add(box(0.3, 0.26, 0.95, 0.1), paint, { y: 0.5, z: -0.2 });
  s.add(box(0.34, 0.62, 0.16, 0.08), paint, { y: 0.72, z: 0.45, rx: -0.3 });
  s.add(box(0.3, 0.12, 0.75, 0.06), 0x33302f, { y: 0.77, z: -0.32 });
  s.add(rod(0.03, 0.03, 0.62, 6), 0x3c4454, { y: 1.08, z: 0.4, rz: Math.PI / 2 }, 'matte', 0);
  s.add(ball(0.1, 8), PALETTE.warmLight, { y: 0.98, z: 0.55 }, 'glow');
  s.add(box(0.18, 0.08, 0.05, 0.02), 0xd8211c, { y: 0.66, z: -0.82 }, 'glow');
  // The rider, with a big head like everyone on the campus.
  const skin = PALETTE.skin;
  for (const x of [-0.17, 0.17]) s.add(rod(0.09, 0.08, 0.5, 7), 0x2c3e63, { x, y: 0.72, z: 0.02, rx: 1.1 });
  s.add(ball(0.27, 10), shirt, { y: 1.05, z: -0.2, scale: [0.9, 1.15, 0.8] });
  for (const x of [-0.25, 0.25]) s.add(rod(0.06, 0.07, 0.55, 7), shirt, { x, y: 1.12, z: 0.1, rx: 1.35 });
  s.add(ball(0.33, 12), skin, { y: 1.58, z: -0.14 });
  for (const x of [-0.12, 0.12]) s.add(ball(0.045, 6), PALETTE.ink, { x, y: 1.57, z: 0.17 }, 'matte', 0);
  if (style === 'hat') {
    s.add(rod(0.02, 0.62, 0.34, 16), 0xecd9a4, { y: 1.88, z: -0.14 });
  } else {
    s.add(ball(0.37, 12), style === 'box' ? 0x2fae5b : 0xf2476a, { y: 1.68, z: -0.18, scale: [1, 0.88, 1.02] });
    s.add(box(0.5, 0.05, 0.2, 0.02), PALETTE.white, { y: 1.72, z: 0.15 });
  }
  if (style === 'box') s.add(box(0.62, 0.6, 0.55, 0.08), 0x2fae5b, { y: 1.12, z: -0.78 });
  return finish(s);
}

/** A tour boat like those below Cầu Rồng: dragon head, two decks and rows of lanterns. */
function dragonBoat(): Look {
  const s = new Shapes();
  s.add(ball(1, 16), 0xb8341f, { y: 0.35, scale: [2.1, 1.15, 7.4] });
  s.add(box(3.9, 0.35, 12, 0.15), PALETTE.gold, { y: 0.95 });
  s.add(box(3.2, 1.5, 8, 0.2), 0xfff0d6, { y: 1.9, z: -0.6 });
  s.add(box(3.7, 0.24, 8.8, 0.1), 0xd6543a, { y: 2.75, z: -0.6 });
  s.add(box(3.9, 0.3, 7.4, 0.14), 0xd6543a, { y: 4.75, z: -0.9 });
  s.add(box(2.7, 0.28, 6.4, 0.14), PALETTE.gold, { y: 5.0, z: -0.9 });
  for (const x of [-1.6, 1.6]) {
    for (let i = 0; i < 5; i++) {
      s.add(rod(0.07, 0.07, 1.9, 6), PALETTE.gold, { x, y: 3.75, z: -4.3 + i * 1.7 }, 'matte', 0);
      s.add(box(0.08, 0.75, 1.0, 0.03), PALETTE.warmLight, { x: x * 1.01, y: 2.0, z: -3.9 + i * 1.6 }, 'glow');
      s.add(ball(0.24, 8), PALETTE.lantern, { x: x * 1.12, y: 4.3, z: -3.5 + i * 1.7, scale: [1, 0.85, 1] }, 'glow');
    }
  }
  // Neck and head in front, a curled tail behind.
  for (const [y, z, r] of [[1.4, 6.0, 0.62], [2.1, 6.7, 0.56], [2.9, 7.0, 0.52], [3.6, 6.9, 0.5], [1.5, -6.4, 0.5], [2.3, -7.0, 0.38], [3.0, -6.9, 0.26]] as const) {
    s.add(ball(r, 10), PALETTE.gold, { y, z, scale: [1, 1.25, 1] });
  }
  s.add(ball(1, 12), PALETTE.gold, { y: 4.2, z: 7.4, scale: [0.72, 0.62, 0.95] });
  s.add(ball(1, 10), PALETTE.gold, { y: 4.1, z: 8.4, scale: [0.5, 0.32, 0.7] });
  s.add(ball(1, 8), 0xe8502a, { y: 3.7, z: 8.2, rx: 0.35, scale: [0.4, 0.14, 0.62] });
  for (const x of [-1, 1]) {
    s.add(ball(0.17, 8), PALETTE.white, { x: x * 0.5, y: 4.5, z: 7.9 }, 'glow');
    s.add(rod(0.02, 0.13, 1.3, 7), 0xffe3a3, { x: x * 0.42, y: 5.05, z: 6.7, rx: -0.8 });
    s.add(ball(1, 8), 0xe8502a, { x: x * 0.7, y: 4.0, z: 6.7, scale: [0.12, 0.5, 0.75] });
  }
  return finish(s);
}

function simpleBoat(color: number): Look {
  const s = new Shapes();
  s.add(ball(1, 14), color, { y: 0.3, scale: [2, 1.1, 6] });
  s.add(box(3.4, 0.25, 9, 0.1), PALETTE.cream, { y: 0.9 });
  s.add(box(2.7, 1.6, 5, 0.2), PALETTE.white, { y: 1.8, z: -0.8 });
  s.add(box(3.1, 0.2, 5.6, 0.1), color, { y: 2.7, z: -0.8 });
  boatLights(s, 1.38, 1.9, 4);
  return finish(s);
}
function boatLights(s: Shapes, x: number, y: number, long: number): void {
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) s.add(ball(0.15, 7), PALETTE.warmLight, { x: side * x, y: y + 0.55, z: (i / 3 - 0.5) * long }, 'glow');
  }
}

const MODELS: readonly AssetId[] = ['taxi', 'sedan', 'suv', 'van', 'hatchback', 'river-boat', 'ferry'];

/** Adds our own lamps, and the patch below a car, to a loaded model. */
function dress(id: AssetId, model: BufferGeometry): Look {
  model.computeBoundingBox();
  const { min, max } = model.boundingBox!;
  const [wide, long] = [max.x - min.x, max.z - min.z];
  const s = new Shapes();
  if (id === 'river-boat' || id === 'ferry') {
    model.translate(0, -0.35, 0); // sits in the water
    boatLights(s, wide * 0.36, (max.y - min.y) * 0.5, long * 0.42);
    return { matte: model, glow: s.geometry('glow') };
  }
  patch(s, wide * 1.12, long * 1.06);
  carLights(s, wide, long + 0.02, 0.8);
  return { matte: s.addColoured(model).geometry('matte'), glow: s.geometry('glow') };
}

/** Draws many different shapes in one call per finish, and skips the ones out of view. */
class Fleet {
  readonly group = new Group();
  readonly #vehicles: readonly Vehicle[];
  #parts: { mesh: BatchedMesh; slots: (number | null)[] }[] = [];

  constructor(vehicles: readonly Vehicle[]) {
    this.#vehicles = vehicles;
  }

  use(looks: ReadonlyMap<VehicleKind, Look>): void {
    for (const { mesh } of this.#parts) {
      this.group.remove(mesh);
      mesh.dispose();
    }
    const kinds = [...new Set(this.#vehicles.map((v) => v.kind))];
    this.#parts = (['matte', 'glow'] satisfies Finish[]).map((name) => {
      const shapes = kinds.flatMap((kind) => looks.get(kind)?.[name] ?? []);
      const size = shapes.reduce((sum, g) => sum + g.getAttribute('position').count, 0);
      const mesh = new BatchedMesh(this.#vehicles.length, size, 0, finishMaterial(name));
      mesh.name = `traffic-${name}`;
      mesh.sortObjects = false;
      mesh.frustumCulled = false; // each vehicle is checked on its own
      mesh.receiveShadow = name === 'matte';
      const ids = new Map(kinds.map((kind) => [kind, looks.get(kind)?.[name] ? mesh.addGeometry(looks.get(kind)![name]!) : null]));
      const slots = this.#vehicles.map((v) => {
        const id = ids.get(v.kind) ?? null;
        return id === null ? null : mesh.addInstance(id);
      });
      this.group.add(mesh);
      return { mesh, slots };
    });
  }

  show(index: number, on: boolean): void {
    for (const { mesh, slots } of this.#parts) {
      const slot = slots[index];
      if (slot !== null && slot !== undefined) mesh.setVisibleAt(slot, on);
    }
  }

  place(index: number, matrix: Matrix4): void {
    for (const { mesh, slots } of this.#parts) {
      const slot = slots[index];
      if (slot !== null && slot !== undefined) mesh.setMatrixAt(slot, matrix);
    }
  }
}

/** Flat patterns that travel with something: light in front of cars, foam behind boats. */
function decals(count: number, wide: number, long: number, shift: number, fragment: string, additive: boolean): InstancedMesh {
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    ...(additive ? { blending: AdditiveBlending } : {}),
    uniforms: { level: lampLevel, ambient: ambientLight },
    vertexShader: /* glsl */ `
      varying vec2 vPlace;
      void main() {
        vPlace = uv;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float level;
      uniform vec3 ambient;
      varying vec2 vPlace;
      void main() {
        ${fragment}
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new InstancedMesh(new PlaneGeometry(wide, long).rotateX(-Math.PI / 2).translate(0, 0.05, shift), material, count);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  return mesh;
}

export interface Traffic {
  readonly group: Group;
  readonly animate: Animate;
  /** Swaps the simple vehicles for the real models, as far as they can be loaded. */
  loadModels(): Promise<void>;
}

/** Cars and motorbikes on both streets, boats on Sông Hàn. */
export function buildTraffic(): Traffic {
  const looks = new Map<VehicleKind, Look>([
    ['taxi', simpleCar(0xffc02e, 0.75)],
    ['sedan', simpleCar(0xf0583a, 0.7)],
    ['suv', simpleCar(0x3fae74, 0.85)],
    ['van', simpleCar(0x4a78d8, 1.0)],
    ['hatchback', simpleCar(0x35c08a, 0.7)],
    ['bike-helmet', motorbike('helmet', 0x3fa7ff, 0xffb02e)],
    ['bike-hat', motorbike('hat', 0xd6543a, 0xb48be0)],
    ['bike-box', motorbike('box', 0x3b4a63, 0x2fae5b)],
    ['river-boat', simpleBoat(0xe08a4a)],
    ['ferry', simpleBoat(0xe8583a)],
    ['dragon-boat', dragonBoat()],
  ]);
  const cars = new Fleet(VEHICLES);
  const boats = new Fleet(BOATS);
  const group = new Group();
  group.name = 'traffic';
  const beams = decals(VEHICLES.length, 3.4, 8, 6, /* glsl */ `
        float ahead = vPlace.y;
        float side = abs(vPlace.x - 0.5) * 2.0 / (0.45 + 0.55 * (1.0 - ahead));
        float light = smoothstep(1.0, 0.1, side) * smoothstep(0.0, 0.35, ahead) * smoothstep(1.0, 0.85, ahead);
        gl_FragColor = vec4(1.0, 0.72, 0.38, light * level * 0.3);`, true);
  const wakes = decals(BOATS.length, 9, 17, -7.5, /* glsl */ `
        float behind = vPlace.y;
        float side = abs(vPlace.x - 0.5) * 2.0;
        float arm = smoothstep(0.2, 0.0, abs(side - 0.25 - behind * 0.65));
        float churn = smoothstep(0.3, 0.0, side) * (0.6 + 0.4 * sin(behind * 60.0 + side * 14.0));
        gl_FragColor = vec4(vec3(0.92, 0.98, 1.0) * ambient, (arm * 0.8 + churn * 0.6) * smoothstep(1.0, 0.25, behind));`, false);
  group.add(cars.group, beams, wakes);

  /** Every second vehicle leaves when the world is plain, but only far away in the haze. */
  let half = false;
  onDetail('plain', (on) => (half = on));
  const gone = VEHICLES.map(() => false);

  const use = () => {
    cars.use(looks);
    boats.use(looks);
    gone.forEach((is, i) => is && cars.show(i, false));
    mirrored(boats.group);
  };
  use();
  group.add(boats.group);

  const matrix = new Matrix4();
  const at = new Vector3();
  const turn = new Quaternion();
  const angles = new Euler(0, 0, 0, 'YXZ');
  const size = new Vector3();
  let now = 0;
  const drive = (time: number) => {
    now = time;
    VEHICLES.forEach((v, i) => {
      const p = trafficPosition(v, time);
      const away = TRAFFIC_END - Math.abs(p.x);
      if (i % 2 === 1 && gone[i] !== half && (away < 8 || time < 1)) cars.show(i, !(gone[i] = half));
      size.setScalar(gone[i] ? 0 : Math.min(1, Math.max(0.001, away / 6))); // nobody pops up in the haze
      angles.set(0, p.facing, v.kind.startsWith('bike') ? Math.sin(time * 1.3 + v.drift) * 0.035 : 0);
      matrix.compose(at.set(p.x, 0.03, p.z), turn.setFromEuler(angles), size);
      cars.place(i, matrix);
      beams.setMatrixAt(i, matrix);
    });
    BOATS.forEach((v, i) => {
      const p = trafficPosition(v, time);
      size.setScalar(Math.min(1, Math.max(0.001, (TRAFFIC_END - Math.abs(p.x)) / 12)));
      angles.set(Math.sin(time * 0.7 + v.drift) * 0.018, p.facing, Math.sin(time * 0.9 + v.drift * 2) * 0.03);
      matrix.compose(at.set(p.x, BACKDROP.river.y + Math.sin(time * 1.1 + v.drift) * 0.08, p.z), turn.setFromEuler(angles), size);
      boats.place(i, matrix);
      angles.x = angles.z = 0;
      matrix.compose(at.setY(BACKDROP.river.y), turn.setFromEuler(angles), size);
      wakes.setMatrixAt(i, matrix);
    });
    beams.instanceMatrix.needsUpdate = wakes.instanceMatrix.needsUpdate = true;
  };
  drive(0);

  return {
    group,
    animate: drive,
    async loadModels() {
      const loaded = await Promise.allSettled(MODELS.map(async (id) => [id, dress(id, await loadModel(id))] as const));
      let arrived = 0;
      for (const result of loaded) {
        if (result.status !== 'fulfilled') continue;
        const [id, look] = result.value;
        for (const old of Object.values(looks.get(id)!)) old.dispose();
        looks.set(id, look);
        arrived++;
      }
      if (arrived === 0) return;
      use();
      drive(now);
    },
  };
}
