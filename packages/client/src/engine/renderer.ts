import {
  ACESFilmicToneMapping,
  HalfFloatType,
  PCFShadowMap,
  type PerspectiveCamera,
  type Object3D,
  type Scene,
  SRGBColorSpace,
  Vector2,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type { Detail } from './detail.ts';
import type { Quality } from './quality.ts';

/** What is drawn, and seen from where. */
export interface Picture {
  readonly scene: Scene;
  readonly lens: PerspectiveCamera;
}

export interface View {
  readonly canvas: HTMLCanvasElement;
  readonly renderer: WebGLRenderer;
  /** Takes effect with the next frame, so the picture never flashes. */
  resize(width: number, height: number): void;
  render(): void;
  /** From now on this is drawn. */
  show(picture: Picture): void;
  /** Pixels for each point of the screen, and how often the shadows are drawn. */
  setDetail(detail: Pick<Detail, 'pixelRatio' | 'shadowEvery'>): void;
  dispose(): void;
  /** How bright the picture is, and how far bright spots spread. */
  setLight(exposure: number, bloom: number): void;
  /** Prepares shaders, textures and shadows, so nothing stutters later. */
  warmUp(...worlds: (() => void)[]): Promise<void>;
}

/** Patience with shaders that are compiled in the background. */
const COMPILE_MS = 3000;

/** Draws one scene at a time to a canvas. */
export function createView(canvas: HTMLCanvasElement, first: Picture, quality: Quality): View {
  let { scene, lens: camera } = first;
  const renderer = new WebGLRenderer({ canvas, antialias: !quality.bloom, powerPreference: 'high-performance' });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.info.autoReset = false; // one count for the whole frame, all passes included

  let composer: EffectComposer | null = null;
  const drawing = new RenderPass(scene, camera);
  let glow: UnrealBloomPass | null = null;
  if (quality.bloom) {
    composer = new EffectComposer(renderer, new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 }));
    composer.addPass(drawing);
    glow = new UnrealBloomPass(new Vector2(1, 1), 0, 0.5, 1.25); // works at half resolution
    composer.addPass(glow);
    composer.addPass(new OutputPass());
  }

  let size = { width: 1, height: 1 };
  let stale = true;
  let pixelRatio = quality.maxPixelRatio;
  let shadowEvery = 1;
  let frames = 0;
  const fit = () => {
    if (!stale) return;
    stale = false;
    const { width, height } = size;
    const ratio = Math.min(window.devicePixelRatio, pixelRatio);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    composer?.setPixelRatio(ratio);
    composer?.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };

  const render = () => {
    fit();
    renderer.info.reset();
    if (shadowEvery > 1) renderer.shadowMap.needsUpdate = frames++ % shadowEvery === 0;
    if (composer) composer.render();
    else renderer.render(scene, camera);
  };

  return {
    canvas,
    renderer,
    resize(width, height) {
      size = { width, height };
      stale = true;
    },
    setDetail(detail) {
      stale ||= detail.pixelRatio !== pixelRatio;
      pixelRatio = detail.pixelRatio;
      shadowEvery = detail.shadowEvery;
      renderer.shadowMap.autoUpdate = shadowEvery === 1;
    },
    render,
    show(picture) {
      scene = drawing.scene = picture.scene;
      camera = drawing.camera = picture.lens;
      stale = true;
    },
    setLight(exposure, bloom) {
      renderer.toneMappingExposure = exposure;
      if (glow) glow.strength = bloom;
    },
    dispose() {
      composer?.dispose();
      renderer.dispose();
      renderer.forceContextLoss(); // browsers allow only a few contexts at a time
    },
    async warmUp(...worlds) {
      fit();
      // Shaders differ between drawing to the bloom buffer and to the screen.
      renderer.setRenderTarget(composer?.readBuffer ?? null);
      // A busy graphics card may not answer for a long time. Drawing waits for the shaders anyway, and nobody sees it.
      const compiled = Promise.race([renderer.compileAsync(scene, camera), new Promise((resolve) => window.setTimeout(resolve, COMPILE_MS))]);
      renderer.setRenderTarget(null);
      await compiled;
      // Shapes and pictures reach the graphics card when they are first drawn, so draw everything once,
      // also what is hidden or behind the camera now.
      const hidden: Object3D[] = [];
      const culled: Object3D[] = [];
      for (const change of [() => {}, ...worlds]) {
        change();
        scene.traverse((o) => {
          if (o.frustumCulled) culled.push(o);
          if (!o.visible) hidden.push(o);
          o.frustumCulled = false;
          o.visible = true;
        });
        render();
        for (const o of culled.splice(0)) o.frustumCulled = true;
        for (const o of hidden.splice(0)) o.visible = false;
      }
      render();
    },
  };
}
