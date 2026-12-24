import { type Expression, type Look } from '@racket/shared';
import {
  type BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Group,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SkinnedMesh,
  Sphere,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { buildBody, HEAD_RADIUS, HEAD_Y } from './body.ts';
import { HAIRS } from './colors.ts';
import { drawFace } from './face.ts';
import { HAIR_SHAPES } from './hair.ts';
import { type ChibiMotion, createMotion, pose } from './motion.ts';
import { createBones, JOINT_NAMES, JOINTS } from './skeleton.ts';

export type { ChibiMotion };

export interface Chibi {
  readonly group: Group;
  /** Height of the highest hair or hat above the ground, right now. */
  readonly top: number;
  readonly blinking: boolean;
  setLook(look: Look): void;
  /** Smiles for a moment. */
  cheer(): void;
  update(motion: ChibiMotion, dt: number): void;
  /** Turns the head, in radians from straight ahead. */
  lookTowards(yaw: number): void;
}

const BLINK = 0.12;
const CHEER = 1.1;

/** Things that several characters may share. Freed when the last one stops using them. */
class Shared<T> {
  readonly #items = new Map<string, { value: T; users: number }>();
  readonly #free: (value: T) => void;

  constructor(free: (value: T) => void) {
    this.#free = free;
  }

  take(key: string, make: () => T): T {
    const item = this.#items.get(key) ?? { value: make(), users: 0 };
    item.users++;
    this.#items.set(key, item);
    return item.value;
  }

  release(key: string): void {
    const item = this.#items.get(key);
    if (!item || --item.users > 0) return;
    this.#items.delete(key);
    this.#free(item.value);
  }
}

const bodies = new Shared<BufferGeometry>((g) => g.dispose());
const faces = new Shared<Record<'open' | 'closed', CanvasTexture>>((f) => {
  f.open.dispose();
  f.closed.dispose();
});

function faceTexture(expression: Expression, eyes: string, closed: boolean): CanvasTexture {
  const texture = new CanvasTexture(drawFace(expression, eyes, closed));
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

let skin: Material | null = null;
const skinMaterial = () => (skin ??= new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));

/** A patch on the front (+z) of the head that carries the drawn face. */
let patch: BufferGeometry | null = null;
function facePatch(): BufferGeometry {
  const wide = 2.0;
  return (patch ??= new SphereGeometry(HEAD_RADIUS * 1.012, 32, 24, Math.PI / 2 - wide / 2, wide, Math.PI * 0.27, Math.PI * 0.48));
}

let shadow: { geometry: BufferGeometry; material: Material } | null = null;
function softShadow(): Mesh {
  if (!shadow) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const fade = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    fade.addColorStop(0, 'rgba(30, 34, 60, 0.6)');
    fade.addColorStop(0.55, 'rgba(30, 34, 60, 0.3)');
    fade.addColorStop(1, 'rgba(30, 34, 60, 0)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 128, 128);
    shadow = {
      geometry: new CircleGeometry(0.72, 24).rotateX(-Math.PI / 2),
      material: new MeshBasicMaterial({ map: new CanvasTexture(canvas), transparent: true, depthWrite: false }),
    };
  }
  const mesh = new Mesh(shadow.geometry, shadow.material);
  mesh.position.y = 0.05;
  mesh.renderOrder = 2;
  return mesh;
}

let created = 0;

/** A character: one smooth body with bones, a face and a soft shadow. */
export function createChibi(first: Look): Chibi {
  const seed = created++;
  const group = new Group();
  const { skeleton, bones, rest, setHairPivot } = createBones();
  const body = new SkinnedMesh(undefined, skinMaterial());
  body.name = 'chibi';
  body.castShadow = body.receiveShadow = true;
  body.add(bones.root);
  body.boundingSphere = new Sphere(new Vector3(0, 1.9, 0), 3); // a jump included
  const faceMaterial = new MeshStandardMaterial({ transparent: true, roughness: 0.7 });
  const face = new Mesh(facePatch(), faceMaterial);
  face.position.y = HEAD_Y - JOINTS.head.at[1];
  bones.head.add(face);
  const ground = softShadow();
  group.add(body, ground);
  body.bind(skeleton, body.matrixWorld);

  let look: Look | null = null;
  let maps: Record<'open' | 'closed', CanvasTexture>;
  const bodyKey = (l: Look) => `${l.hair} ${l.hairColor} ${l.shirt}`;
  const faceKey = (l: Look) => `${l.expression} ${l.hairColor}`;
  const motion = createMotion(seed);
  let blinking = false;
  let cheering = 0;
  /** The face that is on: while cheering a happy one. */
  let worn = '';
  let untilBlink = 1 + ((seed * 1.7) % 4);
  let height = 0;

  const wear = () => {
    const { hairColor, expression } = look!;
    const face: Look = { ...look!, expression: cheering > 0 && expression !== 'cool' ? 'happy' : expression };
    const key = faceKey(face);
    if (key !== worn) {
      const { eyes } = HAIRS[hairColor];
      maps = faces.take(key, () => ({ open: faceTexture(face.expression, eyes, false), closed: faceTexture(face.expression, eyes, true) }));
      if (worn) faces.release(worn);
      worn = key;
    }
    faceMaterial.map = blinking ? maps.closed : maps.open;
  };

  const chibi: Chibi = {
    group,
    get top() {
      return HEAD_Y + HAIR_SHAPES[look!.hair].top + height;
    },
    get blinking() {
      return blinking;
    },
    setLook(next) {
      const old = look;
      look = next;
      // Take the new ones first, so that whatever stays the same is not made again.
      body.geometry = bodies.take(bodyKey(next), () => buildBody(next));
      wear();
      const [y, z] = HAIR_SHAPES[next.hair].pivot;
      setHairPivot(HEAD_Y + y, z);
      if (old) bodies.release(bodyKey(old));
    },
    cheer() {
      cheering = CHEER;
      wear();
    },
    lookTowards(yaw) {
      motion.look = yaw;
    },
    update(now, dt) {
      const { turns, lift, hips, tall } = pose(motion, now, dt);
      for (const joint of JOINT_NAMES) {
        const turn = turns[joint];
        if (turn) bones[joint].rotation.set(turn[0], turn[1], turn[2], 'YXZ');
      }
      const [x, y, z] = rest('hips');
      bones.hips.position.set(x + hips[0], y + hips[1], z);
      bones.root.position.y = height = lift;
      const wide = 1 / Math.sqrt(tall);
      bones.root.scale.set(wide, tall, wide);

      if (cheering > 0 && (cheering -= dt) <= 0) wear();
      untilBlink -= dt;
      if (untilBlink <= 0) {
        blinking = !blinking;
        // Sometimes a second blink follows at once.
        untilBlink = blinking ? BLINK : Math.random() < 0.2 ? 0.14 : 2.5 + Math.random() * 3.5;
        faceMaterial.map = blinking ? maps.closed : maps.open;
      }

      const far = Math.min(now.height / 2.2, 1);
      ground.scale.setScalar(1 - far * 0.45);
      ground.visible = far < 0.98;
    },
  };
  chibi.setLook(first);
  return chibi;
}
