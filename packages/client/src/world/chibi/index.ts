import { type Expression, type Look } from '@racket/shared';
import {
  type BufferGeometry,
  CanvasTexture,
  Group,
  type Material,
  Mesh,
  MeshStandardMaterial,
  SkinnedMesh,
  Sphere,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { litByLamps, simpler } from '../stage.ts';
import { softShadow } from '../softShadow.ts';
import { buildBody, HEAD_RADIUS, HEAD_Y } from './body.ts';
import { HAIRS } from './colors.ts';
import { drawFace } from './face.ts';
import { HAIR_SHAPES } from './hair.ts';
import { type ChibiMotion, createMotion, pose } from './motion.ts';
import { createRacket, RACKET_LENGTH } from '../../hall/racket.ts';
import { createBones, JOINT_NAMES, JOINTS } from './skeleton.ts';
import { HAND, type Stroke, swingArm } from './swing.ts';

export type { ChibiMotion };

export interface Chibi {
  readonly group: Group;
  /** Height of the highest hair or hat above the ground, right now. */
  readonly top: number;
  readonly blinking: boolean;
  setLook(look: Look): void;
  /** Smiles for a moment. */
  cheer(): void;
  /** Waves with the right hand, or takes a bite. */
  gesture(kind: 'wave' | 'eat'): void;
  /** Fewer triangles, for slow devices and in the distance. */
  setPlain(on: boolean): void;
  /** Whether the sun draws this character's shadow. */
  setCasting(on: boolean): void;
  /** Only in a match. */
  setRacket(on: boolean): void;
  /** With a racket in hand `stroke` says what the arm does. */
  update(motion: ChibiMotion, dt: number, stroke?: Stroke | null): void;
  /** Head and shoulders hang after a lost point. */
  bow(on: boolean): void;
  /** Turns the head, in radians from straight ahead. */
  lookTowards(yaw: number): void;
  /** Gives everything back. The character must not be used afterwards. */
  dispose(): void;
}

export interface ChibiOptions {
  /** The soft patch on the ground. Without it somebody else draws one. */
  readonly patch?: boolean;
  readonly plain?: boolean;
}

const BLINK = 0.12;
const CHEER = 1.1;
const GESTURE = { wave: 1.8, eat: 1.2 };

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

  peek(key: string): T | undefined {
    return this.#items.get(key)?.value;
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
const skinMaterial = () => (skin ??= litByLamps(new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })));

/** A patch on the front (+z) of the head that carries the drawn face. */
let patch: BufferGeometry | null = null;
function facePatch(): BufferGeometry {
  const wide = 2.0;
  return (patch ??= new SphereGeometry(HEAD_RADIUS * 1.012, 32, 24, Math.PI / 2 - wide / 2, wide, Math.PI * 0.27, Math.PI * 0.48));
}

let created = 0;

