import { CAMPUS, type Pose, STEP_CLOCK, type Step } from '@racket/shared';
import { mix, mixAngle } from '../scenes/mix.ts';

/** Others are shown this long ago, so that the next position is already here when it is needed. */
const BEHIND_MS = 250;
/** Positions come this often while somebody moves. */
const STEP_MS = 100;
/** Without news people go on as before for a moment, and then slow down. */
const GO_ON_MS = 100;
const SLOW_DOWN_MS = 150;
/** After more than this nobody runs there: they are just there. */
const GAP_MS = 1000;
const GAP_METRES = 8;
/** The clock is set anew if it is this far off. Otherwise it only runs a little faster or slower. */
const CLOCK_JUMP_MS = 250;
const CLOCK_RATE = 0.08;
/** The best of this many arrivals tells how long the way is. */
const ARRIVALS = 30;
/** How fast a wrong guess is made good, in milliseconds. */
const CORRECT_MS = 120;
/** But never faster than this, in metres per millisecond: after a pause people hurry, they do not leap. */
const CORRECT_SPEED = 0.012;
const KEPT = 16;
const { gravity, jumpSpeed } = CAMPUS.player;
const G = gravity / 1e6;

interface Mark {
  readonly pose: Pose;
  /** On the clock of whoever moves, without starting again. */
  readonly time: number;
  readonly rest: boolean;
}

export interface Shown {
  x: number;
  y: number;
  z: number;
  facing: number;
  /** Metres per second. */
  speed: number;
  verticalSpeed: number;
  grounded: boolean;
  /** Radians per second. */
  turning: number;
}

/** Makes one smooth movement out of the positions of another player, however unevenly they arrive. */
export class Glide {
  #marks: Mark[];
  /** Own clock minus theirs, including the shortest way here. Null until something arrives. */
  #offset: number | null = null;
  #offsets: number[] = [];
  #askedAt = -Infinity;
  /** Their time that was shown last. */
  #time = -Infinity;
  /** What is shown minus what the positions say. Fades away. */
  #aside = { x: 0, z: 0 };
  /** The last picture was a guess from here, which newer positions may prove wrong. */
  #guess: Mark | null = null;
  /** Direction of the last movement. */
  #course = 0;
  readonly #shown: Shown;

  constructor(pose: Pose) {
    this.#marks = [{ pose, time: -Infinity, rest: true }];
    this.#shown = { ...pose, speed: 0, verticalSpeed: 0, turning: 0 };
  }

  /** The same person on a new line: goes over to where they are now, and forgets their old clock. */
  meet(pose: Pose): void {
    const { x, z } = this.#shown;
    this.#marks = [{ pose, time: -Infinity, rest: true }];
    this.#offset = null;
    this.#offsets = [];
    this.#guess = null;
    const near = Math.hypot(x - pose.x, z - pose.z) <= GAP_METRES;
    this.#aside.x = near ? x - pose.x : 0;
    this.#aside.z = near ? z - pose.z : 0;
  }

