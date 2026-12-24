import {
  BoxGeometry,
  BufferAttribute,
  type BufferGeometry,
  Color,
  type ColorRepresentation,
  CylinderGeometry,
  Euler,
  Group,
  type IUniform,
  type Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  InstancedMesh,
  type Object3D,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** How a surface reacts to light. Shapes of the same finish are drawn together. */
export type Finish = 'matte' | 'metal' | 'glass' | 'glow' | 'lamp';

export interface Placement {
  readonly x?: number;
  readonly y?: number;
  readonly z?: number;
  readonly rx?: number;
  readonly ry?: number;
  readonly rz?: number;
  readonly scale?: number | readonly [number, number, number];
}

const FINISHES: Record<Finish, () => Material> = {
  matte: () => new MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }),
  metal: () => new MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.75, envMapIntensity: 1.6 }),
  glass: () => new MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.35, envMapIntensity: 1.8 }),
  /** Always bright, and brighter after dark. */
  glow: () => new MeshBasicMaterial({ vertexColors: true }),
  /** Glass by day, lit from inside after dark. */
  lamp: () => new MeshStandardMaterial({ vertexColors: true, roughness: 0.1, metalness: 0.3, envMapIntensity: 1.8, emissive: 0xff8f2e }),
};

/** 0 by day, 1 at night. */
export const lampLevel: IUniform<number> = { value: 0 };
export function setLampLevel(level: number): void {
  lampLevel.value = level;
  // Bright enough to bloom, and warmer after dark.
  (finishMaterial('glow') as MeshBasicMaterial).color.setRGB(1.45 + level * 1.1, 1.45 + level * 0.15, 1.45 - level * 0.7);
  (finishMaterial('lamp') as MeshStandardMaterial).emissiveIntensity = level * 2.3;
}
/** The colour of daylight, for surfaces that draw themselves without lights. */
export const ambientLight: IUniform<Color> = { value: new Color(0xffffff) };

const materials = new Map<Finish, Material>();
export function finishMaterial(finish: Finish): Material {
  let material = materials.get(finish);
  if (!material) {
    material = FINISHES[finish]();
    materials.set(finish, material);
  }
  return material;
}

export function matrixOf(p: Placement): Matrix4 {
  const s = p.scale ?? 1;
  const scale = typeof s === 'number' ? new Vector3(s, s, s) : new Vector3(...s);
  return new Matrix4().compose(
    new Vector3(p.x ?? 0, p.y ?? 0, p.z ?? 0),
    new Quaternion().setFromEuler(new Euler(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0)),
    scale,
  );
}

/**
 * Collects coloured shapes and merges them into one mesh per finish, so a whole building or the whole
 * campus costs a handful of draw calls. Colours are baked in, slightly darker towards the foot of each shape.
 */
export class Shapes {
  readonly #parts: Map<Finish, BufferGeometry[]>;
  readonly #matrix: Matrix4;

  constructor(parts: Map<Finish, BufferGeometry[]> = new Map(), matrix = new Matrix4()) {
    this.#parts = parts;
    this.#matrix = matrix;
  }

