import type { Point } from '@racket/shared';
import { ConeGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, RingGeometry } from 'three';

export interface RunMarker {
  readonly group: Group;
  /** Shows the marker at the end of a run, or hides it. */
  update(goal: Point | undefined, time: number): void;
}

/** A ripple on the ground and a bouncing pointer where an automatic run ends. */
export function createRunMarker(): RunMarker {
  const group = new Group();
  group.visible = false;
  const material = (opacity: number) =>
    new MeshBasicMaterial({ color: 0xff4d6d, transparent: true, opacity, depthWrite: false, side: DoubleSide });
  const flat = (inner: number, outer: number) => new RingGeometry(inner, outer, 40).rotateX(-Math.PI / 2);
  const ring = new Mesh(flat(0.42, 0.56), material(0.95));
  const ripple = new Mesh(flat(0.9, 1), material(0.8));
  const pointer = new Mesh(new ConeGeometry(0.28, 0.6, 20).rotateX(Math.PI), material(1));
  ring.position.y = ripple.position.y = 0.07;
  ring.renderOrder = ripple.renderOrder = 4;
  group.add(ring, ripple, pointer);
  return {
    group,
    update(goal, time) {
      group.visible = goal !== undefined;
      if (!goal) return;
      group.position.set(goal.x, 0, goal.z);
      const beat = (time * 1.3) % 1;
      ripple.scale.setScalar(0.5 + beat * 0.9);
      ripple.material.opacity = 0.8 * (1 - beat);
      pointer.position.y = 1.1 + Math.abs(Math.sin(time * 4)) * 0.35;
      pointer.rotation.y = time * 2;
    },
  };
}
