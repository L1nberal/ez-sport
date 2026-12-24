import { BACKDROP } from '@racket/shared';
import { BoxGeometry, Color, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, ShaderMaterial, TorusGeometry, UniformsLib, UniformsUtils } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Quality } from '../engine/quality.ts';
import { showTime } from './dragonGlow.ts';
import { PALETTE } from './palette.ts';
import { ambientLight, type Animate, ball, box, finishMaterial, lampLevel, matrixOf, mirrored, rod, Shapes } from './stage.ts';

const { wheel } = BACKDROP;
const CABINS = 32;
/** Seconds for one turn. */
const TURN = 90;
/** Half the distance between the two rims. */
const HALF = 1.15;
const CABIN_COLORS = [0xff6b6b, 0xffb02e, 0x3fc48a, 0x3fa7ff, 0xb48be0, 0xff7aa8, 0xffd84a, 0x35c9d6];

/** Light strips on rims and spokes: white by day, moving patterns after dark. */
function lightMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    fog: true,
    uniforms: { ...UniformsUtils.clone(UniformsLib.fog), time: showTime, level: lampLevel, ambient: ambientLight, radius: { value: wheel.radius } },
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      varying vec2 vWheel;
      void main() {
        vWheel = position.xy;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform float time, level, radius;
      uniform vec3 ambient;
      varying vec2 vWheel;
      vec3 rainbow(float h) { return pow(0.5 + 0.5 * cos(6.2832 * (h + vec3(0.0, 0.67, 0.33))), vec3(1.6)); }
      void main() {
        float r = length(vWheel) / radius;
        float a = atan(vWheel.y, vWheel.x) / 6.2832;
        // A sweeping rainbow, rings that grow from the hub, and a turning flower.
        vec3 sweep = rainbow(a + r * 0.25 - time * 0.12);
        vec3 rings = mix(vec3(1.0, 0.3, 0.05), vec3(1.0, 0.75, 0.2), r) * (0.18 + smoothstep(0.35, 1.0, sin((r * 3.0 - time * 0.45) * 6.2832)));
        float petal = 0.5 + 0.5 * cos(a * 6.2832 * 8.0 + time * 0.9);
        vec3 flower = mix(vec3(0.1, 0.35, 1.0), vec3(1.0, 0.12, 0.6), smoothstep(petal - 0.12, petal + 0.12, r));
        float at = mod(time / 10.0, 3.0);
        vec3 show = mix(sweep, rings, smoothstep(0.88, 1.0, at));
        show = mix(show, flower, smoothstep(1.88, 2.0, at));
        show = mix(show, sweep, smoothstep(2.88, 3.0, at));
        gl_FragColor = vec4(mix(vec3(1.0, 0.94, 0.85) * ambient, show * 2.1, level), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}

/** The Sun Wheel on the far bank: slow, with cabins that stay upright and light patterns at night. */
export function buildSunWheel(quality: Quality): { group: Group; animate: Animate } {
  const fine = quality.bloom;
  const group = new Group();
  group.name = 'sun-wheel';
  const R = wheel.radius;

  // Standing parts: legs, axle and a station with a curved roof.
  const s = new Shapes();
  const place = s.at({ x: wheel.x, z: wheel.z });
  const lean = Math.atan2(11, wheel.y);
  const legs = Math.hypot(11, wheel.y);
  for (const front of [-1, 1]) {
    for (const side of [-1, 1]) {
      place.add(rod(0.42, 0.75, legs, fine ? 14 : 8), PALETTE.white, { x: side * 5.5, y: wheel.y / 2, z: front * 3.1, rz: side * lean });
      place.add(box(3, 1, 2.4, 0.3), PALETTE.stoneDark, { x: side * 11, y: 0.3, z: front * 3.1 });
    }
    place.add(rod(0.24, 0.24, 10.8, 8), PALETTE.white, { y: 14.2, z: front * 3.1, rz: Math.PI / 2 });
    place.add(rod(1.9, 1.9, 0.5, fine ? 28 : 14), PALETTE.gold, { y: wheel.y, z: front * 3.3, rx: Math.PI / 2 }, 'matte', 0);
  }
  place.add(rod(0.7, 0.7, 7.4, 12), PALETTE.white, { y: wheel.y, rx: Math.PI / 2 });
  place.add(box(30, 1, 15, 0.4), PALETTE.cream, { y: 0.5, z: 0 });
  place.add(box(15, 3.6, 7, 0.4), 0xffe9cf, { y: 2.8, z: 0 });
  const arch = (radius: number, depth: number, open: boolean) => new CylinderGeometry(radius, radius, depth, fine ? 24 : 12, 1, open, -0.95, 1.9);
  place.add(arch(9.6, 9.5, true), 0xe8663c, { y: 0.1, rx: -Math.PI / 2, scale: [1, 1, 0.75] }, 'matte', 0);
  place.add(arch(9.3, 6.9, false), 0xfff3df, { y: 0.1, rx: -Math.PI / 2, scale: [1, 1, 0.75] }, 'matte', 0);
  for (let i = -3; i <= 3; i++) place.add(box(1.5, 2.2, 0.2, 0.08), PALETTE.glass, { x: i * 2, y: 2.6, z: 3.5 }, 'lamp');
  group.add(s.build('wheel-stand', false));

  // Turning parts.
  const rotor = new Group();
  rotor.position.set(wheel.x, wheel.y, wheel.z);
  const frame = new Shapes();
  const strips = [];
  for (const side of [-1, 1]) {
    for (const [r, thick] of [[R, 0.3], [R - 1.9, 0.2]] as const) frame.add(new TorusGeometry(r, thick, fine ? 8 : 4, fine ? 96 : 48), 0xf4f7fb, { z: side * HALF }, 'matte', 0);
    strips.push(new TorusGeometry(R, 0.17, 4, fine ? 96 : 48).translate(0, 0, side * (HALF + 0.24)));
    strips.push(new TorusGeometry(R * 0.55, 0.12, 4, fine ? 64 : 32).translate(0, 0, side * (HALF * 0.8 + 0.1)));
    for (let i = 0; i < 32; i++) {
      const angle = (i / 32) * Math.PI * 2;
      const turn = matrixOf({ rz: angle });
      strips.push(new BoxGeometry(R - 1.6, 0.13, 0.13).translate(R / 2 + 0.8, 0, side * HALF).applyMatrix4(turn));
      if (fine) frame.add(new BoxGeometry(2.6, 0.12, 0.12), 0xdfe6ee, { x: Math.cos(angle + 0.05) * (R - 0.95), y: Math.sin(angle + 0.05) * (R - 0.95), z: side * HALF, rz: angle + (i % 2 ? 0.75 : -0.75) }, 'matte', 0);
    }
  }
  frame.add(rod(1.5, 1.5, HALF * 2 + 1, fine ? 24 : 12), PALETTE.gold, { rx: Math.PI / 2 }, 'matte', 0);
  const lights = new Mesh(mergeGeometries(strips.map((g) => g.toNonIndexed())), lightMaterial());
  lights.name = 'wheel-lights';
  rotor.add(frame.build('wheel-frame', false), lights);
  group.add(rotor);

  // Cabins hang from the rim.
  const shell = new Shapes()
    .add(fine ? box(2.1, 0.9, 2.0, 0.35) : new BoxGeometry(2.1, 0.9, 2.0), PALETTE.white, { y: -1.75 })
    .add(ball(1, fine ? 12 : 7), PALETTE.white, { y: -0.35, scale: [1.12, 0.42, 1.08] })
    .add(rod(0.09, 0.09, HALF * 2, 6), PALETTE.white, { rx: Math.PI / 2 }, 'matte', 0);
  const pane = new Shapes().add(new BoxGeometry(1.85, 1.1, 1.8), PALETTE.glass, { y: -0.85 }, 'lamp', 0);
  const cabins = [
    new InstancedMesh(shell.geometry(), finishMaterial('matte'), CABINS),
    new InstancedMesh(pane.geometry('lamp'), finishMaterial('lamp'), CABINS),
  ];
  const color = new Color();
  for (let i = 0; i < CABINS; i++) cabins[0]!.setColorAt(i, color.set(CABIN_COLORS[i % CABIN_COLORS.length]!));
  for (const mesh of cabins) {
    mesh.name = 'wheel-cabins';
    mesh.frustumCulled = false; // they move, and their bounds would have to follow
    group.add(mesh);
  }

  const at = new Matrix4();
  const animate: Animate = (time) => {
    const turn = (time / TURN) * Math.PI * 2;
    rotor.rotation.z = turn;
    for (let i = 0; i < CABINS; i++) {
      const angle = turn + (i / CABINS) * Math.PI * 2;
      at.makeRotationZ(Math.sin(time * 0.9 + i * 1.7) * 0.03).setPosition(wheel.x + Math.cos(angle) * R, wheel.y + Math.sin(angle) * R, wheel.z);
      for (const mesh of cabins) mesh.setMatrixAt(i, at);
    }
    for (const mesh of cabins) mesh.instanceMatrix.needsUpdate = true;
  };
  animate(0, 0);
  return { group: mirrored(group), animate };
}
