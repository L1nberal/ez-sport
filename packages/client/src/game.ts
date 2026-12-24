import {
  AutoRun,
  CAMPUS,
  createPlayer,
  type Look,
  FixedLoop,
  type MoodId,
  type MoveInput,
  NavGrid,
  parseLook,
  type Save,
  type PlayerState,
  stepPlayer,
  TICK,
  type Zone,
} from '@racket/shared';
import { PerspectiveCamera, Scene } from 'three';
import { createColliderOutlines } from './engine/colliderOutlines.ts';
import { DebugOverlay, type FrameStats } from './engine/debugOverlay.ts';
import { type Blocker, FollowCamera } from './engine/followCamera.ts';
import { STUDIO_ROOM, StudioView } from './engine/studioView.ts';
import { DetailControl, detailLevels } from './engine/detail.ts';
import { chooseQuality } from './engine/quality.ts';
import { createLifecycle } from './engine/lifecycle.ts';
import { createView, type View } from './engine/renderer.ts';
import { createViewport } from './engine/viewport.ts';
import { cameraRelative } from './input/cameraRelative.ts';
import { isTyping, KeyboardMouse } from './input/keyboardMouse.ts';
import { createTouchControls } from './input/touchControls.ts';
import { vi } from './i18n/vi.ts';
import { openStore } from './profile/store.ts';
import { createHud } from './ui/hud.ts';
import { createCreditsPanel } from './ui/creditsPanel.ts';
import { createInfoPanel } from './ui/infoPanel.ts';
import { createLoadingScreen } from './ui/loadingScreen.ts';
import { createMinimap } from './ui/minimap.ts';
import { createMenuButton } from './ui/menuButton.ts';
import { createMoodButton } from './ui/moodButton.ts';
import { createRecoveryNotice } from './ui/recoveryNotice.ts';
import { createRotatePrompt } from './ui/rotatePrompt.ts';
import { createSaveCode } from './ui/saveCode.ts';
import { createStudio } from './ui/studio.ts';
import { createToast } from './ui/toast.ts';
import { createWelcomeCard } from './ui/welcomeCard.ts';
import { createWorldLabels } from './ui/worldLabels.ts';
import { zoneAt } from './ui/zoneAt.ts';
import { createZonePrompt } from './ui/zonePrompt.ts';
import { buildCampus } from './world/buildCampus.ts';
import { createChibi } from './world/chibi/index.ts';
import { createNameTag } from './world/nameTag.ts';
import { createRunMarker } from './world/runMarker.ts';
import { loadFonts } from './world/signs.ts';
import { playerAt, setWorldDetail, wallsOpen } from './world/stage.ts';
import { addDaylight } from './world/sky.ts';

/** Animation never jumps further than this, even after a long pause. */
const MAX_FRAME = 0.1;

