import type { WebGLRenderer } from 'three';
import { type Look, FixedLoop, type MatchState, type MoodId, parseLook, type Save, type PlayerState, type Snacks } from '@racket/shared';
import { createSound, type Sound } from './audio/sound.ts';
import { DebugOverlay, type FrameStats } from './engine/debugOverlay.ts';
import { DetailControl, detailLevels } from './engine/detail.ts';
import { chooseQuality } from './engine/quality.ts';
import { createLifecycle } from './engine/lifecycle.ts';
import { createView, type View } from './engine/renderer.ts';
import { createViewport } from './engine/viewport.ts';
import { KeyboardMouse } from './input/keyboardMouse.ts';
import { createTouchControls } from './input/touchControls.ts';
import type { Choice } from './hall/roster.ts';
import { vi } from './i18n/vi.ts';
import { askServer, openLine } from './net/address.ts';
import { type ConnectionState, createConnection } from './net/connection.ts';
import { askVersion, BUILD, createVersionWatch } from './net/newVersion.ts';
import { createOnline } from './net/online.ts';
import { openStore } from './profile/store.ts';
import { createCampusPlace } from './scenes/campus.ts';
import type { HallPlace } from './scenes/hall.ts';
import type { Place, Reason, Shell } from './scenes/place.ts';
import { createCurtain } from './ui/curtain.ts';
import { createLobbyPanel } from './ui/lobbyPanel.ts';
import { createLoadingScreen } from './ui/loadingScreen.ts';
import { createRecoveryNotice } from './ui/recoveryNotice.ts';
import { createRefreshCard } from './ui/refreshCard.ts';
import { createRotatePrompt } from './ui/rotatePrompt.ts';
import { createToast } from './ui/toast.ts';
import { loadFonts } from './world/signs.ts';

/** Animation never jumps further than this, even after a long pause. */
const MAX_FRAME = 0.1;
const ADVICE_MS = 6000;
const TRAVEL_MS = 20_000;
/** Whoever was away this long may have missed a new version. */
const AWAY_MS = 10 * 60_000;

/** For development and browser tests. Present only with `?debug=1`. */
export interface GameDebug {
  readonly build: string;
  readonly player: PlayerState;
  readonly yaw: number;
  readonly running: boolean;
  readonly stats: FrameStats;
  /** Durations in milliseconds of every frame since the last `clearFrames`. */
  readonly frames: readonly number[];
  clearFrames(): void;
  /** The player looks away from the camera, or towards it. */
  place(x: number, z: number, yaw: number, towards?: boolean): void;
  /** Null on the campus. */
  readonly match: MatchState | null;
  /** A bot plays for the person. */
  autoplay(on: boolean): void;
  /** Plays on without drawing until a point is given or the match is over. */
  nextPoint(): void;
  readonly look: Look;
  setLook(look: Look): void;
  readonly nickname: string;
  setNickname(name: string): void;
  readonly save: Save;
  setCoins(coins: number): void;
  readonly snacks: Snacks;
  digest(seconds: number): void;
  /** As if the guide of the first match had been seen. */
  setGuided(): void;
  /** Level of detail: 0 is everything. */
  readonly detail: number;
  /** Keeps a level, or with null leaves the choice to the game again. */
  setDetail(level: number | null): void;
  readonly blinking: boolean;
  /** Name tags that are close enough to be drawn. */
  readonly tags: number;
  /** Geometries and textures on the graphics card. */
  readonly memory: { readonly geometries: number; readonly textures: number };
  readonly sound: Sound['state'];
  /** The others as they would be drawn now. */
  readonly online: { readonly state: ConnectionState; readonly total: number; readonly channel: number | null; readonly people: readonly { readonly id: number; readonly name: string; readonly look: Look; readonly x: number; readonly y: number; readonly z: number }[] };
  /** Ids of those of them who are drawn. */
  readonly crowd: readonly number[];
  /** Shader programs so far. */
  readonly programs: number;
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
  let hall: HallPlace | null = null;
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

