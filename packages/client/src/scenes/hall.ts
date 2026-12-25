import {
  type Bot,
  BOT_LEVELS,
  createBot,
  type End,
  type MatchConfig,
  type MatchEvent,
  type MatchInput,
  type MatchSession,
  type MatchState,
  type MoodId,
  NO_INPUT,
  type Place as Spot,
  predictFlight,
  stepShuttle,
  SWING_TICKS,
  TICK,
  contactOf,
  isGamePoint,
  RULES_3X15,
  type Shuttle,
} from '@racket/shared';
import { Color, PerspectiveCamera, PMREMGenerator, Scene, Vector3, type Texture, type WebGLRenderer, type WebGLRenderTarget } from 'three';
import { createCourtSounds } from '../hall/courtSounds.ts';
import { COURT_LENS, CourtCamera } from '../engine/courtCamera.ts';
import { buildHall } from '../hall/buildHall.ts';
import { cityTarget } from '../hall/cityWindow.ts';
import { createCourtMarks } from '../hall/courtMarks.ts';
import { createEffects } from '../hall/effects.ts';
import { createFeeder } from '../hall/feeder.ts';
import { PLAYER } from '../hall/size.ts';
import { createShuttleView } from '../hall/shuttleView.ts';
import { vi } from '../i18n/vi.ts';
import { el } from '../ui/dom.ts';
import type { Choice } from '../hall/roster.ts';
import { createMatchControls } from '../input/matchControls.ts';
import { type Chibi, createChibi } from '../world/chibi/index.ts';
import type { Stroke } from '../world/chibi/swing.ts';
import { SHIRTS } from '../world/chibi/colors.ts';
import { createNameTag, type NameTag } from '../world/nameTag.ts';
import { setLampLevel } from '../world/stage.ts';
import { createMatchFlow } from './matchFlow.ts';
import { mix, mixAngle } from './mix.ts';
import type { Place, Shell } from './place.ts';

/** The city outside, as the campus sees it now. */
export interface City {
  readonly mood: MoodId;
  readonly exposure: number;
  /** Draws the view to the river, or the one over the plaza. */
  photograph(renderer: WebGLRenderer, to: 'river' | 'plaza', target: WebGLRenderTarget): Promise<void>;
}

export interface HallPlace extends Place {
  /** Chooses what is played next. Before `enter`. */
  play(choice: Choice | 'practice'): void;
  readonly state: MatchState;
  /** For tests: a bot plays for the person; and the match runs on to the next point. */
  autoplay(on: boolean): void;
  nextPoint(): void;
}

/** A player as drawn: the body, and the stroke it is in. */
interface Figure {
  readonly chibi: Chibi;
  readonly tag: NameTag;
  readonly side: number;
  facing: number;
  /** Seconds of joy (or, below zero, of disappointment) after a point. */
  mood: number;
  /** The last hit, seen from the feet at that moment. */
  hit: { readonly tick: number; readonly at: Spot } | null;
  /** Where the racket will meet the shuttle, worked out again each tick. */
  meet: { readonly tick: number; readonly at: Spot } | null;
}

const LIGHT = { exposure: 1.02, bloom: 0.14 };
const LAMPS = 0.25;
const JOY = 1.2;
/** A swing that meets nothing passes here after this time. */
const AIR = { ticks: 9, at: { x: -0.35, y: 2.25, z: 0.55 } };

/** The point of the world as seen from the feet of somebody who faces `facing`, in the measure of the body. */
function fromFeet(at: Spot, feet: Spot, facing: number): Spot {
  const [dx, dz] = [at.x - feet.x, at.z - feet.z];
  const [sin, cos] = [Math.sin(facing), Math.cos(facing)];
  return { x: (dx * cos - dz * sin) / PLAYER, y: (at.y - feet.y) / PLAYER, z: (dx * sin + dz * cos) / PLAYER };
}

