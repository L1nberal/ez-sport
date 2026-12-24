import { type Look, FixedLoop, type MoodId, parseLook, type Save, type PlayerState } from '@racket/shared';
import { DebugOverlay, type FrameStats } from './engine/debugOverlay.ts';
import { DetailControl, detailLevels } from './engine/detail.ts';
import { chooseQuality } from './engine/quality.ts';
import { createLifecycle } from './engine/lifecycle.ts';
import { createView, type View } from './engine/renderer.ts';
import { createViewport } from './engine/viewport.ts';
import { KeyboardMouse } from './input/keyboardMouse.ts';
import { createTouchControls } from './input/touchControls.ts';
import { vi } from './i18n/vi.ts';
import { openStore } from './profile/store.ts';
import { createCampusPlace } from './scenes/campus.ts';
import type { Place, Reason, Shell } from './scenes/place.ts';
import { createLoadingScreen } from './ui/loadingScreen.ts';
import { createRecoveryNotice } from './ui/recoveryNotice.ts';
import { createRotatePrompt } from './ui/rotatePrompt.ts';
import { createToast } from './ui/toast.ts';
import { loadFonts } from './world/signs.ts';

/** Animation never jumps further than this, even after a long pause. */
const MAX_FRAME = 0.1;
const ADVICE_MS = 6000;

/** For development and browser tests. Present only with `?debug=1`. */
export interface GameDebug {
  readonly player: PlayerState;
  readonly yaw: number;
  readonly running: boolean;
  readonly stats: FrameStats;
  /** Durations in milliseconds of every frame since the last `clearFrames`. */
  readonly frames: readonly number[];
  clearFrames(): void;
  /** The player looks away from the camera, or towards it. */
  place(x: number, z: number, yaw: number, towards?: boolean): void;
  readonly look: Look;
  setLook(look: Look): void;
  readonly nickname: string;
  setNickname(name: string): void;
  readonly save: Save;
  setCoins(coins: number): void;
  /** Level of detail: 0 is everything. */
  readonly detail: number;
  /** Keeps a level, or with null leaves the choice to the game again. */
  setDetail(level: number | null): void;
  readonly blinking: boolean;
  /** Name tags that are close enough to be drawn. */
  readonly tags: number;
  /** Geometries and textures on the graphics card. */
  readonly memory: { readonly geometries: number; readonly textures: number };
  readonly mood: MoodId;
  setMood(id: MoodId): void;
  /** Seconds since the start, for the fire and the light shows. */
  setTime(seconds: number): void;
}
declare global {
  interface Window {
    __game?: GameDebug;
  }
}

/** Waits until the browser has drawn, but not forever: a hidden page does not draw. */
const nextPaint = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => window.setTimeout(resolve));
    window.setTimeout(resolve, 200);
  });

