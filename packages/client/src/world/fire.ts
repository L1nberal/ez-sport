import { BufferAttribute, BufferGeometry, type IUniform, Mesh, ShaderMaterial, Sphere, Vector3 } from 'three';
import { scatter } from './stage.ts';

const FIRST = 8;
const EVERY = 40;
const BURST = 2.5;
const PAUSE = 1.5;
const QUADS = 160;

/** Strength of the fire, 0 to 1: three bursts every 40 seconds, the first soon after arriving. */
export function firePhase(time: number): number {
  if (time < FIRST) return 0;
  const cycle = (time - FIRST) % EVERY;
  if (cycle >= 3 * (BURST + PAUSE)) return 0;
  const t = cycle % (BURST + PAUSE);
  if (t >= BURST) return 0;
  return Math.min(1, t / 0.35, (BURST - t) / 0.6);
}

/** Shared with everything the fire lights up: the head, the body and the water. */
export const fireLevel: IUniform<number> = { value: 0 };

/** Flames that start at the origin and shoot along +x, turning to smoke while they rise. One draw call. */
export function createFire(length: number): { mesh: Mesh; update(strength: number, time: number): void } {
  const random = scatter(777);
  const corner = [-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1];
  const position = new Float32Array(QUADS * 18);
  const seed = new Float32Array(QUADS * 24);
  for (let q = 0; q < QUADS; q++) {
    const own = [random(), random(), random(), random()];
    for (let v = 0; v < 6; v++) {
      position.set([corner[v * 2]!, corner[v * 2 + 1]!, 0], (q * 6 + v) * 3);
      seed.set(own, (q * 6 + v) * 4);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('seed', new BufferAttribute(seed, 4));
  geometry.boundingSphere = new Sphere(new Vector3(length / 2, 1, 0), length);
  const time = { value: 0 };
  const material = new ShaderMaterial({
    transparent: true,
    premultipliedAlpha: true, // flames add light, smoke covers
    depthWrite: false,
    uniforms: { time, strength: fireLevel, reach: { value: length } },
    vertexShader: /* glsl */ `
      attribute vec4 seed;
      uniform float time, strength, reach;
      varying vec2 vPlace;
      varying float vAge, vSeed;
      void main() {
        float age = fract(time * (0.75 + seed.x * 0.35) + seed.y);
        vAge = age;
        vSeed = seed.z;
        vPlace = position.xy;
        float along = (1.0 - (1.0 - age) * (1.0 - age)) * reach * (0.6 + 0.4 * strength) * (0.75 + 0.25 * seed.w);
        float angle = seed.z * 6.2832 + age * 2.0;
        float wide = (0.1 + age * 1.35) * sqrt(seed.w);
        vec3 at = vec3(along, cos(angle) * wide + age * age * 2.6, sin(angle) * wide);
        float size = (0.42 + age * 1.75) * smoothstep(0.0, 0.25, strength);
        vec4 view = modelViewMatrix * vec4(at, 1.0);
        float turn = seed.x * 6.2832 + time * (seed.y - 0.5) * 3.0;
        view.xy += mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * position.xy * size;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: /* glsl */ `
      uniform float strength;
      varying vec2 vPlace;
      varying float vAge, vSeed;
      void main() {
        float d = length(vPlace);
        float ragged = 0.12 * sin(atan(vPlace.y, vPlace.x) * 5.0 + vSeed * 40.0 + vAge * 9.0);
        float soft = smoothstep(1.0, 0.15, d + ragged);
        float smoke = smoothstep(0.62, 0.95, vAge);
        vec3 hot = mix(vec3(3.2, 2.3, 0.9), vec3(2.6, 0.85, 0.12), smoothstep(0.05, 0.4, vAge));
        hot = mix(hot, vec3(1.1, 0.16, 0.03), smoothstep(0.4, 0.75, vAge));
        float fade = strength * smoothstep(1.0, 0.8, vAge) * smoothstep(0.0, 0.05, vAge);
        float flame = soft * soft * fade * 0.42 * (1.0 - smoke);
        float dust = soft * fade * smoke * 0.16;
        // Prepare the colour for the eye first, then mix, or overlapping flames burn out to white.
        gl_FragColor = vec4(hot, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float cover = 0.45;
        #ifdef TONE_MAPPING
          cover = 0.95;
        #endif
        gl_FragColor = vec4(gl_FragColor.rgb * flame + vec3(0.3, 0.27, 0.27) * dust, flame * cover + dust);
      }`,
  });
  const mesh = new Mesh(geometry, material);
  mesh.name = 'fire';
  mesh.renderOrder = 5;
  return {
    mesh,
    update(strength, now) {
      fireLevel.value = strength;
      time.value = now;
      mesh.visible = strength > 0;
    },
  };
}
