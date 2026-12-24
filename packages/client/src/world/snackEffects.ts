import { Color, DynamicDrawUsage, Group, InstancedMesh, Matrix4, MeshBasicMaterial, SphereGeometry } from 'three';

const COUNT = 36;
const PUFF = new Color(0xffffff);
const DROP = new Color(0xf8b83a);
const LEAF = new Color(0x9bd33a);

export interface SnackEffects {
  readonly group: Group;
  /** A little cloud behind a foot. */
  puff(x: number, z: number): void;
  /** Drops of tea when a boosted jump leaves the ground. */
  splash(x: number, z: number): void;
  animate(dt: number): void;
}

/** Small balls that grow, fall and shrink. One draw call, and none while nothing is in the air. */
export function createSnackEffects(): SnackEffects {
  const mesh = new InstancedMesh(new SphereGeometry(1, 10, 8), new MeshBasicMaterial({ transparent: true, opacity: 0.75, depthWrite: false }), COUNT);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  const balls = Array.from({ length: COUNT }, (_, i) => {
    mesh.setColorAt(i, PUFF);
    return { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, fall: 0, size: 0, age: 1, life: 1 };
  });
  const group = new Group();
  group.name = 'snack-effects';
  group.add(mesh);
  mesh.visible = false;
  let next = 0;
  let turn = 0;
  const send = (color: Color, ball: Omit<(typeof balls)[number], 'age'>) => {
    Object.assign(balls[next]!, ball, { age: 0 });
    mesh.setColorAt(next, color);
    mesh.instanceColor!.needsUpdate = true;
    next = (next + 1) % COUNT;
    mesh.visible = true;
  };
  const matrix = new Matrix4();
  return {
    group,
    puff(x, z) {
      turn += 2.4;
      send(PUFF, { x: x + Math.sin(turn) * 0.12, y: 0.12, z: z + Math.cos(turn) * 0.12, vx: Math.sin(turn) * 0.4, vy: 0.7, vz: Math.cos(turn) * 0.4, fall: 0, size: 0.19, life: 0.5 });
    },
    splash(x, z) {
      for (let i = 0; i < 10; i++) {
        const angle = (i / 10) * Math.PI * 2;
        const speed = 1.6 + (i % 3) * 0.5;
        send(i % 4 === 0 ? LEAF : DROP, { x, y: 0.25, z, vx: Math.cos(angle) * speed, vy: 3.2 + (i % 2) * 0.9, vz: Math.sin(angle) * speed, fall: 11, size: 0.085, life: 0.7 });
      }
    },
    animate(dt) {
      if (!mesh.visible) return;
      let alive = false;
      balls.forEach((b, i) => {
        b.age += dt;
        const t = Math.min(1, b.age / b.life);
        if (t < 1) alive = true;
        b.vy -= b.fall * dt;
        b.x += b.vx * dt;
        b.y = Math.max(0.03, b.y + b.vy * dt);
        b.z += b.vz * dt;
        const size = t >= 1 ? 0 : b.size * Math.min(1, t * 6 + 0.4) * (1 - t * t);
        mesh.setMatrixAt(i, matrix.makeScale(size, size, size).setPosition(b.x, b.y, b.z));
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.visible = alive;
    },
  };
}