  const sound = createSound(store);
  const versions = createVersionWatch({
    build: BUILD,
    ask: askVersion,
    now: () => performance.now(),
    wait: (ms, then) => void window.setTimeout(then, ms),
    memory: {
      getItem: (key) => sessionStorage.getItem(key),
      setItem: (key, value) => sessionStorage.setItem(key, value),
    },
    onNews: () => offerVersion(),
  });
  const refresh = createRefreshCard(
    ui,
    async () => {
      shell.block('travel', true);
      await store.settle();
      versions.reloading();
      window.location.reload();
    },
    versions.later,
  );
  /** Asks at a good moment only: in the campus, with nothing else open. */
  const offerVersion = () => {
    if (!versions.isDue) refresh.close();
    else if (active === campus && blocks.size === 0) refresh.show();
  };
  let leftAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) leftAt = Date.now();
    else if (Date.now() - leftAt > AWAY_MS) void versions.check();
  });
  const online = createOnline(store, (events) => {
    const connection = createConnection({
      probe: (signal) => askServer(signal, versions.foreign),
      open: openLine,
      now: () => performance.now(),
      wait(ms, then) {
        const timer = window.setTimeout(then, ms);
        return () => window.clearTimeout(timer);
      },
      random: Math.random,
      ...events,
    });
    window.addEventListener('online', connection.retry);
    return connection;
  });
  let wasOnline = false;
  let lineLost = false;
  online.onNews(() => {
    if (online.state !== 'online') lineLost = wasOnline;
    else {
      if (lineLost) void versions.check(); // perhaps that was an update
      wasOnline = true;
      lineLost = false;
    }
  });
  const blocks = new Set<Reason>();
  const shell: Shell = {
    stage,
    ui,
    quality,
    store,
    viewport,
    toast: createToast(ui),
    sound,
    online,
    keys,
    touch,
    debugging,
    block(reason, on) {
      if (on) blocks.add(reason);
      else blocks.delete(reason);
      keys.enabled = touch.enabled = blocks.size === 0;
      active?.blocked?.(blocks.size > 0);
      if (!on) offerVersion();
    },
    get isBlocked() {
      return blocks.size > 0;
    },
  };
  const campus = createCampusPlace(shell, () => {
    void import('./scenes/hall.ts').catch(() => {}); // while the player chooses
    lobby.open({ mode: store.save.matchMode, level: store.save.matchLevel });
  });
  const lobby = createLobbyPanel(ui, (open) => shell.block('panel', open), (choice) => void enterHall(choice));
  active = campus;
  campus.enter();
  createRotatePrompt(ui, (covering) => {
    if (covering) {
      campus.closePanels();
      lobby.close();
    }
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
      build: BUILD,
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
      get sound() {
        return sound.state;
      },
      get online() {
        const people = [...online.people.values()].map(({ id, name, look, glide }) => {
          const { x, y, z } = glide.at(performance.now());
          return { id, name, look, x, y, z };
        });
        return { state: online.state, total: online.total, channel: online.channel, people };
      },
      get crowd() {
        return campus.crowd;
      },
      get programs() {
        return view.renderer.info.programs?.length ?? 0;
      },
      get mood() {
        return campus.mood;
      },
      setMood: campus.setMood,
      setTime: campus.setTime,
      get match() {
        return active === hall && hall ? hall.state : null;
      },
      autoplay: (on) => hall?.autoplay(on),
      nextPoint: () => hall?.nextPoint(),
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
      get snacks() {
        return campus.snacks;
      },
      digest: campus.digest,
      setGuided: () => store.update({ guided: true }),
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
  /** Nothing is drawn while the place changes. */
  let still = false;
  const frame = (now: number) => {
    request = requestAnimationFrame(frame);
    if (still) return;
    const dt = last === 0 ? 0 : Math.min((now - last) / 1000, MAX_FRAME);
    if (last > 0) {
      if (debugging) frames.push(now - last);
      if (pinned === null && detail.frame(now - last)) applyDetail();
    }
    last = now;
    draw(loop.advance(now, active.step), dt);
    overlay?.frame(now);
  };
  /** Everything `place` needs on the graphics card, before anybody sees it. */
  const ready = new WeakMap<WebGLRenderer, Set<Place>>();
  const prepare = async (next: View, place: Place, tooLate = () => false) => {
    const known = ready.get(next.renderer) ?? new Set();
    ready.set(next.renderer, known);
    const level = levels[detailLevel()]!;
    if (!known.has(place)) place.renew(next.renderer);
    await place.prepare?.();
    if (tooLate()) throw new Error('Too late');
    next.show(place);
    next.setLight(place.light.exposure, place.light.bloom);
    next.setDetail(level);
    place.setDetail(level, true);
    // Everything of the plain world as well, so that no change of detail has to wait for it.
    if (!known.has(place)) await next.warmUp(...place.variants, () => place.setDetail(level, true));
    if (next.renderer.getContext().isContextLost()) throw new Error('Lost while preparing');
    known.add(place);
  };

  const curtain = createCurtain(ui);
  let travelling = false;
  /** Goes to another place behind a curtain. If that fails the player stays. */
  const go = async (find: () => Promise<Place>, message: string) => {
    if (travelling) return;
    travelling = true;
    shell.block('travel', true);
    const old = active;
    await curtain.close(message);
    still = true;
    /** The player has stayed: whatever is still loading must not take them away. */
    let over = false;
    try {
      const place = await Promise.race([
        (async () => {
          const found = await find();
          if (over) throw new Error('Too late');
          old.leave();
          found.enter();
          await prepare(view, found, () => over);
          return found;
        })(),
        new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error('Too slow')), TRAVEL_MS)),
      ]);
      active = place;
    } catch (error) {
      console.warn('The way is closed', error);
      over = true;
      hall?.leave();
      if (old !== campus) campus.leave(); // nobody is in two places
      old.enter();
      view.show(old);
      // Files of an old version are gone after an update.
      void versions.check(true).then((ask) => {
        if (!ask) shell.toast.show(vi.hall.failed);
      });
    }
    document.documentElement.dataset.place = active === campus ? 'campus' : 'hall';
    still = false;
    loop.reset();
    detail.reset();
    last = 0;
    overlay?.resume();
    travelling = false;
    shell.block('travel', false);
    curtain.open();
  };
  const enterHall = (choice: Choice | 'practice') =>
    go(async () => {
      const { createHallPlace } = await import('./scenes/hall.ts');
      hall ??= createHallPlace(shell, campus, () => void go(async () => campus, vi.hall.leaving));
      hall.play(choice);
      return hall;
    }, vi.hall.entering);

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
      // The view from the windows of the hall is a picture of the campus.
      if (active !== campus) campus.renew(next.renderer);
      await prepare(next, active);
      view = next;
      return next;
    },
    start() {
      loop.reset();
      detail.reset();
      last = 0;
      overlay?.resume();
      shell.block('paused', false);
      sound.sleep(false);
      online.sleep(false);
      request = requestAnimationFrame(frame);
    },
    stop() {
      cancelAnimationFrame(request);
      shell.block('paused', true);
      sound.sleep(true);
      online.sleep(true);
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
