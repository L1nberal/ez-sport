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
  Vector3,
  type WebGLRenderer,
} from 'three';
import type { Quality } from '../engine/quality.ts';
import { PALETTE } from './palette.ts';
import { type Animate, ball, scatter, Shapes } from './stage.ts';

const SUN_DIRECTION = new Vector3(40, 65, 35).normalize();
/** Half the width of the area around the player that gets sun shadows. */
const SHADOW_REACH = 34;

function createDome(): Mesh {
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new Color(PALETTE.skyTop) },
      middle: { value: new Color(PALETTE.skyMiddle) },
      haze: { value: new Color(PALETTE.haze) },
      sunColor: { value: new Color(PALETTE.sun) },
      sunDirection: { value: SUN_DIRECTION },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDirection;
      void main() {
        vDirection = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 top, middle, haze, sunColor, sunDirection;
      varying vec3 vDirection;
      void main() {
        vec3 d = normalize(vDirection);
        float up = max(d.y, 0.0);
        vec3 color = mix(haze, middle, smoothstep(0.0, 0.16, up));
        color = mix(color, top, smoothstep(0.12, 0.7, up));
        float sun = max(dot(d, sunDirection), 0.0);
        color += sunColor * (0.28 * pow(sun, 12.0) + 0.8 * pow(sun, 220.0) + 4.0 * smoothstep(0.9988, 0.9994, sun));
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const dome = new Mesh(new SphereGeometry(320, 32, 20), material);
  dome.name = 'sky';
  dome.renderOrder = -1;
  dome.frustumCulled = false;
  return dome;
}

function createClouds(): { mesh: InstancedMesh; animate: Animate } {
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
    uniforms: { light: { value: new Color(0xffffff) }, shadow: { value: new Color(0xb9d8f5) } },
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
  return { mesh, animate };
}

export interface Daylight {
  readonly animate: Animate;
  /** Keeps the shadowed area around the player. */
  follow(x: number, z: number): void;
  /** Creates what lives only in graphics memory. Needed again for every new renderer. */
  reflect(renderer: WebGLRenderer): void;
}

export function addDaylight(scene: Scene, quality: Quality): Daylight {
  scene.fog = new Fog(PALETTE.haze, 48, 210);
  const dome = createDome();
  const clouds = createClouds();
  scene.add(dome, clouds.mesh);
  scene.add(new HemisphereLight(PALETTE.hemiSky, PALETTE.hemiGround, 1.15));

  const sun = new DirectionalLight(PALETTE.sun, 3.3);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(quality.shadowMapSize);
  sun.shadow.radius = 2;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  sun.shadow.intensity = 0.82;
  Object.assign(sun.shadow.camera, {
    left: -SHADOW_REACH,
    right: SHADOW_REACH,
    top: SHADOW_REACH,
    bottom: -SHADOW_REACH,
    near: 1,
    far: 160,
  });
  scene.add(sun, sun.target);

  // Axes of the shadow map. Moving in whole texels along them keeps shadow edges from shimmering.
  const right = new Vector3().crossVectors(new Vector3(0, 1, 0), SUN_DIRECTION).normalize();
  const up = new Vector3().crossVectors(SUN_DIRECTION, right);
  const texel = (SHADOW_REACH * 2) / quality.shadowMapSize;
  const snap = (value: number) => Math.round(value / texel) * texel;
  const center = new Vector3();

  return {
    animate: clouds.animate,
    follow(x, z) {
      center.set(x, 0, z);
      const along = center.dot(SUN_DIRECTION);
      const r = snap(center.dot(right));
      const u = snap(center.dot(up));
      center.copy(SUN_DIRECTION).multiplyScalar(along).addScaledVector(right, r).addScaledVector(up, u);
      sun.target.position.copy(center);
      sun.position.copy(center).addScaledVector(SUN_DIRECTION, 80);
    },
    reflect(renderer) {
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      scene.environment?.dispose();
      const reflected = new Scene();
      reflected.add(createDome());
      const generator = new PMREMGenerator(renderer);
      scene.environment = generator.fromScene(reflected, 0, 1, 400).texture;
      scene.environmentIntensity = 0.32;
      generator.dispose();
    },
  };
}