export async function startGame(stage: HTMLElement, ui: HTMLElement): Promise<void> {
  const params = new URLSearchParams(window.location.search);
  const debugging = params.get('debug') === '1';
  const quality = chooseQuality(params);
  document.documentElement.dataset.quality = quality.name;
  const loading = createLoadingScreen(ui);
  const [store] = await Promise.all([openStore(), loadFonts()]);
  await nextPaint(); // building the world keeps the page busy, so show the loading screen first

  let view: View;
  const viewport = createViewport(() => view?.resize(viewport.width, viewport.height));
  const levels = detailLevels(quality.name, window.devicePixelRatio);
  const detail = new DetailControl(levels.length);
  /** `?detail=2` keeps that level, for tests and for comparing. */
  let pinned = params.has('detail') ? Math.min(Math.max(0, Math.trunc(Number(params.get('detail'))) || 0), levels.length - 1) : null;
  const detailLevel = () => pinned ?? detail.level;
  const applyDetail = (now = false) => {
    view.setDetail(levels[detailLevel()]!);
    active.setDetail(levels[detailLevel()]!, now);
  };

  let active: Place;
  const look = {
    drag: (dx: number, dy: number) => active.drag?.(dx, dy),
    dragEnd: () => active.dragEnd?.(),
  };
  const touch = createTouchControls(stage, ui, look);
  const keys = new KeyboardMouse(stage, { ...look, keyUsed: () => touch.keyboardUsed() });
  // A letter that is held when a text field takes over would otherwise never be let go.
  window.addEventListener('focusin', (event) => {
    if (!(event.target instanceof Element) || !event.target.matches('input:not([type=radio]), textarea')) return;
    keys.release();
    touch.release();
  });

  const blocks = new Set<Reason>();
  const shell: Shell = {
    stage,
    ui,
    quality,
    store,
    viewport,
    toast: createToast(ui),
    keys,
    touch,
    debugging,
    block(reason, on) {
      if (on) blocks.add(reason);
      else blocks.delete(reason);
      keys.enabled = touch.enabled = blocks.size === 0;
      active?.blocked?.(blocks.size > 0);
    },
    get isBlocked() {
      return blocks.size > 0;
    },
  };
  const campus = createCampusPlace(shell);
  active = campus;
  campus.enter();
  createRotatePrompt(ui, (covering) => {
    if (covering) campus.closePanels();
    shell.block('upright', covering);
  });

  const loop = new FixedLoop();
  const draw = (alpha: number, dt: number) => {
    active.draw(alpha, dt);
    view.setLight(active.light.exposure, active.light.bloom);
    view.render();
  };

  let overlay: DebugOverlay | null = null;
  let frames: number[] = [];
  if (debugging) {
    overlay = new DebugOverlay(() => view.renderer, () => `${detailLevel()} of ${levels.length - 1}`, ui);
    const shownOverlay = overlay;
    window.__game = {
      get player() {
        return campus.player;
      },
      get yaw() {
        return campus.yaw;
      },
      get running() {
        return campus.running;
      },
      get stats() {
        return shownOverlay.stats;
      },
      get frames() {
        return frames;
      },
      clearFrames() {
        frames = [];
      },
      get mood() {
        return campus.mood;
      },
      setMood: campus.setMood,
      setTime: campus.setTime,
      get look() {
        return store.save.look;
      },
      setLook: (next) => store.update({ look: parseLook(next) }),
      get nickname() {
        return store.save.nickname;
      },
      setNickname: (name) => store.update({ nickname: name }),
      get save() {
        return store.save;
      },
      setCoins: (coins) => store.update({ coins }),
      get detail() {
        return detailLevel();
      },
      setDetail(level) {
        pinned = level === null ? null : Math.min(Math.max(0, level), levels.length - 1);
        applyDetail();
      },
      get blinking() {
        return campus.blinking;
      },
      get tags() {
        return campus.tags;
      },
      get memory() {
        const { geometries, textures } = view.renderer.info.memory;
        return { geometries, textures };
      },
      place: campus.place,
    };
  }

  let request = 0;
  let last = 0;
  const frame = (now: number) => {
    const dt = last === 0 ? 0 : Math.min((now - last) / 1000, MAX_FRAME);
    if (last > 0) {
      if (debugging) frames.push(now - last);
      if (pinned === null && detail.frame(now - last)) applyDetail();
    }
    last = now;
    draw(loop.advance(now, active.step), dt);
    overlay?.frame(now);
    request = requestAnimationFrame(frame);
  };
  const lifecycle = createLifecycle({
    notice: createRecoveryNotice(ui),
    async build(onLost) {
      const canvas = document.createElement('canvas');
      canvas.id = 'game';
      canvas.addEventListener('webglcontextlost', (event) => {
        event.preventDefault(); // allows the browser to bring it back
        onLost();
      });
      stage.replaceChildren(canvas);
      const next = createView(canvas, active, quality);
      next.resize(viewport.width, viewport.height);
      active.renew(next.renderer);
      next.setLight(active.light.exposure, active.light.bloom);
      const now = levels[detailLevel()]!;
      next.setDetail(now);
      active.setDetail(now, true);
      // Everything of the plain world as well, so that no change of detail has to wait for it.
      await next.warmUp(...active.variants, () => active.setDetail(now, true));
      if (next.renderer.getContext().isContextLost()) throw new Error('Lost while preparing');
      view = next;
      return next;
    },
    start() {
      loop.reset();
      detail.reset();
      last = 0;
      overlay?.resume();
      shell.block('paused', false);
      request = requestAnimationFrame(frame);
    },
    stop() {
      cancelAnimationFrame(request);
      shell.block('paused', true);
    },
  });
  await lifecycle.begin();
  loading.hide();
  if (!store.kept) shell.toast.show(vi.code.unkept, ADVICE_MS);
  if (!store.save.welcomed) campus.welcome();
  else if (store.kept && !store.save.reminded) {
    shell.toast.show(vi.code.remind, ADVICE_MS);
    store.update({ reminded: true });
  }
  document.documentElement.dataset.ready = 'true';
  void campus.loadModels().then(() => (document.documentElement.dataset.models = 'done'));
}
