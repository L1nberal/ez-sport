import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Bones } from './skeleton.ts';

/** A stroke as seen by the body: when and where the racket meets the shuttle. */
export interface Stroke {
  /** Seconds from the meeting, negative before it. */
  readonly phase: number;
  /** The meeting point seen from the feet, with +z in front of the body. */
  readonly at: { readonly x: number; readonly y: number; readonly z: number };
}

/** The hand below the elbow, where the racket hangs. */
export const HAND = -0.23;
const UPPER = 0.25;
/** Shoulder to the middle of the strings with a straight arm. */
export const armLength = (racket: number) => UPPER - HAND + racket;

type V3 = readonly [number, number, number];
/** The arm at one moment: where the upper arm points, and the side to which the elbow bends. */
interface Hold {
  readonly aim: V3;
  readonly side: V3;
  /** How far the elbow is bent. */
  readonly bend: number;
}
type Height = 'high' | 'side' | 'low';
/** Up and out to the side, where it is seen from behind too. */
const READY: Hold = { aim: [-0.6, -0.7, 0.2], side: [-0.3, 0.9, 0.3], bend: 1.8 };
const BACK: Record<Height, Hold> = {
  high: { aim: [-0.55, 0.45, -0.3], side: [0, 0, -1], bend: 2 },
  side: { aim: [-0.9, -0.1, -0.5], side: [0, 0, -1], bend: 0.7 },
  low: { aim: [-0.5, -0.75, -0.55], side: [0, -0.4, 0.8], bend: 0.3 },
};
/** The side of the straight arm at the meeting. */
const MEET: Record<Height, V3> = { high: [0, 0, -1], side: [0, 0, -1], low: [0, 0.6, 0.8] };
const THROUGH: Record<Height, Hold> = {
  high: { aim: [0.45, -0.45, 0.8], side: [0, 1, 0.5], bend: 0.25 },
  side: { aim: [0.5, 0.2, 0.85], side: [-1, 0.2, 0.4], bend: 0.4 },
  low: { aim: [0.15, 0.75, 0.7], side: [0, 0.7, -0.7], bend: 0.4 },
};
const START = -0.34;
const DRAWN = -0.11;
const PASSED = 0.13;
const REST = 0.46;
export const STROKE_END = REST;

const heightOf = (y: number): Height => (y > 1.7 ? 'high' : y < 0.75 ? 'low' : 'side');
const smooth = (t: number) => t * t * (3 - 2 * t);
/** How much the body goes along: all of it at the meeting. */
const share = (phase: number) => (phase < 0 ? smooth(Math.max(0, 1 + phase / 0.2)) : smooth(Math.max(0, 1 - phase / 0.32)));

const down = new Vector3();
const across = new Vector3();
const face = new Vector3();
const target = new Vector3();
const basis = new Matrix4();
const back = new Matrix4();
const from = new Quaternion();
const to = new Quaternion();

/** The turn that lets the arm point along `aim` and bend towards `side`. */
function turnOf(out: Quaternion, { aim, side }: Pick<Hold, 'aim' | 'side'>): Quaternion {
  down.set(...aim).normalize().negate();
  face.set(...side);
  face.addScaledVector(down, -face.dot(down));
  // A side along the arm says nothing; any other will do.
  if (face.lengthSq() < 0.02) face.set(0, 1, 0).addScaledVector(down, -down.y);
  if (face.lengthSq() < 0.02) face.set(1, 0, 0).addScaledVector(down, -down.x);
  face.normalize();
  return out.setFromRotationMatrix(basis.makeBasis(across.crossVectors(down, face), down, face));
}

/**
 * Puts the racket arm where the stroke needs it, after the body has its pose. Without a stroke the racket waits
 * beside the body. At phase 0 the middle of the strings is at the meeting point.
 */
export function swingArm({ bones }: Bones, stroke: Stroke | null, racket: number, sway = 0): void {
  // The skeleton names sides as seen from the front: the right hand of the figure is "L".
  const { root, chest, armL: arm, elbowL: elbow, armR: free } = bones;
  arm.scale.set(1, 1, 1);
  if (!stroke || stroke.phase < START || stroke.phase > REST) {
    turnOf(arm.quaternion, { ...READY, aim: [READY.aim[0] + sway * 0.08, READY.aim[1], READY.aim[2]] });
    elbow.rotation.set(-READY.bend, 0, 0);
    return;
  }
  const { phase, at } = stroke;
  const height = heightOf(at.y);
  const body = share(phase);

  // The shoulders turn towards the shuttle, and a free arm helps to balance.
  chest.rotation.y += Math.max(-0.7, Math.min(0.9, Math.atan2(at.x, Math.max(0.5, at.z)) * 0.5)) * body;
  if (height === 'high' && phase < 0) free.rotation.set(-2.3 * body, 0, 0.3);

  const reach = armLength(racket);
  const measure = () => {
    root.updateMatrixWorld(true);
    // From the space of the feet into that of the chest.
    back.copy(root.parent!.matrixWorld).invert().multiply(chest.matrixWorld).invert();
    return target.set(at.x, at.y, at.z).applyMatrix4(back).sub(arm.position).length();
  };
  // A step towards a far shuttle or away from a close one, and up on the toes for a high one.
  for (let i = 0; i < 2; i++) {
    const missing = measure() - reach;
    const flat = Math.hypot(at.x, at.z) || 1;
    const step = Math.max(-0.45, Math.min(0.55, missing)) * body * (height === 'high' ? 0.45 : 0.9);
    root.position.x += (at.x / flat) * step;
    root.position.z += (at.z / flat) * step;
    if (missing > 0 && height === 'high') root.position.y += Math.min(0.3, missing) * 0.7 * body;
  }
  const distance = measure();
  target.divideScalar(distance);

  const keys: (Hold & { time: number })[] = [
    { time: START, ...READY },
    { time: DRAWN, ...BACK[height] },
    { time: 0, aim: [target.x, target.y, target.z], side: MEET[height], bend: 0 },
    { time: PASSED, ...THROUGH[height] },
    { time: REST, ...READY },
  ];
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1]!.time <= phase) i++;
  const [a, b] = [keys[i]!, keys[i + 1]!];
  let t = (phase - a.time) / (b.time - a.time);
  // Fast through the shuttle, soft everywhere else.
  t = b.time === 0 ? t * t : a.time === 0 ? 1 - (1 - t) * (1 - t) : smooth(t);
  arm.quaternion.slerpQuaternions(turnOf(from, a), turnOf(to, b), t);
  elbow.rotation.set(-(a.bend + (b.bend - a.bend) * t), 0, 0);
  const stretch = Math.max(0, 1 - Math.abs(phase) / 0.07);
  arm.scale.y = 1 + (distance / reach - 1) * stretch;
}
