import type { Joint } from './skeleton.ts';

/** What the character is doing right now. */
export interface ChibiMotion {
  /** Ground speed in metres per second. */
  readonly speed: number;
  /** Height above the ground. */
  readonly height: number;
  readonly verticalSpeed: number;
  readonly grounded: boolean;
  /** Radians per second, positive to the left. */
  readonly turning: number;
}

type Turn = readonly [x: number, y: number, z: number];
export interface Pose {
  /** Turns of the bones, in radians. Bones that are missing rest. */
  readonly turns: Readonly<Partial<Record<Joint, Turn>>>;
  /** Height of the whole body and how far the hips are from their resting place. */
  readonly lift: number;
  readonly hips: readonly [x: number, y: number];
  /** 1 normal, below 1 squashed, above 1 stretched. */
  readonly tall: number;
}

/** Everything that has to be remembered between frames. */
export interface MotionState {
  clock: number;
  stride: number;
  run: number;
  air: number;
  lean: number;
  rise: number;
  /** Seconds since the last landing and since the last jump. */
  landed: number;
  jumped: number;
  grounded: boolean;
  /** Where the character should look, how far the head has turned and how much something has its attention. */
  look: number;
  head: number;
  attention: number;
  /** Hair and hat lag behind: angle and speed, forwards and sideways. */
  nod: number;
  nodSpeed: number;
  sway: number;
  swaySpeed: number;
}

/** `seed` keeps characters out of step with each other. */
export function createMotion(seed = 0): MotionState {
  return {
    clock: seed * 3.7, stride: 0, run: 0, air: 0, lean: 0, rise: 0, landed: 9, jumped: 9, grounded: true,
    look: 0, head: 0, attention: 0, nod: 0, nodSpeed: 0, sway: 0, swaySpeed: 0,
  };
}

const FULL_SPEED = 9.2;
const LAND_TIME = 0.4;
const JUMP_TIME = 0.22;
/** The state always moves on in steps of this length, so the frame rate makes no difference. */
const STEP = 1 / 240;

const THIGH = 0.25;
const SHIN = 0.17;
/** From the ankle down to the sole, back to the heel and forward to the toes. */
const SOLE = 0.19;
const HEEL = -0.13;
const TOES = 0.25;
const LEG = THIGH + SHIN + SOLE;

const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));
/** Share of the way to move in `dt` so that a change takes about `time` seconds. */
const ease = (dt: number, time: number) => 1 - Math.exp((-3 * dt) / time);
/** Rises and falls once while t goes from 0 to 1, a little faster on the way up. */
const bump = (t: number) => (t >= 1 ? 0 : Math.sin(Math.PI * t ** 0.75) ** 2);

function advance(s: MotionState, motion: ChibiMotion, dt: number): void {
  const pace = Math.min(motion.speed / FULL_SPEED, 1);
  s.clock += dt;
  s.landed += dt;
  s.jumped += dt;
  s.run += (pace - s.run) * ease(dt, 0.21);
  s.air += ((motion.grounded ? 0 : 1) - s.air) * ease(dt, 0.2);
  s.lean += (clamp(motion.turning / 8, 1) * pace - s.lean) * ease(dt, 0.2);
  s.rise += (clamp(motion.verticalSpeed / 9.8, 1) - s.rise) * ease(dt, 0.12);
  s.stride += motion.speed * dt * 1.55; // feet keep up with the ground
  s.head += (s.look - s.head) * ease(dt, 0.5);
  s.attention += ((s.look === 0 ? 0 : 1) - s.attention) * ease(dt, 0.6);
  const beat = Math.sin(s.stride * 2) * 0.16 * s.run * (1 - s.air);
  s.nodSpeed += ((-s.run * 0.34 - s.rise * 0.5 + beat - s.nod) * 150 - s.nodSpeed * 13) * dt;
  s.nod += s.nodSpeed * dt;
  s.swaySpeed += ((-s.lean * 0.45 + Math.sin(s.stride) * 0.1 * s.run + Math.sin(s.clock * 1.7) * 0.02 - s.sway) * 150 - s.swaySpeed * 13) * dt;
  s.sway += s.swaySpeed * dt;
}

