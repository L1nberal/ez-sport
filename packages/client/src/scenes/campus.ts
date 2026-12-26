import { abilityWith, AutoRun, buySnack, CAMPUS, createPlayer, type MoodId, type MoveInput, NavGrid, passTime, type PlayerState, type Snacks, spawnAt, stepPlayer, TICK, type Zone } from '@racket/shared';
import { PerspectiveCamera, Scene } from 'three';
import { createColliderOutlines } from '../engine/colliderOutlines.ts';
import { type Blocker, FollowCamera } from '../engine/followCamera.ts';
import { STUDIO_ROOM, StudioView } from '../engine/studioView.ts';
import { cameraRelative } from '../input/cameraRelative.ts';
import { isTyping } from '../input/keyboardMouse.ts';
import { vi } from '../i18n/vi.ts';
import { createChannelPanel } from '../ui/channelPanel.ts';
import { createHud } from '../ui/hud.ts';
import { createCreditsPanel } from '../ui/creditsPanel.ts';
import { createSoundPanel } from '../ui/soundPanel.ts';
import { createStallPanel } from '../ui/stallPanel.ts';
import { createSnackEffects } from '../world/snackEffects.ts';
import { createInfoPanel } from '../ui/infoPanel.ts';
import { createMinimap } from '../ui/minimap.ts';
import { createMenuButton } from '../ui/menuButton.ts';
import { createOnlineBadge } from '../ui/onlineBadge.ts';
import { createMoodButton } from '../ui/moodButton.ts';
import { createSaveCode } from '../ui/saveCode.ts';
import { createStudio } from '../ui/studio.ts';
import { createWelcomeCard } from '../ui/welcomeCard.ts';
import { createWorldLabels } from '../ui/worldLabels.ts';
import { zoneAt } from '../ui/zoneAt.ts';
import { createZonePrompt } from '../ui/zonePrompt.ts';
import { buildCampus } from '../world/buildCampus.ts';
import { createChibi } from '../world/chibi/index.ts';
import { createCrowd } from '../world/crowd.ts';
import { createNameTag } from '../world/nameTag.ts';
import { firePhase } from '../world/fire.ts';
import { createRunMarker } from '../world/runMarker.ts';
import { playerAt, setWorldDetail, wallsOpen } from '../world/stage.ts';
import { addDaylight } from '../world/sky.ts';
import type { City } from './hall.ts';
import { mix, mixAngle } from './mix.ts';
import type { Place, Shell } from './place.ts';

/** The key hints go away after this much running. */
const HINT_SECONDS = 4;
/** The welcome card goes away after this much walking. */
const WELCOME_SECONDS = 6;

/** Where pictures for the windows of the hall are taken from, and what they show. */
const PHOTOS = {
  river: [[0, 7.5, -44], [0, 11, -110]],
  plaza: [[0, 7.5, -18], [0, 6, 40]],
} as const;

/** How often the time left of a snack is written down, and how far apart the puffs are. */
const KEEP_SECONDS = 5;
const PUFF_METRES = 0.75;
/** Other players this close would stand in the picture of the studio. */
const STUDIO_CLEAR = 6;
/** Long enough to read why others see another name. */
const RENAMED_MS = 6000;
/** From one foot to the other. */
const FOOTFALL = 2.03;

export interface CampusPlace extends Place, City {
  readonly player: PlayerState;
  readonly yaw: number;
  readonly running: boolean;
  readonly mood: MoodId;
  setMood(id: MoodId): void;
  /** For browser tests: puts the player somewhere. */
  place(x: number, z: number, yaw: number, towards?: boolean): void;
  setTime(seconds: number): void;
  readonly snacks: Snacks;
  /** The snacks wear off this much at once. */
  digest(seconds: number): void;
  readonly blinking: boolean;
  /** Name tags of the player and the people of the campus that are close enough to be drawn. */
  readonly tags: number;
  /** Ids of the other players who are drawn. */
  readonly crowd: readonly number[];
  welcome(): void;
  loadModels(): Promise<void>;
  /** Closes everything that lies over the game. */
  closePanels(): void;
}

