import { CAMPUS } from '@racket/shared';
import {
  CircleGeometry,
  Color,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  ShaderMaterial,
  TorusGeometry,
  Vector2,
} from 'three';
import { moodLight } from './mood.ts';
import { PALETTE } from './palette.ts';
import { ambientLight, type Animate, ball, onDetail, scatter, Shapes, simpler, standIn } from './stage.ts';

const lathe = (points: readonly (readonly [number, number])[], sides = 48) =>
  new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), sides);

function waterMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      shallow: { value: new Color(PALETTE.water) },
      deep: { value: new Color(PALETTE.waterDeep) },
      sky: moodLight.haze,
      ambient: ambientLight,
    },
    vertexShader: /* glsl */ `
      varying vec2 vPlace;
      varying vec3 vView;
      void main() {
        vPlace = position.xz;
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        vView = -view.xyz;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: /* glsl */ `
      uniform float time;
      uniform vec3 shallow, deep, sky, ambient;
      varying vec2 vPlace;
      varying vec3 vView;
      void main() {
        float d = length(vPlace);
        float a = atan(vPlace.y, vPlace.x);
        float rings = sin(d * 7.0 - time * 3.4 + sin(a * 5.0 + time) * 0.5);
        float cross = sin(vPlace.x * 5.1 + time * 1.3) * sin(vPlace.y * 4.7 - time * 1.1);
        float wave = rings * 0.6 + cross * 0.5;
        vec3 color = mix(shallow, deep, smoothstep(4.3, 1.2, d) * 0.55) * ambient;
        color = mix(color, sky, smoothstep(0.35, 1.0, wave) * 0.45);
        color += smoothstep(0.86, 1.0, wave) * 0.5 * ambient;
        color = mix(color, sky, smoothstep(3.75, 4.02, d + wave * 0.04) * 0.6);
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

export function buildFountain(): { group: Group; animate: Animate } {
  const { x, z, radius } = CAMPUS.fountain;
  const group = new Group();
  group.name = 'fountain';
  group.position.set(x, 0, z);

  const shapes = new Shapes();
  shapes.add(
    lathe([
      [radius, 0], [radius, 0.18], [radius - 0.16, 0.24], [radius - 0.3, 0.6], [radius - 0.1, 0.74],
      [radius - 0.1, 0.88], [radius - 0.2, 0.95], [radius - 0.52, 0.95], [radius - 0.6, 0.86], [radius - 0.62, 0.3],
    ], 64),
    PALETTE.cream,
  );
  shapes.add(lathe([[radius - 0.24, 0.4], [radius - 0.17, 0.43], [radius - 0.17, 0.53], [radius - 0.24, 0.56]], 64), PALETTE.terracotta);
  shapes.add(lathe([[1.5, 0.3], [1.15, 0.7], [0.62, 1.0], [0.5, 1.6], [0.72, 1.85], [2.0, 2.15], [2.12, 2.32], [1.95, 2.36], [0.4, 2.2]]), PALETTE.cream);
  shapes.add(lathe([[0.55, 2.2], [0.4, 2.55], [0.42, 2.9], [0.7, 3.02], [0.7, 3.16], [0, 3.16]]), PALETTE.stone);
  shapes.add(new TorusGeometry(2.05, 0.07, 8, 48), PALETTE.gold, { y: 2.33, rx: Math.PI / 2 }, 'metal');
  group.add(shapes.build('fountain-stone'));

  const material = waterMaterial();
  const pool = new CircleGeometry(radius - 0.55, 64);
  pool.rotateX(-Math.PI / 2);
  const poolMesh = new Mesh(pool, material);
  poolMesh.position.y = 0.72;
  const bowl = new CircleGeometry(1.94, 40);
  bowl.rotateX(-Math.PI / 2);
  const bowlMesh = new Mesh(bowl, material);
  bowlMesh.position.y = 2.31;
  group.add(poolMesh, bowlMesh);

  // The trophy: a cup with two handles and a star on top.
  const cup = new Shapes();
  cup.add(lathe([[0, 0], [0.42, 0], [0.42, 0.12], [0.16, 0.24], [0.13, 0.5], [0.3, 0.62], [0.58, 0.95], [0.66, 1.5], [0.6, 1.52], [0.5, 1.0], [0, 0.72]], 32), PALETTE.gold, {}, 'metal');
  for (const side of [-1, 1]) {
    cup.add(new TorusGeometry(0.27, 0.06, 10, 20, Math.PI * 1.25), PALETTE.gold, { x: side * 0.63, y: 1.13, rz: side > 0 ? -Math.PI * 0.62 : Math.PI * 0.37 }, 'metal');
  }
  cup.add(ball(0.33, 18), PALETTE.white, { y: 1.62 });
  cup.add(new TorusGeometry(0.335, 0.03, 8, 28), PALETTE.badminton, { y: 1.62, rx: 0.5 });
  const trophy = cup.build('trophy');
  trophy.position.y = 3.16;
  group.add(trophy);

  // Water falling in arcs from the bowl and from jets around the rim.
  const random = scatter(12);
  const drops = Array.from({ length: 190 }, (_, i) => {
    const jet = i % 3 !== 0;
    const slot = jet ? Math.floor(random() * 10) / 10 : random();
    return { jet, angle: slot * Math.PI * 2 + (random() - 0.5) * 0.05, start: random(), size: 0.045 + random() * 0.05 };
  });
  const dropMesh = new InstancedMesh(
    ball(1, 7),
    new MeshStandardMaterial({ color: 0xe9f8ff, roughness: 0.1, emissive: 0x9fdcff, emissiveIntensity: 0.45 }),
    drops.length,
  );
  dropMesh.instanceMatrix.setUsage(DynamicDrawUsage);
  dropMesh.frustumCulled = false;
  standIn(dropMesh, 'plain', simpler(() => ball(1, 7)));
  onDetail('plain', (on) => (dropMesh.count = on ? drops.length / 2 : drops.length));
  group.add(dropMesh);

  const helper = new Object3D();
  const animate: Animate = (time) => {
    material.uniforms.time!.value = time;
    trophy.rotation.y = time * 0.7;
    drops.forEach((drop, i) => {
      const t = (time * (drop.jet ? 0.85 : 1.25) + drop.start) % 1;
      // Jets fly inwards from the rim; the bowl spills outwards.
      const r = drop.jet ? 3.7 - t * 2.4 : 2.05 + t * 0.55;
      const y = drop.jet ? 0.75 + 7.2 * t * (1 - t) : 2.3 - 1.55 * t * t;
      helper.position.set(Math.sin(drop.angle) * r, y, Math.cos(drop.angle) * r);
      const size = drop.size * Math.min(1, t * 8, (1 - t) * 10);
      helper.scale.set(size, size * 1.5, size);
      helper.updateMatrix();
      dropMesh.setMatrixAt(i, helper.matrix);
    });
    dropMesh.instanceMatrix.needsUpdate = true;
  };
  animate(0, 0);
  return { group, animate };
}