export function createHallPlace(shell: Shell, city: City, leave: () => void): HallPlace {
  const { ui, stage, quality, keys, touch } = shell;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scene = new Scene();
  scene.background = new Color(0xe9d6b8);
  const lens = new PerspectiveCamera(COURT_LENS, 1, 0.3, 90);
  const camera = new CourtCamera(calm);
  const hall = buildHall(quality);
  const shuttleView = createShuttleView();
  const feeder = createFeeder();
  const marks = createCourtMarks();
  const effects = createEffects(calm);
  const sounds = createCourtSounds(shell.sound);
  const bubble = el('div', 'bubble', el('span', 'bubble-text', vi.match.mine));
  ui.prepend(bubble);
  const above = new Vector3();
  scene.add(hall.group, shuttleView.group, feeder.group, marks.group, effects.group);
  const pictures = [cityTarget(quality.name === 'high' ? 1536 : 1024), cityTarget(quality.name === 'high' ? 1536 : 1024)] as const;

  const controls = createMatchControls(stage, ui, keys, touch);
  const flow = createMatchFlow(
    shell,
    (next) => run(next),
    () => {
      session?.settle();
      keys.release();
      touch.release();
      controls.enabled = false;
      controls.enabled = active && !shell.isBlocked;
    },
    leave,
  );

  let active = false;
  window.addEventListener('keydown', (event) => {
    if (!active || event.repeat || shell.isBlocked || document.querySelector('dialog[open]')) return;
    if (event.code !== 'Escape' && event.code !== 'KeyP') return;
    event.preventDefault(); // or the same press would close the panel again
    flow.escape();
  });

  let session: MatchSession | null = null;
  let automatic = false;
  let robot: Bot | null = null;
  let before: MatchState;
  let figures: Figure[] = [];
  /** Bodies are used again in every match. */
  const cast: { readonly chibi: Chibi; readonly tag: NameTag }[] = [];
  let renderer: WebGLRenderer | null = null;
  let taken: MoodId | null = null;
  let around: Texture | null = null;
  let time = 0;
  /** The seat of the person at this device. */
  let me = 0;
  /** How dark the room is around the court. */
  let tension = 0;
  let landing: { x: number; z: number } | null = null;
  /** Who called for the shuttle, and for how much longer it is shown. */
  let caller = -1;
  let calling = 0;

  const endOf = (state: MatchState, seat: number): End => state.score.ends[state.config.seats[seat]!.side];
  const toNet = (end: End) => (end === 1 ? Math.PI : 0);

  const people = (config: MatchConfig) => {
    for (const f of cast) f.chibi.group.visible = false;
    figures = config.seats.map((seat, i): Figure => {
      let actor = cast[i];
      if (!actor) {
        const chibi = createChibi(seat.look);
        chibi.setRacket(true);
        chibi.group.scale.setScalar(PLAYER);
        actor = { chibi, tag: createNameTag(seat.name, 'npc') };
        scene.add(chibi.group);
        cast.push(actor);
      }
      const { chibi, tag } = actor;
      chibi.setLook(seat.look);
      tag.setText(seat.name);
      // Everybody knows their own character, and the name would hide the other side.
      if (i === me) chibi.group.remove(tag.sprite);
      else chibi.group.add(tag.sprite);
      chibi.group.visible = true;
      return { chibi, tag, side: seat.side, facing: 0, mood: 0, hit: null, meet: null };
    });
  };

  /** Follows the flight and the feet for as long as the swing lasts. */
  const meeting = (state: MatchState, seat: number): Figure['meet'] => {
    const { swing, move } = state.bodies[seat]!;
    if (!swing) return null;
    const end = endOf(state, seat);
    let from: Shuttle = state.shuttle;
    let to = stepShuttle(from, TICK).shuttle;
    const feet = { ...move };
    for (let k = 1; swing.age + k <= SWING_TICKS; k++) {
      const after = stepShuttle(to, TICK).shuttle;
      feet.x += move.vx * TICK;
      feet.z += move.vz * TICK;
      feet.y = Math.max(0, feet.y + feet.vy * TICK);
      if (feet.y > 0) feet.vy -= 24 * TICK;
      const at = state.last?.side !== state.config.seats[seat]!.side && contactOf({ ...swing, age: swing.age + k }, feet, end, from, to, after);
      if (at) return { tick: state.tick + k, at: fromFeet(at, feet, figures[seat]!.facing) };
      [from, to] = [to, after];
    }
    return { tick: state.tick - swing.age + AIR.ticks, at: AIR.at };
  };

  const listen = (events: readonly MatchEvent[], state: MatchState) => {
    for (const event of events) {
      if (event.type === 'hit' || event.type === 'serve') {
        const figure = figures[event.seat]!;
        figure.hit = { tick: state.tick, at: fromFeet(event.at, state.bodies[event.seat]!.move, figure.facing) };
        figure.meet = null;
        if (event.type === 'hit' && event.kind === 'smash') camera.push(event.speed / 60);
        const power = event.type === 'hit' ? Math.min(1, event.quality * 0.5 + (event.kind === 'smash' ? 0.5 : 0)) : 0.2;
        effects.hit(event.at, power);
      }
      if (event.type === 'net') hall.net.hit(event.at.x, event.at.y, Math.hypot(before.shuttle.vx, before.shuttle.vz));
      if (event.type === 'feed') {
        feeder.shoot();
        shuttleView.jump();
      }
      if (event.type === 'feed' || event.type === 'hit' || event.type === 'serve') landing = predictFlight(state.shuttle).landing;
      if (event.type === 'floor') {
        landing = null;
        if (state.last?.kind === 'smash') effects.land(event.x, event.z);
      }
      if ((event.type === 'point' || event.type === 'over') && !state.config.practice) {
        const winner = figures.find((f) => f.side === event.winner)!;
        const { shirt } = SHIRTS[state.config.seats[figures.indexOf(winner)]!.look.shirt];
        effects.cheer(before.score.ends[event.winner] * 3.4, shirt, event.type === 'over');
        for (const f of figures) {
          f.mood = f.side === event.winner ? JOY : -JOY;
          if (f.mood > 0) f.chibi.cheer();
        }
      }
    }
  };

  const step = () => {
    if (!session || flow.halted) return;
    before = session.state;
    const input: MatchInput = robot ? robot.decide(before) : shell.isBlocked ? NO_INPUT : controls.sample(endOf(before, me));
    session.input(me, input);
    const events = session.advance();
    const { state } = session;
    listen(events, state);
    sounds.heard(events, before, state, me);
    if (session.helper >= 0 && session.helper !== caller) calling = 0.9;
    caller = session.helper;
    flow.heard(events, state);
    // The answer may have put another match on the court.
    if (session.state !== state) return;
    figures.forEach((figure, seat) => {
      figure.meet = meeting(state, seat);
    });
  };

  /** The clock of the stroke: 0 when the racket meets the shuttle. */
  const strokeOf = (figure: Figure, now: number): Stroke | null => {
    // A new swing replaces the end of the last one.
    const at = figure.meet && (!figure.hit || now - figure.hit.tick > 10) ? figure.meet : figure.hit;
    return at && { phase: (now - at.tick) * TICK, at: at.at };
  };

  const draw = (alpha: number, dt: number) => {
    if (!session) return;
    flow.tick(dt);
    // While the match stands still so does the picture.
    if (flow.halted) [alpha, dt] = [1, 0];
    time += dt;
    const { state } = session;
    const now = state.tick - 1 + alpha;
    figures.forEach((figure, seat) => {
      const a = before.bodies[seat]!.move;
      const b = state.bodies[seat]!.move;
      // After a change of ends everybody is somewhere else at once.
      const t = Math.hypot(a.x - b.x, a.z - b.z) > 1 ? 1 : alpha;
      const [x, y, z] = [mix(a.x, b.x, t), mix(a.y, b.y, t), mix(a.z, b.z, t)];
      const end = b.z >= 0 ? 1 : -1;
      const speed = Math.hypot(b.vx, b.vz);
      // Everybody watches the net, and turns the hips a little into the run.
      const aside = Math.max(-1, Math.min(1, (b.vx * end) / 5.2));
      const wanted = toNet(end) - (speed > 0.6 ? aside * 0.85 : 0);
      const old = figure.facing;
      const stroke = strokeOf(figure, now);
      // While the racket is on its way the body stays as it was measured.
      if (!stroke || Math.abs(stroke.phase) > 0.2 || stroke.phase < -0.05) figure.facing = mixAngle(old, wanted, 1 - Math.exp(-12 * dt));
      const { chibi } = figure;
      const over = state.phase === 'over' && state.score.winner !== null;
      if (over) figure.mood = state.score.winner === figure.side ? 1 : -1;
      else figure.mood = Math.sign(figure.mood) * Math.max(0, Math.abs(figure.mood) - dt);
      chibi.bow(figure.mood < 0);
      // One hop for a point, and no end of them for a match.
      const hop = calm || figure.mood <= 0 ? 0 : over ? Math.abs(Math.sin(time * 6 + seat)) * 0.4 : Math.sin(Math.max(0, Math.min(1, (JOY - figure.mood - 0.15) / 0.45)) * Math.PI) * 0.38;
      chibi.group.position.set(x, 0, z);
      chibi.group.rotation.y = figure.facing;
      const ball = fromFeet(state.shuttle, { x, y, z }, figure.facing);
      chibi.lookTowards(Math.max(-0.9, Math.min(0.9, Math.atan2(ball.x, Math.max(0.3, ball.z)))));
      chibi.update({ speed: (speed * 1.1) / PLAYER, height: (y + hop) / PLAYER, verticalSpeed: b.vy, grounded: b.grounded, turning: 0 }, dt, stroke);
    });

    const [a, b] = [before.shuttle, state.shuttle];
    const far = Math.hypot(a.x - b.x, a.z - b.z) > 2.5;
    const t = far ? 1 : alpha;
    const flying = { ...b, x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), z: mix(a.z, b.z, t) };
    const pace = Math.hypot(b.vx, b.vy, b.vz);
    shuttleView.update(flying, state.phase === 'rally' ? Math.min(1, Math.max(0, (pace - 14) / 26)) : 0, dt);
    const side = state.config.seats[me]!.side;
    const mine = landing && state.phase === 'rally' && state.last && state.last.side !== side && landing.z * endOf(state, me) > 0;
    shuttleView.aim(flow.goal ?? (mine ? landing : null), time);
    hall.net.animate(dt);
    feeder.animate(time, dt);
    const tense = !state.config.practice && state.phase !== 'over' && isGamePoint(state.score, state.config.rules ?? RULES_3X15);
    tension += ((tense ? 1 : 0) - tension) * (1 - Math.exp(-2.5 * dt));
    hall.setTension(tension);
    sounds.room(tension);

    const body = state.bodies[me]!.move;
    camera.update(body.x, flying.y, body.z >= 0 ? 1 : -1, dt);
    lens.position.set(camera.position.x, camera.position.y, camera.position.z);
    lens.lookAt(camera.lookAt.x, camera.lookAt.y, camera.lookAt.z);
    lens.updateMatrixWorld();
    effects.animate(dt, lens.position);
    const own = figures[me]!.chibi.group.position;
    marks.show(state.config.mode === 'doubles' ? own : null, state.phase === 'serve' && !state.config.practice ? state : null, time);
    calling -= dt;
    if (calling > 0 && caller >= 0) {
      const from = figures[caller]!.chibi;
      above.copy(from.group.position).setY((from.top + 0.55) * PLAYER).project(lens);
      bubble.style.transform = `translate(${((above.x + 1) / 2) * shell.viewport.width}px, ${((1 - above.y) / 2) * shell.viewport.height}px)`;
    }
    bubble.classList.toggle('is-open', calling > 0 && caller >= 0);
    for (const f of figures) f.tag.update(lens, shell.viewport.height, f.chibi.top, 0, LIGHT.exposure);
  };

  /** Puts a session on the court: everybody stands where it says. */
  const run = (next: MatchSession) => {
    const same = session !== null && session.state.config.seats.length === next.state.config.seats.length;
    session = next;
    before = next.state;
    const { config } = before;
    me = Math.max(0, config.seats.findIndex((s) => s.control === 'human'));
    robot = automatic ? createBot(BOT_LEVELS.medium, me, config.seed) : null;
    people(config);
    figures.forEach((f, i) => (f.facing = toNet(endOf(before, i))));
    if (!same) camera.snapTo(endOf(before, me));
    feeder.group.visible = config.practice === true;
    landing = before.last ? predictFlight(before.shuttle).landing : null;
    shuttleView.jump();
    effects.clear();
    tension = 0;
    draw(1, 0);
  };

  const reflect = (made: WebGLRenderer) => {
    around?.dispose();
    const generator = new PMREMGenerator(made);
    scene.environment = null;
    around = generator.fromScene(scene, 0.03, 0.3, 60, { size: 128 }).texture;
    generator.dispose();
    scene.environment = around;
    scene.environmentIntensity = 0.55;
  };

  return {
    scene,
    lens,
    light: LIGHT,
    variants: [],
    renew(made) {
      if (renderer !== made) taken = null;
      renderer = made;
    },
    async prepare() {
      if (!renderer || taken === city.mood) return;
      await city.photograph(renderer, 'river', pictures[0]);
      await city.photograph(renderer, 'plaza', pictures[1]);
      hall.windows.forEach((window, i) => window.show(pictures[i]!.texture, city.exposure / LIGHT.exposure));
      setLampLevel(LAMPS);
      reflect(renderer);
      taken = city.mood;
    },
    setDetail: hall.setDetail,
    play(choice) {
      session = null; // the camera starts behind the player
      flow.begin(choice);
    },
    autoplay(on) {
      automatic = on;
      robot = on && session ? createBot(BOT_LEVELS.medium, me, session.state.config.seed) : null;
    },
    nextPoint() {
      if (!session) return;
      const { score } = session.state;
      for (let i = 0; i < 40_000 && !flow.halted && session.state.score === score && session.state.phase !== 'over'; i++) step();
    },
    enter() {
      active = true;
      shell.sound.inside(true);
      setLampLevel(LAMPS);
      if (flow.idle) flow.begin('practice');
      controls.enabled = true;
    },
    leave() {
      active = false;
      controls.enabled = false;
      calling = 0;
      bubble.classList.remove('is-open');
      flow.stop();
    },
    step,
    draw,
    blocked(on) {
      controls.enabled = !on;
      flow.covered(on);
    },
    get state() {
      return session!.state;
    },
  };
}
