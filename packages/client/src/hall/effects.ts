import { AdditiveBlending, Color, DoubleSide, DynamicDrawUsage, Euler, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, RingGeometry, SphereGeometry, Vector3 } from 'three';
import { scatter } from '../world/stage.ts';

const SPARKS = 48;
const CONFETTI = 110;
const PAPER = [0xffd84d, 0xffffff, 0xff7aa8];

export interface Effects {
  readonly group: Group;
  /** A shuttle leaves the strings; `power` from 0 to 1. */
  hit(at: { readonly x: number; readonly y: number; readonly z: number }, power: number): void;
  /** A smash comes down. */
  land(x: number, z: number): void;
  /** Paper in the colour of the winner's shirt falls on their half; `big` at the end of a match. */
  cheer(z: number, color: number, big: boolean): void;
  /** Nothing is left from the last match. */
  clear(): void;
  animate(dt: number, eye: Vector3): void;
}

/** A ring that grows and fades once. */
function flash(color: number, inner: number, life: number) {
  const mesh = new Mesh(new RingGeometry(inner, 1, 40), new MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, side: DoubleSide, blending: AdditiveBlending }));
  mesh.renderOrder = 3;
  mesh.visible = false;
  let age = life;
  let size = 1;
  return {
    mesh,
    start(to: number) {
      age = 0;
      size = to;
      mesh.visible = true;
    },
    stop: () => void (mesh.visible = false),
    animate(dt: number) {
      if (!mesh.visible) return;
      age += dt;
      const t = Math.min(1, age / life);
      mesh.scale.setScalar(size * (0.25 + 0.75 * (1 - (1 - t) ** 3)));
      mesh.material.opacity = 0.85 * (1 - t) ** 2;
      mesh.visible = t < 1;
    },
  };
}

/** Everything is made once and used again. With `calm` only the quiet rings are shown. */
export function createEffects(calm: boolean): Effects {
  const random = scatter(4242);
  const burst = flash(0xfff0b8, 0.72, 0.22);
  const ground = flash(0xffd98a, 0.62, 0.5);
  ground.mesh.rotation.x = -Math.PI / 2;
  ground.mesh.position.y = 0.04;

  const sparkMesh = new InstancedMesh(new SphereGeometry(1, 8, 6), new MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.9, depthWrite: false }), SPARKS);
  const paperMesh = new InstancedMesh(new PlaneGeometry(0.19, 0.12), new MeshBasicMaterial({ side: DoubleSide }), CONFETTI);
  const make = (mesh: InstancedMesh, count: number) => {
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.visible = false;
    return Array.from({ length: count }, () => ({ at: new Vector3(), v: new Vector3(), age: 1, life: 1, size: 0, spin: 0 }));
  };
  const sparks = make(sparkMesh, SPARKS);
  const papers = make(paperMesh, CONFETTI);
  const color = new Color();
  for (let i = 0; i < CONFETTI; i++) paperMesh.setColorAt(i, color.set(0xffffff));
  const group = new Group();
  group.name = 'hall-effects';
  group.add(burst.mesh, ground.mesh, sparkMesh, paperMesh);

  let nextSpark = 0;
  let nextPaper = 0;
  const spray = (x: number, y: number, z: number, count: number, speed: number, size: number) => {
    if (calm) return;
    for (let i = 0; i < count; i++) {
      const spark = sparks[nextSpark]!;
      nextSpark = (nextSpark + 1) % SPARKS;
      const angle = (i / count) * Math.PI * 2 + random();
      spark.at.set(x, y, z);
      spark.v.set(Math.cos(angle), Math.sin(angle) * 0.8 + 0.35, random() - 0.5).multiplyScalar(speed * (0.6 + random() * 0.6));
      spark.age = 0;
      spark.life = 0.25 + random() * 0.2;
      spark.size = size * (0.7 + random() * 0.6);
    }
    sparkMesh.visible = true;
  };

  const matrix = new Matrix4();
  const turn = new Quaternion();
  const angles = new Euler();
  const scale = new Vector3();
  return {
    group,
    hit(at, power) {
      burst.mesh.position.set(at.x, at.y, at.z);
      burst.start(0.28 + power * 0.5);
      if (power > 0.35) spray(at.x, at.y, at.z, Math.round(3 + power * 9), 1.8 + power * 2.6, 0.03 + power * 0.022);
    },
    land(x, z) {
      ground.mesh.position.x = x;
      ground.mesh.position.z = z;
      ground.start(0.95);
      spray(x, 0.1, z, 12, 2.6, 0.045);
    },
    cheer(z, shirt, big) {
      if (calm) return;
      const count = big ? CONFETTI : 56;
      for (let i = 0; i < count; i++) {
        const index = nextPaper;
        const paper = papers[index]!;
        nextPaper = (nextPaper + 1) % CONFETTI;
        // Shot up from both side lines towards the middle.
        const side = i % 2 ? 1 : -1;
        paper.at.set(side * 3.3, 0.6, z + (random() - 0.5) * 3);
        paper.v.set(-side * (1 + random() * 5), 7.5 + random() * (big ? 5 : 3), (random() - 0.5) * 2.4);
        paper.age = 0;
        paper.life = big ? 3 + random() * 1.6 : 1.7 + random() * 0.7;
        paper.size = 0.8 + random() * 0.6;
        paper.spin = (random() - 0.5) * 14;
        paperMesh.setColorAt(index, color.set(i % 5 < 3 ? shirt : PAPER[i % PAPER.length]!));
      }
      paperMesh.instanceColor!.needsUpdate = true;
      paperMesh.visible = true;
    },
    clear() {
      burst.stop();
      ground.stop();
      for (const p of [...sparks, ...papers]) p.age = p.life;
      sparkMesh.visible = paperMesh.visible = false;
    },
    animate(dt, eye) {
      burst.mesh.lookAt(eye);
      burst.animate(dt);
      ground.animate(dt);
      if (sparkMesh.visible) {
        let alive = false;
        sparks.forEach((p, i) => {
          p.age += dt;
          p.v.y -= 7 * dt;
          p.at.addScaledVector(p.v, dt);
          const left = Math.max(0, 1 - p.age / p.life);
          if (left > 0) alive = true;
          const size = p.size * left;
          sparkMesh.setMatrixAt(i, matrix.makeScale(size, size, size).setPosition(p.at));
        });
        sparkMesh.instanceMatrix.needsUpdate = true;
        sparkMesh.visible = alive;
      }
      if (!paperMesh.visible) return;
      let alive = false;
      const drag = Math.exp(-1.9 * dt);
      papers.forEach((p, i) => {
        p.age += dt;
        // Paper soon stops flying and sways down.
        p.v.multiplyScalar(drag);
        p.v.y -= 5.2 * dt;
        if (p.at.y > 0.03 || p.v.y > 0) p.at.addScaledVector(p.v, dt);
        const resting = p.at.y <= 0.03;
        if (resting) p.at.y = 0.03;
        const left = Math.max(0, Math.min(1, (p.life - p.age) * 3));
        if (left > 0) alive = true;
        if (!resting) p.at.x += Math.sin(p.age * 5 + i) * 0.5 * dt;
        turn.setFromEuler(resting ? angles.set(-Math.PI / 2, 0, i) : angles.set(p.age * p.spin, i, p.age * p.spin * 0.6));
        paperMesh.setMatrixAt(i, matrix.compose(p.at, turn, scale.setScalar(p.size * left)));
      });
      paperMesh.instanceMatrix.needsUpdate = true;
      paperMesh.visible = alive;
    },
  };
}