/** Moves `state` on by `dt` seconds and gives the pose at that moment. */
export function pose(state: MotionState, motion: ChibiMotion, dt: number): Pose {
  if (motion.grounded !== state.grounded) {
    if (motion.grounded) state.landed = 0;
    else state.jumped = 0;
    state.grounded = motion.grounded;
  }
  const steps = dt > 0 ? Math.max(1, Math.round(dt / STEP)) : 0;
  for (let i = 0; i < steps; i++) advance(state, motion, dt / steps);

  const { clock, run, air, lean, rise } = state;
  const ground = 1 - air;
  const stepping = run * ground;
  const still = (1 - run) * ground;
  const swing = Math.sin(state.stride);
  const breath = Math.sin(clock * 2.3) * still;
  // Knees give way on landing, and for a moment while pushing off.
  const landing = bump(state.landed / LAND_TIME);
  const push = bump(state.jumped / JUMP_TIME);
  const crouch = landing * 0.7 + push * 0.4 + stepping * 0.1;

  // Standing: the weight moves from one leg to the other.
  const shift = Math.sin(clock * 0.75) * 0.045 * still;
  const slant = shift / LEG;

  const turns: Partial<Record<Joint, Turn>> = {};
  let depth = LEG;
  for (const side of [-1, 1] as const) {
    const s = -side * swing; // +1: this leg is in front
    const forward = -side * Math.cos(state.stride); // > 0 while it swings forward
    const swingUp = ((1 + forward) / 2) ** 2;
    const tuck = side < 0 ? 1 : 0.35;
    const thigh = -(s * 0.95 + 0.16) * stepping - air * (tuck * 1.15 - 0.45) - crouch * 0.75;
    const knee = (0.12 + swingUp * 1.35) * stepping + air * (0.5 + tuck * 0.7) + crouch * 1.45;
    const flat = 1 - stepping * swingUp * 0.75;
    const ankle = -(thigh + knee) * flat * ground + air * 0.35;
    const foot = thigh + knee + ankle;
    const reach = THIGH * Math.cos(thigh) + SHIN * Math.cos(thigh + knee) + SOLE * Math.cos(foot) + Math.max(HEEL * Math.sin(foot), TOES * Math.sin(foot));
    depth = side < 0 ? reach : Math.max(depth, reach);
    const [leg, low, ankleJoint] = side < 0 ? (['legL', 'kneeL', 'footL'] as const) : (['legR', 'kneeR', 'footR'] as const);
    turns[leg] = [thigh, 0, -slant];
    turns[low] = [knee, 0, 0];
    turns[ankleJoint] = [ankle, 0, slant];

    const opposite = -s; // arms swing against the legs
    const [arm, elbow] = side < 0 ? (['armL', 'elbowL'] as const) : (['armR', 'elbowR'] as const);
    const spread = 0.2 + breath * 0.035 + run * 0.12 + air * 1.0 + landing * 0.3;
    turns[arm] = [-opposite * 0.95 * stepping + run * 0.12 - air * 0.35, 0, side * spread];
    turns[elbow] = [-(0.22 + stepping * (1.05 + opposite * 0.3) + air * 0.5), 0, 0];
  }

  const glance = Math.sin(clock * 0.41) * Math.sin(clock * 0.23) * 0.55 * still * (1 - state.attention);
  const bend = run * 0.13 * ground + crouch * 0.22 + air * 0.05;
  turns.hips = [0, swing * 0.14 * stepping, slant * 0.4];
  turns.chest = [bend, -swing * 0.3 * stepping, -slant * 0.9 - lean * 0.06];
  turns.head = [
    -bend * 0.75 + breath * 0.02 - rise * 0.12 + landing * 0.1,
    state.head + glance + swing * 0.14 * stepping,
    Math.sin(clock * 0.9) * 0.03 * (1 - run) + slant * 0.4 - lean * 0.08,
  ];
  turns.hair = [clamp(state.nod, 0.9), 0, clamp(state.sway, 0.6)];
  turns.root = [0, 0, lean * 0.2];

  // The lower foot stands on the ground, and at full stretch the body floats for a moment.
  const planted = (depth - LEG) * ground;
  const float = swing * swing * 0.09 * stepping;
  const tall = 1 - landing * 0.07 - push * 0.03 + Math.abs(rise) * air * 0.05;
  return { turns, lift: motion.height + float, hips: [shift, planted + breath * 0.006], tall };
}
