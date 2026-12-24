import type { Shuttle } from '@racket/shared';
import { AdditiveBlending, BufferAttribute, BufferGeometry, ConeGeometry, DoubleSide, DynamicDrawUsage, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Quaternion, RingGeometry, TorusGeometry, Vector3 } from 'three';
import { softShadow } from '../world/softShadow.ts';
import { ball, finishMaterial, Shapes } from '../world/stage.ts';

/** Larger than life, so that it can be followed across the court. */
const SIZE = 3.3;
const TRAIL = 14;

export interface ShuttleView {
  readonly group: Group;
  /** Where it is, how fast, and where its trail should glow (0 to 1). */
  update(at: Shuttle, trail: number, dt: number): void;
  /** The place where it will land, or none. */
  aim(spot: { readonly x: number; readonly z: number } | null, time: number): void;
  /** It appears somewhere else: no trail from there to here. */
  jump(): void;
}

function feathers(): Group {
  const shapes = new Shapes();
  shapes.add(ball(0.0145, 14), 0xfff7ea, { z: 0.03, scale: [1, 1, 1.15] });
  shapes.add(new TorusGeometry(0.0143, 0.0028, 6, 18), 0x16a34a, { z: 0.022 });
  shapes.add(new TorusGeometry(0.0225, 0.0012, 5, 20), 0xffffff, { z: -0.012 });
  const group = new Group();
  const cork = new Mesh(shapes.geometry(), finishMaterial('matte'));
  cork.castShadow = true;
  const skirt = new ConeGeometry(0.034, 0.066, 16, 1, true).rotateX(Math.PI / 2).translate(0, 0, -0.012);
  group.add(cork, new Mesh(skirt, new MeshStandardMaterial({ color: 0xffffff, side: DoubleSide, roughness: 0.7, flatShading: true, emissive: 0xffffff, emissiveIntensity: 0.38 })));
  group.scale.setScalar(SIZE);
  return group;
}

/** The shuttle, its trail, its shadow and the ring where it will land. */
export function createShuttleView(): ShuttleView {
  const group = new Group();
  const body = feathers();
  const shadow = softShadow();
  shadow.position.y = 0.03;

  const points: Vector3[] = [];
  const positions = new BufferAttribute(new Float32Array(TRAIL * 6), 3).setUsage(DynamicDrawUsage);
  const colors = new BufferAttribute(new Float32Array(TRAIL * 6), 3).setUsage(DynamicDrawUsage);
  const ribbon = new BufferGeometry();
  ribbon.setAttribute('position', positions);
  ribbon.setAttribute('color', colors);
  ribbon.setIndex(Array.from({ length: TRAIL - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat());
  const trail = new Mesh(ribbon, new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }));
  trail.frustumCulled = false;
  trail.renderOrder = 4;

  const ring = new Mesh(
    new RingGeometry(0.24, 0.31, 36).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.85, depthWrite: false }),
  );
  ring.position.y = 0.035;
  ring.renderOrder = 2;
  ring.visible = false;
  group.add(body, shadow, trail, ring);

  const front = new Vector3(0, 0, 1);
  const heading = new Vector3(0, -1, 0);
  const wanted = new Quaternion();
  let glow = 0;
  return {
    group,
    jump() {
      points.length = 0;
      glow = 0;
    },
    aim(spot, time) {
      ring.visible = spot !== null;
      if (!spot) return;
      ring.position.x = spot.x;
      ring.position.z = spot.z;
      ring.scale.setScalar(1 + 0.12 * Math.sin(time * 7));
    },
    update(at, strength, dt) {
      body.position.set(at.x, Math.max(at.y, 0.05), at.z);
      const speed = Math.hypot(at.vx, at.vy, at.vz);
      if (speed > 0.3) heading.set(at.vx, at.vy, at.vz).normalize();
      else if (at.y > 0.3) heading.set(0, -1, 0);
      wanted.setFromUnitVectors(front, heading);
      // The cork is heavy: it turns to the front soon after a hit.
      body.quaternion.slerp(wanted, 1 - Math.exp(-28 * dt));
      shadow.position.x = at.x;
      shadow.position.z = at.z;
      shadow.scale.setScalar(0.22 + Math.min(0.3, at.y * 0.03));

      if (dt > 0) {
        points.unshift(body.position.clone());
        points.length = Math.min(points.length, TRAIL);
        glow += (strength - glow) * (1 - Math.exp(-(strength > glow ? 60 : 7) * dt));
      }
      trail.visible = glow > 0.02 && points.length > 1;
      if (!trail.visible) return;
      for (let i = 0; i < TRAIL; i++) {
        const p = points[Math.min(i, points.length - 1)]!;
        const fade = 1 - i / (TRAIL - 1);
        const width = 0.055 * fade;
        positions.setXYZ(i * 2, p.x, p.y + width, p.z);
        positions.setXYZ(i * 2 + 1, p.x, p.y - width, p.z);
        const light = glow * fade * fade;
        for (const j of [0, 1]) colors.setXYZ(i * 2 + j, light, light * 0.86, light * 0.5);
      }
      positions.needsUpdate = colors.needsUpdate = true;
    },
  };
}
