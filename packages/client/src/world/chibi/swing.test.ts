import { Group, Object3D, Vector3 } from 'three';
import { expect, test } from 'vitest';
import { RACKET_LENGTH } from '../../hall/racket.ts';
import { PLAYER } from '../../hall/size.ts';
import { createMotion, pose } from './motion.ts';
import { createBones, JOINT_NAMES } from './skeleton.ts';
import { HAND, STROKE_END, swingArm } from './swing.ts';

const RACKET = RACKET_LENGTH;

function figure() {
  const bones = createBones();
  const group = new Group();
  group.add(bones.bones.root);
  group.position.set(1.5, 0, -3);
  group.rotation.y = 2.2;
  const head = new Object3D();
  head.position.y = HAND - RACKET;
  bones.bones.elbowL.add(head);
  const state = createMotion(3);
  return {
    /** Strings, seen from the feet. */
    strings(phase: number, at: Vector3, speed = 3) {
      const { turns, lift, hips } = pose(state, { speed, height: 0, verticalSpeed: 0, grounded: true, turning: 0 }, 1 / 60);
      for (const joint of JOINT_NAMES) {
        const turn = turns[joint];
        if (turn) bones.bones[joint].rotation.set(turn[0], turn[1], turn[2], 'YXZ');
      }
      const [x, y, z] = bones.rest('hips');
      bones.bones.hips.position.set(x + hips[0], y + hips[1], z);
      bones.bones.root.position.set(0, lift, 0);
      swingArm(bones, { phase, at }, RACKET);
      group.updateMatrixWorld(true);
      return { place: group.worldToLocal(head.getWorldPosition(new Vector3())), stretch: bones.bones.armL.scale.y };
    },
  };
}

test('the strings are at the shuttle when they meet, for 200 strokes', () => {
  const body = figure();
  let longest = 0;
  for (let i = 0; i < 200; i++) {
    const angle = i * 2.4;
    const y = 0.15 + ((i * 37) % 100) / 41;
    const far = (0.2 + ((i * 53) % 100) / 87) * (y > 1.8 ? 0.65 : 1);
    const at = new Vector3(Math.sin(angle) * far, y, Math.cos(angle) * far * 0.9).divideScalar(PLAYER);
    const { place, stretch } = body.strings(0, at, i % 6);
    expect(place.distanceTo(at), `stroke ${i} at ${at.toArray().map((n) => n.toFixed(2)).join(' ')}`).toBeLessThan(0.12);
    longest = Math.max(longest, stretch);
  }
  expect(longest).toBeLessThan(1.6);
});

test('the racket moves without jumps from start to end', () => {
  for (const at of [new Vector3(0.4, 2.5, 0.3), new Vector3(1, 1.1, 0.2), new Vector3(-0.8, 1.1, 0.3), new Vector3(0.3, 0.3, 0.8)]) {
    const body = figure();
    let before: Vector3 | null = null;
    for (let phase = -0.4; phase < STROKE_END + 0.05; phase += 1 / 240) {
      const { place } = body.strings(phase, at, 0);
      if (before) expect(place.distanceTo(before), `at ${phase.toFixed(3)}`).toBeLessThan(0.4);
      before = place.clone();
    }
  }
});