/** A character: one smooth body with bones, a face and a soft shadow. */
export function createChibi(first: Look, { patch: ownPatch = true, plain: startPlain = false }: ChibiOptions = {}): Chibi {
  const seed = created++;
  const group = new Group();
  const figure = createBones();
  const { skeleton, bones, rest, setHairPivot } = figure;
  const body = new SkinnedMesh(undefined, skinMaterial());
  body.name = 'chibi';
  body.castShadow = body.receiveShadow = true;
  body.add(bones.root);
  body.boundingSphere = new Sphere(new Vector3(0, 1.9, 0), 3); // a jump included
  const faceMaterial = litByLamps(new MeshStandardMaterial({ transparent: true, roughness: 0.7 }));
  const face = new Mesh(facePatch(), faceMaterial);
  face.position.y = HEAD_Y - JOINTS.head.at[1];
  bones.head.add(face);
  const ground = softShadow();
  group.add(body);
  if (ownPatch) group.add(ground);
  body.bind(skeleton, body.matrixWorld);

  let look: Look | null = null;
  let maps: Record<'open' | 'closed', CanvasTexture>;
  let isPlain = startPlain;
  /** The bodies of this look that were used so far, so that switching between them costs nothing. */
  const held = new Map<boolean, string>();
  const wearBody = () => {
    const { hair, hairColor, shirt } = look!;
    const key = `${hair} ${hairColor} ${shirt}${isPlain ? ' plain' : ''}`;
    if (held.get(isPlain) === key) return bodies.peek(key)!;
    held.set(isPlain, key);
    return bodies.take(key, () => (isPlain ? simpler(() => buildBody(look!)) : buildBody(look!)));
  };
  const faceKey = (l: Look) => `${l.expression} ${l.hairColor}`;
  const motion = createMotion(seed);
  let racket: Group | null = null;
  let blinking = false;
  /** In the background of a plain world. */
  let standing = false;
  let cheering = 0;
  let gesture: 'wave' | 'eat' = 'wave';
  let gesturing = 0;
  let bowed = false;
  let bowing = 0;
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
      look = next;
      // Take the new ones first, so that whatever stays the same is not made again.
      const old = [...held.values()];
      held.clear();
      body.geometry = wearBody();
      wear();
      const [y, z] = HAIR_SHAPES[next.hair].pivot;
      setHairPivot(HEAD_Y + y, z);
      for (const key of old) bodies.release(key);
    },
    cheer() {
      cheering = CHEER;
      wear();
    },
    gesture(kind) {
      gesture = kind;
      gesturing = GESTURE[kind];
    },
    bow(on) {
      bowed = on;
    },
    setPlain(on) {
      isPlain = on;
      body.geometry = wearBody();
      ground.visible = !on; // drawn together with the others
      standing = on;
    },
    setCasting(on) {
      body.castShadow = on;
    },
    lookTowards(yaw) {
      motion.look = yaw;
    },
    dispose() {
      group.removeFromParent();
      for (const key of held.values()) bodies.release(key);
      held.clear();
      faces.release(worn);
      faceMaterial.dispose();
      skeleton.dispose();
    },
    setRacket(on) {
      if (on && !racket) {
        racket = createRacket();
        racket.position.y = HAND;
        bones.elbowL.add(racket);
      }
      if (racket) racket.visible = on;
    },
    update(now, dt, stroke = null) {
      const { turns, lift, hips, tall } = pose(motion, now, dt);
      for (const joint of JOINT_NAMES) {
        const turn = turns[joint];
        if (turn) bones[joint].rotation.set(turn[0], turn[1], turn[2], 'YXZ');
      }
      const [x, y, z] = rest('hips');
      bones.hips.position.set(x + hips[0], y + hips[1], z);
      bones.root.position.set(0, (height = lift), 0);
      const wide = 1 / Math.sqrt(tall);
      bones.root.scale.set(wide, tall, wide);
      bowing += ((bowed ? 1 : 0) - bowing) * (1 - Math.exp(-7 * dt));
      if (bowing > 0.01) {
        bones.head.rotation.x += 0.42 * bowing;
        bones.chest.rotation.x += 0.2 * bowing;
      }
      if (racket?.visible) swingArm(figure, stroke, RACKET_LENGTH, Math.sin(motion.stride) * motion.run);

      if (gesturing > 0) {
        gesturing = Math.max(0, gesturing - dt);
        const t = 1 - gesturing / GESTURE[gesture];
        const share = Math.min(1, t * 6, (1 - t) * 6);
        // The skeleton names sides as seen from the front: "L" is the right hand.
        const { armL: arm, elbowL: elbow } = bones;
        if (gesture === 'wave') {
          arm.rotation.set(0, 0, arm.rotation.z + (-2.55 + Math.sin(t * 26) * 0.28 - arm.rotation.z) * share, 'YXZ');
        } else {
          arm.rotation.set(arm.rotation.x + (-1.15 - arm.rotation.x) * share, arm.rotation.y, arm.rotation.z + (0.35 - arm.rotation.z) * share, 'YXZ');
          elbow.rotation.x += (-1.75 + Math.sin(t * 22) * 0.12 - elbow.rotation.x) * share;
        }
      }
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
      ground.visible = far < 0.98 && !standing;
    },
  };
  chibi.setLook(first);
  return chibi;
}
