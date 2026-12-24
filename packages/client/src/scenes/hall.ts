import {
  createLocalSession,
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
  type Shuttle,
} from '@racket/shared';
import { Color, PerspectiveCamera, PMREMGenerator, Scene, type Texture, type WebGLRenderer, type WebGLRenderTarget } from 'three';
import { COURT_LENS, CourtCamera } from '../engine/courtCamera.ts';
import { buildHall } from '../hall/buildHall.ts';
import { cityTarget } from '../hall/cityWindow.ts';
import { createFeeder } from '../hall/feeder.ts';
import { createShuttleView } from '../hall/shuttleView.ts';
import { createMatchControls } from '../input/matchControls.ts';
import { createHallBar } from '../ui/hallBar.ts';
import { type Chibi, createChibi } from '../world/chibi/index.ts';
import type { Stroke } from '../world/chibi/swing.ts';
import { createNameTag, type NameTag } from '../world/nameTag.ts';
import { setLampLevel } from '../world/stage.ts';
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
  play(config: MatchConfig): void;
  readonly state: MatchState;
}

/** A player as drawn: the body, and the stroke it is in. */
interface Figure {
  readonly chibi: Chibi;
  readonly tag: NameTag;
  facing: number;
  /** The last hit, seen from the feet at that moment. */
  hit: { readonly tick: number; readonly at: Spot } | null;
  /** Where the racket will meet the shuttle, worked out again each tick. */
  meet: { readonly tick: number; readonly at: Spot } | null;
}

const LIGHT = { exposure: 1.02, bloom: 0.14 };
const LAMPS = 0.25;
/** A swing that meets nothing passes here after this time. */
const AIR = { ticks: 9, at: { x: -0.35, y: 2.25, z: 0.55 } };

/** The point of the world as seen from the feet of somebody who faces `facing`. */
function fromFeet(at: Spot, feet: Spot, facing: number): Spot {
  const [dx, dz] = [at.x - feet.x, at.z - feet.z];
  const [sin, cos] = [Math.sin(facing), Math.cos(facing)];
  return { x: dx * cos - dz * sin, y: at.y - feet.y, z: dx * sin + dz * cos };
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
  scene.add(hall.group, shuttleView.group, feeder.group);
  const pictures = [cityTarget(quality.name === 'high' ? 1536 : 1024), cityTarget(quality.name === 'high' ? 1536 : 1024)] as const;

  const controls = createMatchControls(stage, ui, keys, touch);
  const bar = createHallBar(ui, leave);

  let active = false;
  window.addEventListener('keydown', (event) => {
    if (event.code === 'Escape' && active && !shell.isBlocked) leave();
  });

  let session: MatchSession | null = null;
  let before: MatchState;
  let config: MatchConfig | null = null;
  let figures: Figure[] = [];
  /** Bodies are used again in every match. */
  const cast: { readonly chibi: Chibi; readonly tag: NameTag }[] = [];
  let renderer: WebGLRenderer | null = null;
  let taken: MoodId | null = null;
  let around: Texture | null = null;
  let time = 0;
  /** The seat of the person at this device. */
  let me = 0;
  let landing: { x: number; z: number } | null = null;

  const endOf = (state: MatchState, seat: number): End => state.score.ends[state.config.seats[seat]!.side];
  const toNet = (end: End) => (end === 1 ? Math.PI : 0);

  const people = () => {
    for (const f of cast) f.chibi.group.visible = false;
    figures = config!.seats.map((seat, i): Figure => {
      let actor = cast[i];
      if (!actor) {
        const chibi = createChibi(seat.look);
        chibi.setRacket(true);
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
      return { chibi, tag, facing: 0, hit: null, meet: null };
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
      }
      if (event.type === 'net') hall.net.hit(event.at.x, event.at.y, Math.hypot(before.shuttle.vx, before.shuttle.vz));
      if (event.type === 'feed') {
        feeder.shoot();
        shuttleView.jump();
      }
      if (event.type === 'feed' || event.type === 'hit' || event.type === 'serve') landing = predictFlight(state.shuttle).landing;
      if (event.type === 'floor') landing = null;
    }
  };

  const step = () => {
    if (!session) return;
    before = session.state;
    const input: MatchInput = shell.isBlocked ? NO_INPUT : controls.sample(endOf(before, me));
    session.input(me, input);
    const events = session.advance();
    const { state } = session;
    listen(events, state);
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
      chibi.group.position.set(x, 0, z);
      chibi.group.rotation.y = figure.facing;
      const ball = fromFeet(state.shuttle, { x, y, z }, figure.facing);
      chibi.lookTowards(Math.max(-0.9, Math.min(0.9, Math.atan2(ball.x, Math.max(0.3, ball.z)))));
      chibi.update({ speed: speed * 1.25, height: y, verticalSpeed: b.vy, grounded: b.grounded, turning: 0 }, dt, stroke);
    });

    const [a, b] = [before.shuttle, state.shuttle];
    const far = Math.hypot(a.x - b.x, a.z - b.z) > 2.5;
    const t = far ? 1 : alpha;
    const flying = { ...b, x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), z: mix(a.z, b.z, t) };
    const pace = Math.hypot(b.vx, b.vy, b.vz);
    shuttleView.update(flying, state.phase === 'rally' ? Math.min(1, Math.max(0, (pace - 14) / 26)) : 0, dt);
    const own = state.config.seats[me]!.side;
    const mine = landing && state.phase === 'rally' && state.last && state.last.side !== own && landing.z * endOf(state, me) > 0;
    shuttleView.aim(mine ? landing : null, time);
    hall.net.animate(dt);
    feeder.animate(time, dt);

    const body = state.bodies[me]!.move;
    camera.update(body.x, flying.y, body.z >= 0 ? 1 : -1, dt);
    lens.position.set(camera.position.x, camera.position.y, camera.position.z);
    lens.lookAt(camera.lookAt.x, camera.lookAt.y, camera.lookAt.z);
    lens.updateMatrixWorld();
    for (const f of figures) f.tag.update(lens, shell.viewport.height, f.chibi.top, 0, LIGHT.exposure);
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
    play(next) {
      config = next;
      me = Math.max(0, next.seats.findIndex((s) => s.control === 'human'));
      session = createLocalSession(next);
      before = session.state;
      people();
      figures.forEach((f, i) => (f.facing = toNet(endOf(before, i))));
      camera.snapTo(endOf(before, me));
      feeder.group.visible = next.practice === true;
      landing = null;
      shuttleView.jump();
      draw(1, 0);
    },
    enter() {
      active = true;
      setLampLevel(LAMPS);
      controls.enabled = true;
      bar.show();
    },
    leave() {
      active = false;
      controls.enabled = false;
      bar.hide();
    },
    step,
    draw,
    blocked(on) {
      controls.enabled = !on;
    },
    get state() {
      return session!.state;
    },
  };
}