  /** The same collection seen from another origin. */
  at(placement: Placement): Shapes {
    return new Shapes(this.#parts, this.#matrix.clone().multiply(matrixOf(placement)));
  }

  add(
    source: BufferGeometry,
    color: ColorRepresentation,
    placement: Placement = {},
    finish: Finish = 'matte',
    shade = finish === 'matte' ? 0.16 : 0,
  ): this {
    const geometry = source.index ? source.toNonIndexed() : source.clone();
    for (const name of Object.keys(geometry.attributes)) {
      if (name !== 'position' && name !== 'normal') geometry.deleteAttribute(name);
    }
    geometry.applyMatrix4(matrixOf(placement));
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    const height = Math.max(box.max.y - box.min.y, 1e-6);
    const positions = geometry.getAttribute('position');
    const base = new Color(color);
    const colors = new Float32Array(positions.count * 3);
    for (let i = 0; i < positions.count; i++) {
      const up = (positions.getY(i) - box.min.y) / height;
      const light = 1 - shade * (1 - up) ** 2;
      colors[i * 3] = base.r * light;
      colors[i * 3 + 1] = base.g * light;
      colors[i * 3 + 2] = base.b * light;
    }
    geometry.setAttribute('color', new BufferAttribute(colors, 3));
    geometry.applyMatrix4(this.#matrix);
    const list = this.#parts.get(finish);
    if (list) list.push(geometry);
    else this.#parts.set(finish, [geometry]);
    return this;
  }

  /** Adds a shape that brings its own colours. */
  addColoured(source: BufferGeometry, finish: Finish = 'matte'): this {
    const list = this.#parts.get(finish) ?? [];
    this.#parts.set(finish, [...list, source]);
    return this;
  }

  /** One geometry with everything of one finish. */
  geometry(finish: Finish = 'matte'): BufferGeometry {
    const parts = this.#parts.get(finish);
    if (!parts) throw new Error(`No ${finish} shapes`);
    const merged = mergeGeometries(parts);
    for (const part of parts) part.dispose();
    this.#parts.delete(finish);
    return merged;
  }

  build(name: string, shadows = true): Group {
    const group = new Group();
    group.name = name;
    for (const finish of [...this.#parts.keys()]) {
      const mesh = new Mesh(this.geometry(finish), finishMaterial(finish));
      mesh.castShadow = shadows && finish !== 'glow';
      mesh.receiveShadow = finish !== 'glow';
      group.add(mesh);
    }
    return group;
  }
}

/** Where the player's chest is. Things in front of it become see-through. */
export const playerAt = { value: new Vector3(0, -100, 0) };
/** Lets the player be seen through this material, by leaving out points in a fine pattern. */
export function seeThrough<T extends Material>(material: T): T {
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.uniforms.playerAt = playerAt;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 playerAt;')
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        vec3 toPlayer = (viewMatrix * vec4(playerAt, 1.0)).xyz;
        float along = dot(-vViewPosition, toPlayer) / dot(toPlayer, toPlayer);
        if (along > 0.0 && along < 0.94) {
          float aside = distance(-vViewPosition, toPlayer * along);
          float hidden = 0.85 * smoothstep(2.3, 1.3, aside) * smoothstep(0.94, 0.86, along);
          if (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) < hidden) discard;
        }`,
      );
  };
  material.customProgramCacheKey = () => `${key} see-through`;
  return material;
}

/** Warm light from the lamps on people, so that faces can be read at night. */
export function litByLamps<T extends Material>(material: T): T {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.lampsNear = lampLevel;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float lampsNear;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(0.34, 0.25, 0.17) * lampsNear;');
  };
  material.customProgramCacheKey = () => 'lit-by-lamps';
  return material;
}

/** A copy that can get its own shader, and still lights up together with the original. */
function follower(material: Material): Material {
  const copy = material.clone();
  if (material instanceof MeshBasicMaterial) (copy as MeshBasicMaterial).color = material.color;
  if (material instanceof MeshStandardMaterial) {
    Object.defineProperty(copy, 'emissiveIntensity', { get: () => material.emissiveIntensity });
  }
  return copy;
}

/** 0..1: how far the camera is inside a building. */
export const wallsOpen = { value: 0 };
/** Leaves out what stands between the player and a camera that went into a building. */
export function opening(group: Group): Group {
  const own = new Map<Material, Material>();
  const open = (material: Material): Material => {
    const copy = follower(material);
    copy.onBeforeCompile = (shader, renderer) => {
      material.onBeforeCompile(shader, renderer);
      shader.uniforms.playerAt = playerAt;
      shader.uniforms.wallsOpen = wallsOpen;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 playerAt;\nuniform float wallsOpen;')
        .replace(
          '#include <clipping_planes_fragment>',
          `#include <clipping_planes_fragment>
          if (wallsOpen > 0.0 && 1.0 / gl_FragCoord.w < -(viewMatrix * vec4(playerAt, 1.0)).z + 1.2
            && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) < wallsOpen) discard;`,
        );
    };
    copy.customProgramCacheKey = () => `${material.customProgramCacheKey()} opening`;
    return copy;
  };
  group.traverse((o) => {
    const mesh = o as Mesh<BufferGeometry, Material>;
    if (!mesh.isMesh) return;
    if (!own.has(mesh.material)) own.set(mesh.material, open(mesh.material));
    mesh.material = own.get(mesh.material)!;
  });
  return group;
}

/** The same for a whole built group. Lights keep their own material. */
export function seeThroughGroup(group: Group): Group {
  for (const mesh of group.children as Mesh<BufferGeometry, Material>[]) {
    if (!(mesh.material instanceof MeshBasicMaterial)) mesh.material = seeThrough(follower(mesh.material));
  }
  return group;
}

let share = 1;
/** Everything made inside `build` gets fewer sides: for shapes that stand in on slow devices. */
export function simpler<T>(build: () => T): T {
  share = 0.5;
  try {
    return build();
  } finally {
    share = 1;
  }
}
/** A number of sides, lower inside `simpler`. */
export const fewer = (wanted: number, least = 4) => (share === 1 ? wanted : Math.max(least, Math.round(wanted * share)));

const changes: Record<'sparse' | 'plain', ((on: boolean) => void)[]> = { sparse: [], plain: [] };
/** Runs `change` whenever the world becomes sparse or plain, and when it is full again. */
export const onDetail = (step: 'sparse' | 'plain', change: (on: boolean) => void) => void changes[step].push(change);
export function setWorldDetail(detail: { readonly sparse: boolean; readonly plain: boolean }): void {
  for (const step of ['sparse', 'plain'] as const) for (const change of changes[step]) change(detail[step]);
}
/** Another shape for the same mesh. */
export function standIn(mesh: Mesh, step: 'sparse' | 'plain', geometry: BufferGeometry): void {
  const full = mesh.geometry;
  onDetail(step, (on) => (mesh.geometry = on ? geometry : full));
}

/** Builds a group twice, the second time with simpler shapes that stand in at `step`. */
export function withStandIn(step: 'sparse' | 'plain', build: () => Group): Group {
  const group = build();
  const simple = simpler(build);
  group.children.forEach((mesh, i) => standIn(mesh as Mesh, step, (simple.children[i] as Mesh).geometry));
  return group;
}

/** A box with soft edges. */
export function box(width: number, height: number, depth: number, radius = 0.12): BufferGeometry {
  if (share < 1) return new BoxGeometry(width, height, depth);
  const r = Math.min(radius, width / 2.01, height / 2.01, depth / 2.01);
  return new RoundedBoxGeometry(width, height, depth, r > 0.1 ? 2 : 1, r);
}
export const rod = (top: number, bottom: number, height: number, around = 16) =>
  new CylinderGeometry(top, bottom, height, fewer(around, 3));
export const ball = (radius: number, detail = 16) => new SphereGeometry(radius, fewer(detail), Math.max(3, Math.ceil(fewer(detail) * 0.75)));

/** The same thing in many places. North and south are separate, so the half behind the camera costs nothing. */
export function repeat(geometry: BufferGeometry, finish: Finish, places: readonly Matrix4[], shadows = false, simple?: readonly ['sparse' | 'plain', BufferGeometry]): Group {
  const group = new Group();
  for (const north of [true, false]) {
    const half = places.filter((m) => m.elements[14]! < 0 === north);
    if (half.length === 0) continue;
    const mesh = new InstancedMesh(geometry, finishMaterial(finish), half.length);
    half.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.castShadow = shadows;
    mesh.receiveShadow = true;
    if (simple) standIn(mesh, ...simple);
    group.add(mesh);
  }
  return group;
}

/** Things in this layer are seen in the river as well. */
export const MIRROR_LAYER = 1;
export function mirrored<T extends Object3D>(object: T): T {
  object.traverse((child) => child.layers.enable(MIRROR_LAYER));
  return object;
}

/** Runs once per drawn frame with the time in seconds since start and since the last frame. */
export type Animate = (time: number, dt: number) => void;

/** Repeatable "random" numbers in [0, 1), so the campus looks the same for everyone. */
export function scatter(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}
