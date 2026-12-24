import { BACKDROP } from '@racket/shared';
import {
  Box3,
  Color,
  DataTexture,
  Frustum,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  type PerspectiveCamera,
  PlaneGeometry,
  RepeatWrapping,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
  Vector4,
} from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import type { Quality } from '../engine/quality.ts';
import { DRAGON_LIGHT, showTime } from './dragonGlow.ts';
import { fireLevel } from './fire.ts';
import { moodLight } from './mood.ts';
import { PALETTE } from './palette.ts';
import { ambientLight, type Animate, lampLevel, MIRROR_LAYER, scatter } from './stage.ts';

/** Slopes of small waves, repeating without a seam. */
function waveTexture(): DataTexture {
  const size = 256;
  const random = scatter(2024);
  const waves = Array.from({ length: 46 }, (_, i) => {
    const reach = 2 + Math.floor((i / 46) * 22);
    const angle = random() * Math.PI * 2;
    const [u, v] = [Math.round(Math.cos(angle) * reach), Math.round(Math.sin(angle) * reach)];
    return { u, v, phase: random() * Math.PI * 2, height: 1 / (1 + Math.hypot(u, v)) };
  });
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let [dx, dy] = [0, 0];
      for (const w of waves) {
        const slope = Math.cos(((w.u * x + w.v * y) / size) * Math.PI * 2 + w.phase) * w.height;
        dx += slope * w.u;
        dy += slope * w.v;
      }
      data.set([128 + dx * 14, 128 + dy * 14, 0, 255].map((v) => Math.max(0, Math.min(255, Math.round(v)))), (y * size + x) * 4);
    }
  }
  const texture = new DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

const towers = BACKDROP.towers.filter((t) => t.z < BACKDROP.river.z);

