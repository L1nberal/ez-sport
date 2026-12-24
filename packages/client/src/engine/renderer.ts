import {
  ACESFilmicToneMapping,
  HalfFloatType,
  PCFShadowMap,
  type PerspectiveCamera,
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
import type { Quality } from './quality.ts';

export interface View {
  readonly canvas: HTMLCanvasElement;
  readonly renderer: WebGLRenderer;
  /** Takes effect with the next frame, so the picture never flashes. */
  resize(width: number, height: number): void;
  render(): void;
  dispose(): void;
  /** How bright the picture is, and how far bright spots spread. */
  setLight(exposure: number, bloom: number): void;
  /** Prepares shaders, textures and shadows, so nothing stutters later. */
  warmUp(): Promise<void>;
}

/** Draws one scene to a canvas. */
export function createView(canvas: HTMLCanvasElement, scene: Scene, camera: PerspectiveCamera, quality: Quality): View {
  const renderer = new WebGLRenderer({ canvas, antialias: !quality.bloom, powerPreference: 'high-performance' });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.info.autoReset = false; // one count for the whole frame, all passes included

  let composer: EffectComposer | null = null;
  let glow: UnrealBloomPass | null = null;
  if (quality.bloom) {
    composer = new EffectComposer(renderer, new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 }));
    composer.addPass(new RenderPass(scene, camera));
    glow = new UnrealBloomPass(new Vector2(1, 1), 0, 0.5, 1.25); // works at half resolution
    composer.addPass(glow);
    composer.addPass(new OutputPass());
  }

  let wanted: { width: number; height: number } | null = null;
  const fit = () => {
    if (!wanted) return;
    const { width, height } = wanted;
    wanted = null;
    const ratio = Math.min(window.devicePixelRatio, quality.maxPixelRatio);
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
    if (composer) composer.render();
    else renderer.render(scene, camera);
  };

  return {
    canvas,
    renderer,
    resize(width, height) {
      wanted = { width, height };
    },
    render,
    setLight(exposure, bloom) {
      renderer.toneMappingExposure = exposure;
      if (glow) glow.strength = bloom;
    },
    dispose() {
      composer?.dispose();
      renderer.dispose();
      renderer.forceContextLoss(); // browsers allow only a few contexts at a time
    },
    async warmUp() {
      fit();
      // Shaders differ between drawing to the bloom buffer and to the screen.
      renderer.setRenderTarget(composer?.readBuffer ?? null);
      const compiled = renderer.compileAsync(scene, camera);
      renderer.setRenderTarget(null);
      await compiled;
      render();
    },
  };
}
