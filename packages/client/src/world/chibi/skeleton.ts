import { Bone, Matrix4, Skeleton } from 'three';

/** Every bone with its parent and its place in the resting pose, in metres. The front is +z, "L" is -x. */
export const JOINTS = {
  root: { parent: null, at: [0, 0, 0] },
  hips: { parent: 'root', at: [0, 0.62, 0] },
  chest: { parent: 'hips', at: [0, 0.92, 0] },
  head: { parent: 'chest', at: [0, 1.5, 0] },
  hair: { parent: 'head', at: [0, 1.98, 0] },
  armL: { parent: 'chest', at: [-0.34, 1.25, 0] },
  elbowL: { parent: 'armL', at: [-0.34, 1.0, 0] },
  armR: { parent: 'chest', at: [0.34, 1.25, 0] },
  elbowR: { parent: 'armR', at: [0.34, 1.0, 0] },
  legL: { parent: 'hips', at: [-0.2, 0.62, 0] },
  kneeL: { parent: 'legL', at: [-0.2, 0.37, 0] },
  footL: { parent: 'kneeL', at: [-0.2, 0.2, 0] },
  legR: { parent: 'hips', at: [0.2, 0.62, 0] },
  kneeR: { parent: 'legR', at: [0.2, 0.37, 0] },
  footR: { parent: 'kneeR', at: [0.2, 0.2, 0] },
} as const satisfies Record<string, { parent: string | null; at: readonly [number, number, number] }>;

export type Joint = keyof typeof JOINTS;
export const JOINT_NAMES = Object.keys(JOINTS) as Joint[];
export const jointIndex = (joint: Joint): number => JOINT_NAMES.indexOf(joint);

export interface Bones {
  readonly skeleton: Skeleton;
  readonly bones: Readonly<Record<Joint, Bone>>;
  /** Resting place of a bone relative to its parent. */
  rest(joint: Joint): readonly [number, number, number];
  /** Hair and hats swing around a different point for each style. Given in the resting pose. */
  setHairPivot(y: number, z: number): void;
}

export function createBones(): Bones {
  const bones = {} as Record<Joint, Bone>;
  const places = new Map<Joint, readonly [number, number, number]>(JOINT_NAMES.map((name) => [name, JOINTS[name].at]));
  const rest = (name: Joint): readonly [number, number, number] => {
    const [x, y, z] = places.get(name)!;
    const parent = JOINTS[name].parent;
    if (!parent) return [x, y, z];
    const [px, py, pz] = places.get(parent)!;
    return [x - px, y - py, z - pz];
  };
  const inverse = (name: Joint) => {
    const [x, y, z] = places.get(name)!;
    return new Matrix4().makeTranslation(-x, -y, -z);
  };
  for (const name of JOINT_NAMES) {
    bones[name] = new Bone();
    bones[name].name = name;
    bones[name].position.set(...rest(name));
    const parent = JOINTS[name].parent;
    if (parent) bones[parent].add(bones[name]);
  }
  const skeleton = new Skeleton(JOINT_NAMES.map((name) => bones[name]), JOINT_NAMES.map(inverse));
  return {
    skeleton,
    bones,
    rest,
    setHairPivot(y, z) {
      places.set('hair', [0, y, z]);
      bones.hair.position.set(...rest('hair'));
      skeleton.boneInverses[jointIndex('hair')]!.copy(inverse('hair'));
    },
  };
}