const vertexShader = /* glsl */ `
  #include <fog_pars_vertex>
  varying vec3 vWorld;
  #ifdef MIRROR
    uniform mat4 textureMatrix;
    varying vec4 vMirror;
  #endif
  void main() {
    #ifdef MIRROR
      vMirror = textureMatrix * vec4(position, 1.0);
    #endif
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vec4 mvPosition = viewMatrix * world;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;

const fragmentShader = /* glsl */ `
  #include <fog_pars_fragment>
  uniform sampler2D waves, tDiffuse;
  uniform float time, showTime, fire, level, stars, mirrorShare;
  uniform vec3 deep, shallow, ambient, haze, middle, top, sunColor, sunDirection;
  uniform vec4 towers[TOWERS]; // x, half the width, height, z
  varying vec3 vWorld;
  #ifdef MIRROR
    varying vec4 vMirror;
  #endif

  ${DRAGON_LIGHT}

  vec2 slope(vec2 at) { return texture2D(waves, at).rg * 2.0 - 1.004; }

  vec3 skyAt(vec3 d) {
    float up = max(d.y, 0.0);
    return mix(mix(haze, middle, smoothstep(0.0, 0.16, up)), top, smoothstep(0.12, 0.7, up));
  }

  /** What the water shows without a second drawing of the scene. */
  vec3 seenAlong(vec3 ray) {
    // No second drawing of the scene: meet the towers with a ray instead.
    vec3 seen = skyAt(ray);
    for (int i = 0; i < TOWERS; i++) {
      vec4 tower = towers[i];
      vec3 hit = vWorld + ray * ((tower.w - vWorld.z) / min(ray.z, -0.01));
      float inside = smoothstep(1.2, -0.6, abs(hit.x - tower.x) - tower.y) * smoothstep(1.5, -1.5, hit.y - tower.z);
      float rows = 0.55 + 0.45 * sin(hit.y * 2.1);
      vec3 wall = mix(vec3(0.62, 0.72, 0.8) * ambient, haze, 0.35) + vec3(1.0, 0.56, 0.2) * level * rows * 0.75;
      seen = mix(seen, wall, inside * 0.85);
    }
    // Lamps along the far bank draw long lines.
    vec3 bank = vWorld + ray * ((-118.0 - vWorld.z) / min(ray.z, -0.01));
    float lamp = smoothstep(0.86, 1.0, cos((bank.x + 1.0) * 0.5236)) * smoothstep(9.0, 3.0, bank.y);
    seen += vec3(1.0, 0.6, 0.25) * lamp * level * 0.9;
    // The Sun Wheel, then the dragon and its deck in front of everything.
    vec3 wheel = vWorld + ray * ((WHEEL.z - vWorld.z) / min(ray.z, -0.01));
    float rim = abs(distance(wheel.xy, WHEEL.xy) - WHEEL_RADIUS);
    seen = mix(seen, mix(ambient, vec3(1.6, 0.5, 0.5), level), smoothstep(1.6, 0.4, rim) * 0.8);
    if (vWorld.z > BRIDGE_Z) {
      vec3 hit = vWorld + ray * ((BRIDGE_Z - vWorld.z) / min(ray.z, -0.01));
      float along = clamp((hit.x + 66.0) / 116.16, 0.0, 1.0);
      float body = 4.8 + (5.6 + 2.6 * sin(along * 3.1416)) * (0.5 - 0.5 * cos(along * 31.416));
      float inside = smoothstep(2.2, 1.0, abs(hit.y - body)) * smoothstep(74.0, 70.0, abs(hit.x));
      vec3 gold = vec3(1.0, 0.62, 0.16) * ambient + dragonLight(hit.x, showTime) * level * 1.1;
      seen = mix(seen, gold, inside * 0.9);
      float deck = smoothstep(1.0, 0.5, abs(hit.y - 6.2)) * smoothstep(100.0, 85.0, abs(hit.x));
      seen = mix(seen, vec3(0.8, 0.74, 0.66) * ambient + vec3(1.0, 0.56, 0.2) * level, deck * 0.9);
    }
    return seen;
  }

  void main() {
    vec2 p = vWorld.xz;
    vec3 toEye = cameraPosition - vWorld;
    float far = length(toEye);
    float near = 1.0 / (1.0 + far * far * 0.0009); // small waves only close by
    vec2 n = slope(p * 0.021 + vec2(time * 0.011, time * 0.006)) * 0.9
           + slope(p.yx * 0.055 + vec2(-time * 0.017, time * 0.012)) * 0.45
           + slope(p * 0.19 + vec2(time * 0.05, -time * 0.035)) * 0.3 * near;
    toEye /= far;
    n *= 0.085 / (1.0 + far * 0.016); // far waves blur into each other
    vec3 normal = normalize(vec3(-n.x, 1.0, -n.y));
    float facing = max(dot(toEye, normal), 0.0);
    float shine = 0.06 + 0.86 * pow(1.0 - facing, 3.2);

    vec3 ray = reflect(-toEye, normal);
    ray.y = abs(ray.y);
    #ifdef MIRROR
      vec2 uv = vMirror.xy / vMirror.w + vec2(n.x * 0.3, n.y * 0.7);
      vec3 seen = mirrorShare > 0.0 ? texture2D(tDiffuse, clamp(uv, 0.002, 0.998)).rgb : vec3(0.0);
      if (mirrorShare < 1.0) seen = mix(seenAlong(ray), seen, mirrorShare);
    #else
      vec3 seen = seenAlong(ray);
    #endif

    vec3 water = mix(deep, shallow, 0.35 + n.x * 1.6 + n.y * 1.6) * ambient;
    vec3 color = mix(water, seen, shine);

    float sun = max(dot(ray, sunDirection), 0.0);
    color += sunColor * (pow(sun, 420.0) * 5.0 + pow(sun, 40.0) * 0.16) * mix(1.0, 0.45, stars);

    // Fire lights the water below the mouth.
    float blaze = length((p - FIRE) * vec2(0.8, 1.0)) / 15.0;
    color += vec3(1.5, 0.5, 0.09) * fire * mix(0.3, 1.0, level) * exp(-blaze * blaze * 2.5) * (0.35 + 0.5 * shine + n.x * 6.0);

    // Soft foam where the water touches the walls.
    float wall = min(BANK_SOUTH - p.y, p.y - BANK_NORTH);
    float foam = smoothstep(1.5, 0.2, wall + slope(p * 0.12 + time * 0.02).x * 1.4);
    color = mix(color, vec3(0.92, 0.98, 1.0) * ambient, foam * 0.4);

    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

/** Sông Hàn: moving water that shows the sky, the city and its lights. */
export function buildRiver(quality: Quality): { mesh: Mesh; animate: Animate; setMirror(width: number): void; watch(camera: PerspectiveCamera): void } {
  const { river, bridge, wheel } = BACKDROP;
  const time = { value: 0 };
  /** 1: the drawn picture, 0: the simple one. Fades, so that nobody sees the change. */
  const mirrorShare = { value: 1 };
  let mirrorWidth = quality.mirror;
  const geometry = new PlaneGeometry(river.width, river.depth);
  const mirror = quality.mirror > 0 ? new Reflector(geometry, { textureWidth: quality.mirror, textureHeight: quality.mirror / 2, multisample: 4 }) : null;
  const own = mirror ? (mirror.material as ShaderMaterial).uniforms : null;
  const material = new ShaderMaterial({
    fog: true,
    defines: {
      ...(mirror ? { MIRROR: '' } : {}),
      TOWERS: towers.length,
      WHEEL: `vec3(${wheel.x.toFixed(1)}, ${wheel.y.toFixed(1)}, ${wheel.z.toFixed(1)})`,
      WHEEL_RADIUS: wheel.radius.toFixed(1),
      BRIDGE_Z: bridge.z.toFixed(1),
      FIRE: `vec2(80.0, ${(bridge.z + 5).toFixed(1)})`,
      BANK_SOUTH: (river.z + river.depth / 2).toFixed(3),
      BANK_NORTH: (river.z - river.depth / 2).toFixed(3),
    },
    uniforms: {
      ...UniformsUtils.clone(UniformsLib.fog),
      ...(mirror && own ? { textureMatrix: own.textureMatrix!, tDiffuse: { value: mirror.getRenderTarget().texture } } : {}),
      waves: { value: waveTexture() },
      time,
      mirrorShare,
      level: lampLevel,
      showTime,
      fire: fireLevel,
      ambient: ambientLight,
      ...moodLight,
      deep: { value: new Color(0x0b5f86) },
      shallow: { value: new Color(PALETTE.water).lerp(new Color(0x1c8aa0), 0.6) },
      towers: { value: towers.map((t) => new Vector4(t.x, t.width / 2, t.height, t.z + t.depth / 2)) },
    },
    vertexShader,
    fragmentShader,
  });
  const mesh = mirror ?? new Mesh(geometry, material);
  mesh.material = material;
  mesh.name = 'river';
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(river.x, river.y, river.z);
  if (mirror) {
    // The usual check uses a ball around the whole river, which always holds the campus as well.
    const surface = new Box3().setFromObject(mesh);
    const [view, seen] = [new Frustum(), new Matrix4()];
    const draw = mirror.onBeforeRender;
    mirror.onBeforeRender = (...args) => {
      if (mirrorShare.value === 0) return;
      const camera = args[2];
      view.setFromProjectionMatrix(seen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      if (view.intersectsBox(surface)) draw.apply(mirror, args);
    };
  }
  return {
    mesh,
    animate(now, dt) {
      time.value = now;
      const wanted = mirrorWidth > 0 ? 1 : 0;
      mirrorShare.value = wanted > mirrorShare.value ? Math.min(1, mirrorShare.value + dt) : Math.max(wanted, mirrorShare.value - dt);
    },
    setMirror(width) {
      mirrorWidth = width;
      if (width > 0) mirror?.getRenderTarget().setSize(width, width / 2);
    },
    watch(camera) {
      mirror?.getReflectionCamera(camera).layers.set(MIRROR_LAYER);
    },
  };
}
