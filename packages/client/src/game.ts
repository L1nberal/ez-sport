import { CAMPUS, createPlayer, FixedLoop, type PlayerState, stepPlayer, TICK } from '@racket/shared';
import { PerspectiveCamera, Scene } from 'three';
import { createColliderOutlines } from './engine/colliderOutlines.ts';
import { DebugOverlay, type FrameStats } from './engine/debugOverlay.ts';
import { type Blocker, FollowCamera } from './engine/followCamera.ts';
import { chooseQuality } from './engine/quality.ts';
import { createView } from './engine/renderer.ts';
import { cameraRelative } from './input/cameraRelative.ts';
import { KeyboardMouse } from './input/keyboardMouse.ts';
import { buildCampus } from './world/buildCampus.ts';
import { type ChibiLook, createChibi } from './world/chibi.ts';
import { PALETTE } from './world/palette.ts';
import { loadSignFont } from './world/signs.ts';
import { addDaylight } from './world/sky.ts';

const PLAYER_LOOK: ChibiLook = {
  shirt: PALETTE.badminton,
  shorts: 0x2c3e63,
  hair: 0x8f4a2c,
  style: 'spiky',
  eyes: '#22a884',
};
/** Animation never jumps further than this, even after a long pause. */
const MAX_FRAME = 0.1;

/** For development and browser tests. Present only with `?debug=1`. */
export interface GameDebug {
  readonly player: PlayerState;
  readonly yaw: number;
  readonly stats: FrameStats;
  /** Durations in milliseconds of every frame since the last `clearFrames`. */
  readonly frames: readonly number[];
  clearFrames(): void;
  place(x: number, z: number, yaw: number): void;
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

export async function startGame(canvas: HTMLCanvasElement, ui: HTMLElement): Promise<void> {
  const params = new URLSearchParams(window.location.search);
  const debugging = params.get('debug') === '1';
  const quality = chooseQuality(params);
  await loadSignFont();

  const scene = new Scene();
  const lens = new PerspectiveCamera(46, 1, 0.3, 700);
  const view = createView(canvas, scene, lens, quality);
  const daylight = addDaylight(scene, quality);
  daylight.reflect(view.renderer);
  const campus = buildCampus(quality);
  const avatar = createChibi(PLAYER_LOOK);
  scene.add(campus.group, avatar.group);

  const blockers: Blocker[] = CAMPUS.arenas.map((arena) => ({
    solid: CAMPUS.colliders.find((c) => c.id === arena.id)!,
    height: arena.height + 3,
  }));
  // Only the bowl and trophy in the middle of the fountain are tall enough to hide the player.
  blockers.push({ solid: { id: 'trophy', kind: 'circle', x: CAMPUS.fountain.x, z: CAMPUS.fountain.z, r: 2.2 }, height: 5.3 });
  const camera = new FollowCamera(blockers);
  const input = new KeyboardMouse(canvas, {
    drag: (dx, dy) => camera.drag(dx, dy),
    dragEnd: () => camera.dragEnd(),
  });

  const loop = new FixedLoop();
  let current = createPlayer(CAMPUS.spawn.x, CAMPUS.spawn.z);
  let previous = current;
  const step = () => {
    const { right, forward, jump } = input.sample();
    const move = cameraRelative(right, forward, camera.yaw);
    previous = current;
    current = stepPlayer(current, { moveX: move.x, moveZ: move.z, jump }, CAMPUS, TICK);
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
    view.render();
  };

  let overlay: DebugOverlay | null = null;
  let frames: number[] = [];
  if (debugging) {
    overlay = new DebugOverlay(view.renderer, ui);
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
      get stats() {
        return shownOverlay.stats;
      },
      get frames() {
        return frames;
      },
      clearFrames() {
        frames = [];
      },
      place(x, z, yaw) {
        current = { ...createPlayer(x, z), facing: mixAngle(0, yaw + Math.PI, 1) };
        previous = current;
        camera.snapTo(current, yaw);
      },
    };
  }

  await view.warmUp();
  const frame = (now: number) => {
    const dt = last === 0 ? 0 : Math.min((now - last) / 1000, MAX_FRAME);
    if (last > 0 && debugging) frames.push(now - last);
    last = now;
    draw(loop.advance(now, step), dt);
    overlay?.frame(now);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  document.documentElement.dataset.ready = 'true';
}