/** The campus: walking about, the places in it, and the player's own things. */
export function createCampusPlace(shell: Shell, openLobby: () => void): CampusPlace {
  const { ui, quality, store, viewport, toast, sound, online, keys, touch, block } = shell;
  const scene = new Scene();
  const lens = new PerspectiveCamera(46, 1, 0.3, 700);
  const daylight = addDaylight(scene, quality, store.save.mood);
  const campus = buildCampus(quality);
  const avatar = createChibi(store.save.look);
  const tag = createNameTag(store.save.nickname, 'player');
  avatar.group.add(tag.sprite);
  let shownPlain = false;
  const marker = createRunMarker();
  campus.watch(lens);
  const crowd = createCrowd({
    online,
    still: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    onStep(x, z, loudness) {
      const aside = (x - current.x) * Math.cos(camera.yaw) - (z - current.z) * Math.sin(camera.yaw);
      sound.play('step', { gain: 0.7 * loudness, pan: Math.max(-0.8, Math.min(0.8, aside / 8)), pitch: 0.85 + Math.random() * 0.2 });
    },
  });
  scene.add(campus.group, avatar.group, marker.group, crowd.group);

  const blockers: Blocker[] = CAMPUS.arenas.map((arena) => ({
    solid: CAMPUS.colliders.find((c) => c.id === arena.id)!,
    height: arena.height + 3,
  }));
  // Only the bowl and trophy in the middle of the fountain are tall enough to hide the player.
  blockers.push({ solid: { id: 'trophy', kind: 'circle', x: CAMPUS.fountain.x, z: CAMPUS.fountain.z, r: 2.2 }, height: 5.3 });
  const camera = new FollowCamera(blockers);
  const studioView = new StudioView(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const start = shell.debugging ? CAMPUS.spawn : spawnAt(Math.random);
  let current = createPlayer(start.x, start.z);
  let previous = current;
  const autoRun = new AutoRun(new NavGrid(CAMPUS, CAMPUS.player.radius));
  let zone: Zone | null = null;
  let active = false;

  const onRunTo = (x: number, z: number) => {
    if (shell.isBlocked) return;
    autoRun.start({ x, z }, current);
    welcome.close();
  };
  /** The way the character looks in the studio, and whether it hops on the next step. */
  let pose = 0;
  let hop = false;
  const openStudio = () => {
    if (!shell.isBlocked) studio.open();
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
  const soundPanel = createSoundPanel(ui, store, sound, (open) => block('panel', open));
  const menuButton = createMenuButton(ui, { code: () => saveCode.open(), credits: credits.open, sound: soundPanel.open });
  const channels = createChannelPanel(ui, online, (message) => toast.show(message), (open) => block('panel', open));
  const onlineBadge = createOnlineBadge(ui, channels.open);
  online.onRenamed((name) => toast.show(`${vi.nickname.renamed} ${name}`, RENAMED_MS));
  online.onNews(() => onlineBadge.show(online.state === 'online' || online.state === 'returning' ? online.total : null));
  const labels = createWorldLabels(ui, [...hud.keepClear, ...touch.keepClear, minimap.element, moodButton.element, menuButton.element, onlineBadge.element], onRunTo);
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
  store.onChange((save, before) => {
    if (save.look !== before.look) avatar.setLook(save.look);
    if (save.nickname !== before.nickname) tag.setText(save.nickname);
    if (save.mood !== before.mood) setMood(save.mood);
    hud.show(save.nickname, save.look, save.coins);
    if (save.snacks !== before.snacks) hud.snacks.show((snacks = save.snacks));
    stall.refresh();
    studio.refresh();
    if (save.welcomed) welcome.close();
    else if (welcome.isOpen) welcome.show(save.nickname);
  });
  let snacks = store.save.snacks;
  /** Seconds since the time left was written down. */
  let unsaved = 0;
  const keepSnacks = () => {
    if (unsaved === 0) return;
    unsaved = 0;
    store.update({ snacks });
  };
  const effects = createSnackEffects();
  scene.add(effects.group);
  hud.snacks.show(snacks);
  const stall = createStallPanel(
    ui,
    () => store.save,
    (id) => {
      const bought = buySnack({ coins: store.save.coins, snacks }, id);
      if (bought === 'poor') return;
      unsaved = 0;
      store.update(bought);
      campus.people.find((p) => p.id === id)?.chibi.gesture('wave');
      avatar.gesture('eat');
      sound.play('coins');
      window.setTimeout(() => sound.play('munch'), 450);
      avatar.cheer();
      toast.show(vi.stalls.eaten[id]);
    },
    () => {
      const arena = CAMPUS.zones.find((z) => z.id === 'badminton')!;
      onRunTo(arena.x, arena.z);
    },
    (open) => block('panel', open),
  );
  const panel = createInfoPanel(ui, (open) => block('panel', open));
  const openPanel = () => {
    if (!zone || shell.isBlocked) return;
    if (zone.id === 'badminton') openLobby();
    else if (zone.id === 'fishball' || zone.id === 'drinks') stall.open(zone.id);
    else panel.open(zone);
  };
  const prompt = createZonePrompt(ui, openPanel);
  window.addEventListener('keydown', (event) => {
    if (event.code !== 'KeyF' || event.repeat || event.ctrlKey || event.metaKey || event.altKey || isTyping(event)) return;
    if (!active) return;
    if (zone && !shell.isBlocked) event.preventDefault();
    openPanel();
  });

  let movedFor = 0;
  let ran = 0;
  let walked = 0;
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
    current = stepPlayer(current, steer({ moveX: move.x, moveZ: move.z, jump }), CAMPUS, TICK, abilityWith(snacks));
    if (!shell.isBlocked) {
      const left = passTime(snacks, TICK);
      if (left !== snacks) {
        snacks = left;
        unsaved += TICK;
        hud.snacks.show(snacks);
        if (unsaved > KEEP_SECONDS || (left.fishball === 0 && left.drinks === 0)) keepSnacks();
      }
    }
    if (snacks.drinks > 0 && previous.grounded && !current.grounded) effects.splash(current.x, current.z);
    const moved = Math.hypot(current.x - previous.x, current.z - previous.z);
    ran += moved;
    if (current.grounded && moved > 0.01) walked += moved;
    if (walked > FOOTFALL) {
      walked %= FOOTFALL;
      sound.play('step', { pitch: 0.9 + Math.random() * 0.2 });
    }
    if (previous.grounded && !current.grounded) sound.play('jump');
    if (!previous.grounded && current.grounded) sound.play('land');
    if (snacks.fishball > 0 && current.grounded && ran > PUFF_METRES) {
      ran = 0;
      effects.puff(current.x, current.z);
    }
    if (studio.isOpen) current = { ...current, facing: mixAngle(current.facing, Math.atan2(Math.sin(pose), Math.cos(pose)), 1 - Math.exp(-14 * TICK)) };
    online.tell(current);
    if (right !== 0 || forward !== 0) movedFor += TICK;
    if (movedFor > HINT_SECONDS) hud.hideHints();
    if (movedFor > WELCOME_SECONDS) welcome.close();
    const next = zoneAt(current.x, current.z, zone);
    if (next !== zone) {
      zone = next;
      prompt.show(zone);
      touch.interact = zone ? openPanel : null;
    }
  };

  camera.snapTo(current);
  let time = 0;
  let shownFacing = current.facing;
  const locals = campus.people.map((p) => p.tag);
  /** The city as it sounds from here. */
  const listen = ({ x, z }: { readonly x: number; readonly z: number }) => {
    const north = Math.min(1, Math.max(0, (30 - z) / 66));
    sound.around({
      river: 0.25 + 0.75 * north,
      fountain: 1 / (1 + (Math.hypot(x - CAMPUS.fountain.x, z - CAMPUS.fountain.z) / 7) ** 2),
      fire: firePhase(time) * (0.15 + 0.85 * north * north),
      birds: mood === 'day' ? 1 : mood === 'sunset' ? 0.5 : 0,
      crickets: mood === 'night' ? 1 : mood === 'sunset' ? 0.4 : 0,
    });
  };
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
    listen(shown);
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
    crowd.update({ camera: lens, screen: viewport.height, exposure: daylight.exposure, x: shown.x, z: shown.z, clear: studio.isOpen ? STUDIO_CLEAR : 0, tag, locals }, dt, performance.now());
    effects.animate(dt);
    marker.update(autoRun.path.at(-1), time);
    minimap.update({ x: shown.x, z: shown.z, facing, yaw: camera.yaw, path: autoRun.path, people: crowd.dots }, time);
    labels.update(lens, zone, dt);
  };

  if (shell.debugging) {
    const outlines = createColliderOutlines();
    outlines.visible = false;
    scene.add(outlines);
    window.addEventListener('keydown', (event) => {
      if (event.code === 'KeyC') outlines.visible = !outlines.visible;
    });
  }

  return {
    scene,
    lens,
    light: daylight,
    variants: [() => setWorldDetail({ sparse: true, plain: true })],
    renew: daylight.reflect,
    setDetail(now, atOnce = false) {
      campus.setMirror(now.mirror);
      crowd.setLimit(now.people);
      crowd.setPlain(now.plain);
      if (atOnce || now.plain === shownPlain) setWorldDetail(now);
      else daylight.swapShadows(() => setWorldDetail(now));
      shownPlain = now.plain;
    },
    get exposure() {
      return daylight.exposure;
    },
    async photograph(renderer, to, target) {
      daylight.refresh();
      const hidden = [avatar.group, marker.group, crowd.group].filter((o) => o.visible);
      for (const o of hidden) o.visible = false;
      const eye = new PerspectiveCamera(40, target.width / target.height, 0.5, 700);
      const [from, look] = PHOTOS[to];
      eye.position.set(from[0], from[1], from[2]);
      eye.lookAt(look[0], look[1], look[2]);
      eye.updateMatrixWorld();
      daylight.follow(from[0], from[2]);
      wallsOpen.value = 0;
      playerAt.value.set(0, -100, 0);
      const old = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      try {
        // Shaders for a picture may differ from those for the screen.
        await renderer.compileAsync(scene, eye);
        renderer.setRenderTarget(target);
        renderer.render(scene, eye);
      } finally {
        renderer.setRenderTarget(old);
        for (const o of hidden) o.visible = true;
      }
    },
    enter() {
      active = true;
      online.here(current);
      sound.inside(false);
      daylight.refresh();
    },
    leave() {
      active = false;
      online.away();
      crowd.clear();
      keepSnacks();
      prompt.show(null);
      zone = null;
      touch.interact = null;
    },
    step,
    draw,
    drag: (dx, dy) => camera.drag(dx, dy),
    dragEnd: () => camera.dragEnd(),
    blocked: (on) => {
      if (!on) return;
      autoRun.cancel();
      keepSnacks();
    },
    get player() {
      return current;
    },
    get yaw() {
      return camera.yaw;
    },
    get running() {
      return autoRun.active;
    },
    get mood() {
      return mood;
    },
    setMood,
    place(x, z, yaw, towards = false) {
      current = { ...createPlayer(x, z), facing: mixAngle(0, yaw + (towards ? 0 : Math.PI), 1) };
      previous = current;
      autoRun.cancel();
      camera.snapTo(current, yaw);
    },
    setTime: (seconds) => (time = seconds),
    get snacks() {
      return snacks;
    },
    digest(seconds) {
      snacks = passTime(snacks, seconds);
      unsaved = 1;
      keepSnacks();
    },
    get blinking() {
      return avatar.blinking;
    },
    get tags() {
      return [tag, ...locals].filter((t) => t.sprite.visible).length;
    },
    get crowd() {
      return crowd.drawn;
    },
    welcome: () => welcome.show(store.save.nickname),
    loadModels: campus.loadModels,
    closePanels() {
      panel.close();
      stall.close();
      credits.close();
      soundPanel.close();
      saveCode.close();
      channels.close();
    },
  };
}