/** The key hints go away after this much running. */
const HINT_SECONDS = 4;
/** The welcome card goes away after this much walking. */
const WELCOME_SECONDS = 6;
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

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
function mixAngle(a: number, b: number, t: number): number {
  let difference = b - a;
  if (difference > Math.PI) difference -= Math.PI * 2;
  if (difference < -Math.PI) difference += Math.PI * 2;
  return a + difference * t;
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

  const scene = new Scene();
  const lens = new PerspectiveCamera(46, 1, 0.3, 700);
  let view: View;
  const viewport = createViewport(() => view?.resize(viewport.width, viewport.height));
  const daylight = addDaylight(scene, quality, store.save.mood);
  const campus = buildCampus(quality);
  const avatar = createChibi(store.save.look);
  const tag = createNameTag(store.save.nickname, 'player');
  avatar.group.add(tag.sprite);
  const levels = detailLevels(quality.name, window.devicePixelRatio);
  const detail = new DetailControl(levels.length);
  /** `?detail=2` keeps that level, for tests and for comparing. */
  let pinned = params.has('detail') ? Math.min(Math.max(0, Math.trunc(Number(params.get('detail'))) || 0), levels.length - 1) : null;
  const detailLevel = () => pinned ?? detail.level;
  let shownPlain = false;
  const applyDetail = () => {
    const now = levels[detailLevel()]!;
    view.setDetail(now);
    campus.setMirror(now.mirror);
    if (now.plain === shownPlain) return setWorldDetail(now);
    shownPlain = now.plain;
    daylight.swapShadows(() => setWorldDetail(levels[detailLevel()]!));
  };
  const marker = createRunMarker();
  campus.watch(lens);
  scene.add(campus.group, avatar.group, marker.group);

  const blockers: Blocker[] = CAMPUS.arenas.map((arena) => ({
    solid: CAMPUS.colliders.find((c) => c.id === arena.id)!,
    height: arena.height + 3,
  }));
  // Only the bowl and trophy in the middle of the fountain are tall enough to hide the player.
  blockers.push({ solid: { id: 'trophy', kind: 'circle', x: CAMPUS.fountain.x, z: CAMPUS.fountain.z, r: 2.2 }, height: 5.3 });
  const camera = new FollowCamera(blockers);
  const studioView = new StudioView(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const look = {
    drag: (dx: number, dy: number) => camera.drag(dx, dy),
    dragEnd: () => camera.dragEnd(),
  };
  const touch = createTouchControls(stage, ui, { ...look, interact: () => openPanel() });
  const keys = new KeyboardMouse(stage, { ...look, keyUsed: () => touch.keyboardUsed() });

  const loop = new FixedLoop();
  let current = createPlayer(CAMPUS.spawn.x, CAMPUS.spawn.z);
  let previous = current;
  const autoRun = new AutoRun(new NavGrid(CAMPUS, CAMPUS.player.radius));
  let zone: Zone | null = null;

  /** Why the player cannot be controlled right now. */
  type Reason = 'panel' | 'studio' | 'upright' | 'paused';
  const blocks = new Set<Reason>();
  const block = (reason: Reason, on: boolean) => {
    if (on) {
      blocks.add(reason);
      autoRun.cancel();
    } else {
      blocks.delete(reason);
    }
    keys.enabled = touch.enabled = blocks.size === 0;
  };

  const onRunTo = (x: number, z: number) => {
    if (blocks.size > 0) return;
    autoRun.start({ x, z }, current);
    welcome.close();
  };
  // A letter that is held when a text field takes over would otherwise never be let go.
  window.addEventListener('focusin', (event) => {
    if (!(event.target instanceof Element) || !event.target.matches('input:not([type=radio]), textarea')) return;
    keys.release();
    touch.release();
  });

  /** The way the character looks in the studio, and whether it hops on the next step. */
  let pose = 0;
  let hop = false;
  const openStudio = () => {
    if (blocks.size === 0) studio.open();
  };
  const hud = createHud(ui, openStudio);
  hud.show(store.save.nickname, store.save.look, store.save.coins);
  const minimap = createMinimap(ui, onRunTo);
  const setMood = (id: MoodId) => {
    mood = id;
    moodButton.mood = id;
    daylight.setMood(id);
  };
  let mood = store.save.mood;
  const moodButton = createMoodButton(ui, (id) => {
    store.update({ mood: id });
    toast.show(vi.mood.names[id]);
  });
  moodButton.mood = mood;
  const credits = createCreditsPanel(ui, (open) => block('panel', open));
  const menuButton = createMenuButton(ui, { code: () => saveCode.open(), credits: credits.open });
  const labels = createWorldLabels(ui, [...hud.keepClear, ...touch.keepClear, minimap.element, moodButton.element, menuButton.element], onRunTo);
  const studio = createStudio(ui, {
    current: () => store.save,
    change(part) {
      hop = true;
      // The face that was just chosen should be seen, not a smile.
      if (part.look && part.look.expression === store.save.look.expression) avatar.cheer();
      store.update(part);
    },
    turn: (dx) => (pose += dx * 0.012),
    onToggle(open) {
      block('studio', open);
      if (open) {
        pose = camera.clearYaw(current, CAMPUS.colliders, STUDIO_ROOM);
        studioView.open(pose);
      } else {
        studioView.close();
      }
    },
  });
  const welcome = createWelcomeCard(ui, () => store.update({ welcomed: true }), openStudio);
  const saveCode = createSaveCode(
    ui,
    () => store.save,
    (character) => store.update(character),
    (message) => toast.show(message),
    (open) => block('panel', open),
  );
  const toast = createToast(ui);
  store.onChange((save, before) => {
    if (save.look !== before.look) avatar.setLook(save.look);
    if (save.nickname !== before.nickname) tag.setText(save.nickname);
    if (save.mood !== before.mood) setMood(save.mood);
    hud.show(save.nickname, save.look, save.coins);
    studio.refresh();
    if (save.welcomed) welcome.close();
    else if (welcome.isOpen) welcome.show(save.nickname);
  });
  const panel = createInfoPanel(ui, (open) => block('panel', open));
  const openPanel = () => {
    if (zone && blocks.size === 0) panel.open(zone);
  };
  const prompt = createZonePrompt(ui, openPanel);
  createRotatePrompt(ui, (covering) => {
    if (covering) {
      panel.close();
      credits.close();
      saveCode.close();
    }
    block('upright', covering);
  });
  window.addEventListener('keydown', (event) => {
    if (event.code !== 'KeyF' || event.repeat || event.ctrlKey || event.metaKey || event.altKey || isTyping(event)) return;
    if (zone && blocks.size === 0) event.preventDefault();
    openPanel();
  });

  let movedFor = 0;
  /** The automatic run steers, unless the player does. */
  const steer = (manual: MoveInput): MoveInput => {
    if (!autoRun.active) return manual;
    const run = autoRun.update(current, manual, TICK);
    if (run.status === 'blocked') toast.show(vi.blocked);
    return run.status === 'cancelled' ? manual : { moveX: run.moveX, moveZ: run.moveZ, jump: false };
  };
  const step = () => {
    const typed = keys.sample();
    const touched = touch.sample();
    const right = typed.right || touched.right;
    const forward = typed.forward || touched.forward;
    const jump = typed.jump || touched.jump || hop;
    hop = false;
    const move = cameraRelative(right, forward, camera.yaw);
    previous = current;
    current = stepPlayer(current, steer({ moveX: move.x, moveZ: move.z, jump }), CAMPUS, TICK);
    if (blocks.has('studio')) current = { ...current, facing: mixAngle(current.facing, Math.atan2(Math.sin(pose), Math.cos(pose)), 1 - Math.exp(-14 * TICK)) };
    if (right !== 0 || forward !== 0) movedFor += TICK;
    if (movedFor > HINT_SECONDS) hud.hideHints();
    if (movedFor > WELCOME_SECONDS) welcome.close();
    const next = zoneAt(current.x, current.z, zone);
    if (next !== zone) {
      zone = next;
      prompt.show(zone);
      touch.canInteract = zone !== null;
    }
  };

  camera.snapTo(current);
  let time = 0;
  let last = 0;
  let shownFacing = current.facing;
  const draw = (alpha: number, dt: number) => {
    time += dt;
    const shown = {
      x: mix(previous.x, current.x, alpha),
      y: mix(previous.y, current.y, alpha),
      z: mix(previous.z, current.z, alpha),
    };
    const facing = mixAngle(previous.facing, current.facing, alpha);
    const turning = dt > 0 ? (mixAngle(shownFacing, facing, 1) - shownFacing) / dt : 0;
    shownFacing = facing;

    avatar.group.position.set(shown.x, 0, shown.z);
    avatar.group.rotation.y = facing;
    avatar.update(
      {
        speed: Math.hypot(current.vx, current.vz),
        height: shown.y,
        verticalSpeed: current.vy,
        grounded: current.grounded,
        turning,
      },
      dt,
    );
    campus.animate(time, dt, shown);
    daylight.animate(time, dt);
    daylight.follow(shown.x, shown.z);
    camera.update(shown, dt);
    lens.position.set(camera.position.x, camera.position.y, camera.position.z);
    lens.lookAt(camera.lookAt.x, camera.lookAt.y, camera.lookAt.z);
    playerAt.value.set(shown.x, shown.y + 1.3, shown.z);
    wallsOpen.value = camera.inside;
    studioView.update(lens, camera, shown, viewport, studio.offset, dt);
    lens.updateMatrixWorld();
    tag.update(lens, viewport.height, avatar.top, 0, daylight.exposure);
    for (const person of campus.people) {
      person.tag.update(lens, viewport.height, person.chibi.top, Math.hypot(person.x - shown.x, person.z - shown.z), daylight.exposure);
    }
    marker.update(autoRun.path.at(-1), time);
    view.setLight(daylight.exposure, daylight.bloom);
    view.render();
    minimap.update({ x: shown.x, z: shown.z, facing, yaw: camera.yaw, path: autoRun.path }, time);
    labels.update(lens, zone, dt);
  };

  let overlay: DebugOverlay | null = null;
  let frames: number[] = [];
  if (debugging) {
    overlay = new DebugOverlay(() => view.renderer, () => `${detailLevel()} of ${levels.length - 1}`, ui);
    const outlines = createColliderOutlines();
    outlines.visible = false;
    scene.add(outlines);
    window.addEventListener('keydown', (event) => {
      if (event.code === 'KeyC') outlines.visible = !outlines.visible;
    });
    const shownOverlay = overlay;
    window.__game = {
      get player() {
        return current;
      },
      get yaw() {
        return camera.yaw;
      },
      get running() {
        return autoRun.active;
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
        return mood;
      },
      setMood,
      setTime(seconds) {
        time = seconds;
      },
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
        return avatar.blinking;
      },
      get tags() {
        return [tag, ...campus.people.map((p) => p.tag)].filter((t) => t.sprite.visible).length;
      },
      get memory() {
        const { geometries, textures } = view.renderer.info.memory;
        return { geometries, textures };
      },
      place(x, z, yaw, towards = false) {
        current = { ...createPlayer(x, z), facing: mixAngle(0, yaw + (towards ? 0 : Math.PI), 1) };
        previous = current;
        autoRun.cancel();
        camera.snapTo(current, yaw);
      },
    };
  }

  let request = 0;
  const frame = (now: number) => {
    const dt = last === 0 ? 0 : Math.min((now - last) / 1000, MAX_FRAME);
    if (last > 0) {
      if (debugging) frames.push(now - last);
      if (pinned === null && detail.frame(now - last)) applyDetail();
    }
    last = now;
    draw(loop.advance(now, step), dt);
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
      const next = createView(canvas, scene, lens, quality);
      next.resize(viewport.width, viewport.height);
      daylight.reflect(next.renderer);
      next.setLight(daylight.exposure, daylight.bloom);
      const now = levels[detailLevel()]!;
      next.setDetail(now);
      campus.setMirror(now.mirror);
      // Everything of the plain world as well, so that no change of detail has to wait for it.
      await next.warmUp(() => setWorldDetail({ sparse: true, plain: true }), () => setWorldDetail(now));
      shownPlain = now.plain;
      if (next.renderer.getContext().isContextLost()) throw new Error('Lost while preparing');
      view = next;
      return next;
    },
    start() {
      loop.reset();
      detail.reset();
      last = 0;
      overlay?.resume();
      block('paused', false);
      request = requestAnimationFrame(frame);
    },
    stop() {
      cancelAnimationFrame(request);
      block('paused', true);
    },
  });
  await lifecycle.begin();
  loading.hide();
  if (!store.kept) toast.show(vi.code.unkept, ADVICE_MS);
  if (!store.save.welcomed) welcome.show(store.save.nickname);
  else if (store.kept && !store.save.reminded) {
    toast.show(vi.code.remind, ADVICE_MS);
    store.update({ reminded: true });
  }
  document.documentElement.dataset.ready = 'true';
  void campus.loadModels().then(() => (document.documentElement.dataset.models = 'done'));
}