  /** News that arrived at `now`, in milliseconds. */
  add({ pose, time: short, rest }: Step, now: number): void {
    let last = this.#marks.at(-1)!;
    let time = this.#fullTime(short, now);
    if (time <= last.time) {
      if (last.time - time < GAP_MS) time = last.time + 1;
      else {
        // Their clock stood still for a while, as on a sleeping computer.
        last = { ...last, time: -Infinity, rest: true };
        this.#marks = [last];
        this.#time = -Infinity;
      }
    }
    if (Math.hypot(pose.x - last.pose.x, pose.z - last.pose.z) > GAP_METRES || (!last.rest && time - last.time > GAP_MS)) {
      this.#marks = [{ pose, time, rest }];
      this.#aside.x = this.#aside.z = 0;
      this.#guess = null;
      return;
    }
    // The walk began just now, not when the last one ended.
    if (last.rest && time - last.time > STEP_MS) this.#marks.push({ ...last, time: time - STEP_MS });
    this.#marks.push({ pose, time, rest });
    if (this.#marks.length > KEPT) this.#marks.splice(0, this.#marks.length - KEPT);
  }

  /** Where to draw the person at `now`. Always the same object. */
  at(now: number): Shown {
    const shown = this.#shown;
    const dt = Math.max(0, now - this.#askedAt);
    this.#askedAt = now;
    const { x, z, facing } = shown;
    const ahead = (shown.speed * dt) / 1000;
    this.#correctClock(dt);
    const time = (this.#time = Math.max(this.#time, now - (this.#offset ?? 0) - BEHIND_MS));

    const marks = this.#marks;
    while (marks.length > 2 && marks[2]!.time <= time) marks.shift(); // one more than needed, for jumps
    const next = marks.findIndex((mark) => mark.time > time);
    if (next > 0) this.#between(marks[next - 1]!, marks[next]!, time);
    else if (next === 0) this.#rest(marks[0]!.pose);
    else this.#beyond(time);

    const last = marks.at(-1)!;
    if (this.#guess && this.#guess !== last) {
      // Goes on from where the guess ended.
      this.#guess = null;
      const fresh = dt < CORRECT_MS;
      this.#aside.x = fresh ? x + Math.sin(this.#course) * ahead - shown.x : 0;
      this.#aside.z = fresh ? z + Math.cos(this.#course) * ahead - shown.z : 0;
      if (Math.hypot(this.#aside.x, this.#aside.z) > GAP_METRES) this.#aside.x = this.#aside.z = 0;
    } else {
      const off = Math.hypot(this.#aside.x, this.#aside.z);
      const left = Number.isFinite(dt) && off > 0 ? Math.max(Math.exp(-dt / CORRECT_MS), 1 - (CORRECT_SPEED * dt) / off) : 0;
      this.#aside.x *= left;
      this.#aside.z *= left;
    }
    if (next === -1) this.#guess = last;
    shown.x += this.#aside.x;
    shown.z += this.#aside.z;
    shown.facing = mixAngle(0, shown.facing, 1);
    shown.turning = dt > 0 && dt < GAP_MS ? ((mixAngle(facing, shown.facing, 1) - facing) / dt) * 1000 : 0;
    return shown;
  }

  #fullTime(short: number, now: number): number {
    if (this.#offset === null) {
      this.#offset = now - short;
      this.#time = -Infinity; // until now it was one's own clock
      this.#offsets = [this.#offset];
      return short;
    }
    // The clock on the way starts again every 65 s. The nearest time is meant.
    const expected = now - this.#offset;
    const time = expected + ((((short - expected) % STEP_CLOCK) + STEP_CLOCK * 1.5) % STEP_CLOCK) - STEP_CLOCK / 2;
    const offset = now - time;
    if (offset - this.#offset > GAP_MS) {
      this.#offset = offset;
      this.#offsets = [];
      this.#time = Math.min(this.#time, this.#marks.at(-1)!.time);
    } else if (this.#offset - offset > CLOCK_JUMP_MS) this.#offset = offset;
    this.#offsets.push(offset);
    if (this.#offsets.length > ARRIVALS) this.#offsets.shift();
    return time;
  }

  #correctClock(dt: number): void {
    if (this.#offset === null || !Number.isFinite(dt)) return;
    const most = dt * CLOCK_RATE;
    this.#offset += Math.min(most, Math.max(-most, Math.min(...this.#offsets) - this.#offset));
  }

  #rest(pose: Pose): void {
    const shown = this.#shown;
    shown.x = pose.x;
    shown.y = pose.y;
    shown.z = pose.z;
    shown.facing = pose.facing;
    shown.grounded = pose.grounded;
    shown.speed = shown.verticalSpeed = 0;
  }

  #between(a: Mark, b: Mark, time: number): void {
    const shown = this.#shown;
    const length = b.time - a.time;
    const t = Number.isFinite(length) ? (time - a.time) / length : 1;
    const dx = b.pose.x - a.pose.x;
    const dz = b.pose.z - a.pose.z;
    const distance = Math.hypot(dx, dz);
    if (distance > 0.01) this.#course = Math.atan2(dx, dz);
    shown.x = mix(a.pose.x, b.pose.x, t);
    shown.z = mix(a.pose.z, b.pose.z, t);
    shown.facing = mixAngle(a.pose.facing, b.pose.facing, t);
    shown.speed = Number.isFinite(length) ? (distance / length) * 1000 : 0;
    this.#fly(a, b, time);
  }

  /** The newest position is already past. */
  #beyond(time: number): void {
    const last = this.#marks.at(-1)!;
    const old = this.#marks.at(-2);
    this.#rest(last.pose);
    if (last.rest || !old) return;
    const shown = this.#shown;
    const length = last.time - old.time;
    const past = time - last.time;
    const slow = Math.min(Math.max(0, past - GO_ON_MS), SLOW_DOWN_MS);
    const reach = (Math.min(past, GO_ON_MS) + slow - slow ** 2 / (2 * SLOW_DOWN_MS)) / length;
    const vx = last.pose.x - old.pose.x;
    const vz = last.pose.z - old.pose.z;
    shown.x += vx * reach;
    shown.z += vz * reach;
    shown.speed = ((Math.hypot(vx, vz) / length) * 1000 * (SLOW_DOWN_MS - slow)) / SLOW_DOWN_MS;
    if (!last.pose.grounded) this.#fall(last.pose.y, this.#speedAt(last), past);
  }

  /** Jumps are drawn as the curve they are, not as lines between positions. */
  #fly(a: Mark, b: Mark, time: number): void {
    if (a.pose.grounded && b.pose.grounded) this.#fall(0, 0, 0);
    else if (!a.pose.grounded) this.#fall(a.pose.y, this.#speedAt(a), time - a.time);
    else {
      // The jump began somewhere between the two.
      const up = this.#speedAt(b);
      const start = Math.sqrt(up ** 2 + 2 * G * b.pose.y);
      const past = time - (b.time - (start - up) / G);
      if (past > 0) this.#fall(0, start, past);
      else this.#fall(0, 0, 0);
    }
  }

  /** Metres per millisecond upwards, worked out from the next or the last height. */
  #speedAt(mark: Mark): number {
    const i = this.#marks.indexOf(mark);
    const next = this.#marks[i + 1];
    if (next && !next.pose.grounded) return (next.pose.y - mark.pose.y) / (next.time - mark.time) + (G * (next.time - mark.time)) / 2;
    const old = this.#marks[i - 1];
    if (old && !old.pose.grounded) return (mark.pose.y - old.pose.y) / (mark.time - old.time) - (G * (mark.time - old.time)) / 2;
    return Math.sqrt(Math.max(0, (jumpSpeed / 1000) ** 2 - 2 * G * mark.pose.y));
  }

  #fall(height: number, speed: number, ms: number): void {
    const shown = this.#shown;
    shown.y = Math.max(0, height + speed * ms - (G * ms ** 2) / 2);
    shown.grounded = shown.y === 0;
    shown.verticalSpeed = shown.grounded ? 0 : (speed - G * ms) * 1000;
  }
}
