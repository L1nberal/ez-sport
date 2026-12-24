import { MOOD_IDS, type MoodId } from '@racket/shared';
import {
  BackSide,
  Color,
  DirectionalLight,
  DynamicDrawUsage,
  Fog,
  HemisphereLight,
  InstancedMesh,
  Mesh,
  Object3D,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  type Texture,
  Vector3,
  type WebGLRenderer,
} from 'three';
import type { Quality } from '../engine/quality.ts';
import { blendMood, type Mood, MOODS, setMoodLight } from './mood.ts';
import { PALETTE } from './palette.ts';
import { ambientLight, type Animate, ball, mirrored, scatter, setLampLevel, Shapes } from './stage.ts';

const FADE_SECONDS = 1.5;
/** Half the width of the area around the player that gets sun shadows. */
const SHADOW_REACH = 34;

interface Dome {
  readonly mesh: Mesh;
  readonly time: { value: number };
  show(mood: Mood): void;
}

function createDome(): Dome {
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new Color() },
      middle: { value: new Color() },
      haze: { value: new Color() },
      sunColor: { value: new Color() },
      sunDirection: { value: new Vector3(0, 1, 0) },
      stars: { value: 0 },
      time: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDirection;
      void main() {
        vDirection = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 top, middle, haze, sunColor, sunDirection;
      uniform float stars, time;
      varying vec3 vDirection;

      float random(vec3 p) {
        p = fract(p * vec3(0.1031, 0.1030, 0.0973));
        p += dot(p, p.yxz + 33.33);
        return fract((p.x + p.y) * p.z);
      }
      /** One star in some of the cells of a grid around the viewer. */
      float starlight(vec3 d) {
        vec3 place = d * 70.0;
        vec3 cell = floor(place);
        float pick = random(cell);
        if (pick < 0.93) return 0.0;
        vec3 star = cell + 0.3 + 0.4 * vec3(random(cell + 7.0), random(cell + 13.0), random(cell + 29.0));
        float size = 0.09 + 0.16 * random(cell + 41.0);
        float twinkle = 0.75 + 0.25 * sin(time * (1.0 + pick * 2.0) + pick * 900.0);
        return smoothstep(size, 0.0, length(place - star)) * twinkle;
      }

      void main() {
        vec3 d = normalize(vDirection);
        float up = max(d.y, 0.0);
        vec3 color = mix(haze, middle, smoothstep(0.0, 0.16, up));
        color = mix(color, top, smoothstep(0.12, 0.7, up));
        float sun = max(dot(d, sunDirection), 0.0);
        float disc = smoothstep(0.9988, 0.9994, sun);
        vec3 day = sunColor * (0.28 * pow(sun, 12.0) + 0.8 * pow(sun, 220.0) + 4.0 * disc);
        if (stars > 0.0) {
          // The moon: larger, with a soft halo and darker seas.
          float moon = smoothstep(0.9976, 0.9979, sun);
          vec3 spot = d * 38.0;
          float seas = smoothstep(0.1, 0.8, sin(spot.x * 1.7 + 1.0) * sin(spot.y * 2.1) + 0.4 * sin(spot.z * 4.3));
          vec3 night = sunColor * (0.1 * pow(sun, 10.0) + 0.3 * pow(sun, 160.0)) + vec3(1.0, 0.95, 0.82) * moon * (1.05 - 0.5 * seas);
          night += vec3(0.9, 0.95, 1.0) * starlight(d) * smoothstep(0.02, 0.2, up) * (1.0 - moon) * 2.2;
          color += mix(day, night, smoothstep(0.0, 1.0, stars));
        } else {
          color += day;
        }
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const dome = new Mesh(new SphereGeometry(320, 32, 20), material);
  dome.name = 'sky';
  dome.renderOrder = -1;
  dome.frustumCulled = false;
  const { top, middle, haze, sunColor, sunDirection, stars, time } = material.uniforms;
  return {
    mesh: dome,
    time: time!,
    show(mood) {
      top!.value = mood.skyTop;
      middle!.value = mood.skyMiddle;
      haze!.value = mood.haze;
      sunColor!.value = mood.sunColor;
      sunDirection!.value = mood.sunDirection;
      stars!.value = mood.stars;
    },
  };
}

function createClouds(): { mesh: InstancedMesh; animate: Animate; show(mood: Mood): void } {
  const puff = new Shapes();
  for (const [x, y, z, r] of [
    [0, 0, 0, 5],
    [5.2, -0.6, 0.8, 3.9],
    [-5.4, -0.8, 0.4, 4.1],
    [2.4, 2.2, -0.8, 3.7],
    [-2.6, 1.6, 0.9, 3.4],
    [9, -1.7, 0, 2.5],
    [-9.4, -1.8, 0.3, 2.6],
  ] as const) {
    puff.add(ball(r, 14), PALETTE.cloud, { x, y, z, scale: [1, 0.72, 0.8] }, 'glow', 0.1);
  }
  const random = scatter(77);
  const material = new ShaderMaterial({
    fog: false,
    uniforms: { light: { value: new Color() }, shadow: { value: new Color() } },
    vertexShader: /* glsl */ `
      varying float vUp;
      void main() {
        vUp = normal.y;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 light, shadow;
      varying float vUp;
      void main() {
        gl_FragColor = vec4(mix(shadow, light, smoothstep(-0.7, 0.5, vUp)) * 1.15, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const clouds = Array.from({ length: 15 }, (_, i) => ({
    angle: (i / 15) * Math.PI * 2 + random() * 0.3,
    distance: 175 + random() * 70,
    height: 46 + random() * 52,
    size: 1.1 + random() * 1.5,
    speed: 0.0025 + random() * 0.003,
  }));
  const mesh = new InstancedMesh(puff.geometry('glow'), material, clouds.length);
  mesh.name = 'clouds';
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  const helper = new Object3D();
  const animate: Animate = (time) => {
    clouds.forEach((c, i) => {
      const angle = c.angle + time * c.speed;
      helper.position.set(Math.sin(angle) * c.distance, c.height, Math.cos(angle) * c.distance);
      helper.rotation.y = angle;
      helper.scale.setScalar(c.size);
      helper.updateMatrix();
      mesh.setMatrixAt(i, helper.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  animate(0, 0);
  return {
    mesh,
    animate,
    show(mood) {
      material.uniforms.light!.value = mood.cloudLight;
      material.uniforms.shadow!.value = mood.cloudShadow;
    },
  };
}

export interface Daylight {
  readonly animate: Animate;
  /** What the picture needs besides the lights in the scene. */
  readonly exposure: number;
  readonly bloom: number;
  /** Fades to another time of day. */
  setMood(id: MoodId): void;
  /** The light again as it should be, after another place had its own. */
  refresh(): void;
  /** Keeps the shadowed area around the player. */
  follow(x: number, z: number): void;
  /** Fades the sun shadows out, runs `change`, and fades them in again. */
  swapShadows(change: () => void): void;
  /** Creates what lives only in graphics memory. Needed again for every new renderer. */
  reflect(renderer: WebGLRenderer): void;
}

export function addDaylight(scene: Scene, quality: Quality, first: MoodId): Daylight {
  const fog = new Fog(0xffffff);
  scene.fog = fog;
  const dome = createDome();
  const clouds = createClouds();
  const hemisphere = new HemisphereLight();
  scene.add(dome.mesh, clouds.mesh, hemisphere);

  const sun = new DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(quality.shadowMapSize);
  sun.shadow.radius = 2;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  Object.assign(sun.shadow.camera, {
    left: -SHADOW_REACH,
    right: SHADOW_REACH,
    top: SHADOW_REACH,
    bottom: -SHADOW_REACH,
    near: 1,
    far: 160,
  });
  scene.add(sun, sun.target);
  for (const seen of [dome.mesh, clouds.mesh, hemisphere, sun]) mirrored(seen);

  // Axes of the shadow map. Moving in whole texels along them keeps shadow edges from shimmering.
  const right = new Vector3();
  const up = new Vector3();
  const texel = (SHADOW_REACH * 2) / quality.shadowMapSize;
  const snap = (value: number) => Math.round(value / texel) * texel;
  const center = new Vector3();

  let target = first;
  let from = MOODS[first];
  let mood = from;
  let faded = 1;
  /** How strong the shadows are while other things start or stop casting them. */
  let shade = 1;
  let swap: (() => void) | null = null;
  /** Reflections of the sky, prepared for every mood because making one takes too long to do in play. */
  let reflections: Partial<Record<MoodId, Texture>> = {};

  const show = (next: Mood) => {
    mood = next;
    dome.show(mood);
    clouds.show(mood);
    fog.color.copy(mood.haze);
    fog.near = mood.fogNear;
    fog.far = mood.fogFar;
    hemisphere.color.copy(mood.hemiSky);
    hemisphere.groundColor.copy(mood.hemiGround);
    hemisphere.intensity = mood.hemiIntensity;
    sun.color.copy(mood.sunColor);
    sun.intensity = mood.sunIntensity;
    sun.shadow.intensity = mood.shadow * shade;
    right.set(0, 1, 0).cross(mood.sunDirection).normalize();
    up.crossVectors(mood.sunDirection, right);
    ambientLight.value.copy(mood.ambient);
    setMoodLight(mood);
    setLampLevel(mood.lamps);
    scene.environmentIntensity = mood.environment;
  };
  show(mood);

  return {
    get exposure() {
      return mood.exposure;
    },
    get bloom() {
      return mood.bloom;
    },
    refresh: () => show(mood),
    setMood(id) {
      if (id === target) return;
      target = id;
      from = mood; // may be in the middle of another fade
      faded = 0;
    },
    animate(time, dt) {
      clouds.animate(time, dt);
      dome.time.value = time;
      if (swap || shade < 1) {
        shade = swap ? Math.max(0, shade - dt * 3) : Math.min(1, shade + dt * 3);
        sun.shadow.intensity = mood.shadow * shade;
        if (shade === 0) {
          swap?.();
          swap = null;
        }
      }
      if (faded >= 1) return;
      faded = Math.min(faded + dt / FADE_SECONDS, 1);
      show(blendMood(from, MOODS[target], faded * faded * (3 - 2 * faded)));
      // The reflections change at once, so do it while they are too faint to notice.
      scene.environmentIntensity *= Math.abs(1 - 2 * faded);
      if (faded >= 0.5) scene.environment = reflections[target] ?? null;
    },
    swapShadows(change) {
      swap = change;
    },
    follow(x, z) {
      center.set(x, 0, z);
      const along = center.dot(mood.sunDirection);
      const r = snap(center.dot(right));
      const u = snap(center.dot(up));
      center.copy(mood.sunDirection).multiplyScalar(along).addScaledVector(right, r).addScaledVector(up, u);
      sun.target.position.copy(center);
      sun.position.copy(center).addScaledVector(mood.sunDirection, 80);
    },
    reflect(renderer) {
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      for (const texture of Object.values(reflections)) texture.dispose();
      reflections = {};
      const reflected = new Scene();
      const sky = createDome();
      reflected.add(sky.mesh);
      const generator = new PMREMGenerator(renderer);
      for (const id of MOOD_IDS) {
        sky.show({ ...MOODS[id], stars: 0 });
        reflections[id] = generator.fromScene(reflected, 0, 1, 400).texture;
      }
      generator.dispose();
      scene.environment = reflections[target]!;
    },
  };
}
