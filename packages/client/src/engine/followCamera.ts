import type { Collider } from '@racket/shared';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** A solid tall enough to hide the player. */
export interface Blocker {
  readonly solid: Collider;
  readonly height: number;
}

const DISTANCE = 13.5;
/** With a wall closer than this the camera goes into it: walls are only drawn from outside. */
const CLOSEST = 4;
/** Below zero the camera sinks to the ground and looks up at the sky and the towers. */
const MIN_PITCH = -0.25;
const MAX_PITCH = 1.15;
const LOOK_HEIGHT = 1.8;
/** Space kept between the camera and a wall. */
const WALL_GAP = 0.6;

/**
 * A critically damped spring that follows a target moving in a straight line during the step.
 * The motion is solved exactly, so the result does not depend on the frame rate.
 */
class Spring {
  value: number;
  #velocity = 0;
  #target: number;

  constructor(value: number) {
    this.value = value;
    this.#target = value;
  }

  follow(target: number, stiffness: number, dt: number): number {
    if (dt <= 0) return this.value;
    const targetSpeed = (target - this.#target) / dt;
    const lag = (-2 * targetSpeed) / stiffness;
    const offset = this.value - this.#target - lag;
    const push = this.#velocity - targetSpeed + stiffness * offset;
    const fade = Math.exp(-stiffness * dt);
    this.value = target + lag + (offset + push * dt) * fade;
    this.#velocity = targetSpeed + (push - stiffness * (offset + push * dt)) * fade;
    this.#target = target;
    return this.value;
  }

  jumpTo(value: number): void {
    this.value = value;
    this.#target = value;
    this.#velocity = 0;
  }
}

/** Share of the way from a to b (0..1) at which the line enters a solid grown by `grow`. 1 when clear. */
function entry(ax: number, az: number, bx: number, bz: number, c: Collider, grow: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  if (c.kind === 'circle') {
    const r = c.r + grow;
    const fx = ax - c.x;
    const fz = az - c.z;
    const a = dx * dx + dz * dz;
    const b = fx * dx + fz * dz;
    const q = b * b - a * (fx * fx + fz * fz - r * r);
    if (a === 0 || q <= 0) return 1;
    const t = (-b - Math.sqrt(q)) / a;
    if (t >= 0) return Math.min(t, 1);
    return (-b + Math.sqrt(q)) / a > 0 ? 0 : 1;
  }
  let enter = 0;
  let leave = 1;
  for (const [from, d, min, max] of [
    [ax, dx, c.minX - grow, c.maxX + grow],
    [az, dz, c.minZ - grow, c.maxZ + grow],
  ] as const) {
    if (d === 0) {
      if (from <= min || from >= max) return 1;
      continue;
    }
    const t1 = (min - from) / d;
    const t2 = (max - from) / d;
    enter = Math.max(enter, Math.min(t1, t2));
    leave = Math.min(leave, Math.max(t1, t2));
  }
  return enter < leave ? enter : 1;
}

/** Orbits the player smoothly and moves closer instead of going through buildings. */
export class FollowCamera {
  readonly position: Vec3 = { x: 0, y: 0, z: 0 };
  readonly lookAt: Vec3 = { x: 0, y: 0, z: 0 };

  readonly #blockers: readonly Blocker[];
  readonly #x = new Spring(0);
  readonly #y = new Spring(0);
  readonly #z = new Spring(0);
  readonly #yaw = new Spring(0);
  readonly #pitch = new Spring(0.34);
  readonly #distance = new Spring(DISTANCE);
  #wantedYaw = 0;
  #wantedPitch = 0.34;
  #dragging = false;
  #draggedX = 0;
  #spin = 0;

  constructor(blockers: readonly Blocker[] = []) {
    this.#blockers = blockers;
  }

  /** The direction the player sees, for turning screen input into world input. */
  get yaw(): number {
    return this.#yaw.value;
  }

  /** Turns the camera by a pointer movement in pixels. */
  drag(dx: number, dy: number): void {
    this.#dragging = true;
    this.#draggedX += dx * 0.0055;
    this.#wantedYaw -= dx * 0.0055;
    this.#wantedPitch = Math.min(Math.max(this.#wantedPitch + dy * 0.004, MIN_PITCH), MAX_PITCH);
  }

  /** Lets go: the view glides on briefly. */
  dragEnd(): void {
    this.#dragging = false;
  }

  /** Moves to a new place at once, without gliding there. */
  snapTo(player: Vec3, yaw = this.#wantedYaw): void {
    this.#wantedYaw = yaw;
    this.#spin = 0;
    this.#yaw.jumpTo(yaw);
    this.#pitch.jumpTo(this.#wantedPitch);
    this.#x.jumpTo(player.x);
    this.#y.jumpTo(player.y);
    this.#z.jumpTo(player.z);
    this.#distance.jumpTo(this.#roomBehind(player));
    this.#place();
  }

  /**
   * The direction, as near as possible to the present one, from which `distance` metres in front of
   * the player are free of everything solid.
   */
  clearYaw(player: Vec3, solids: readonly Collider[], distance: number): number {
    let best = this.yaw;
    let most = -1;
    for (let i = 0; i < 32; i++) {
      const yaw = this.yaw + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI) / 16;
      const [x, z] = [player.x + Math.sin(yaw) * distance, player.z + Math.cos(yaw) * distance];
      const free = solids.reduce((share, solid) => Math.min(share, entry(player.x, player.z, x, z, solid, 0.45)), 1);
      if (free === 1) return yaw;
      if (free <= most) continue;
      best = yaw;
      most = free;
    }
    return best;
  }

  update(player: Vec3, dt: number): void {
    if (dt <= 0) return;
    if (this.#dragging) {
      const blend = 1 - Math.exp(-25 * dt);
      this.#spin += (-this.#draggedX / dt - this.#spin) * blend;
    } else {
      this.#wantedYaw += (this.#spin / 7) * (1 - Math.exp(-7 * dt));
      this.#spin *= Math.exp(-7 * dt);
    }
    this.#draggedX = 0;

    this.#yaw.follow(this.#wantedYaw, 28, dt);
    this.#pitch.follow(this.#wantedPitch, 22, dt);
    this.#x.follow(player.x, 15, dt);
    this.#y.follow(player.y, 9, dt);
    this.#z.follow(player.z, 15, dt);

    const room = this.#roomBehind(player);
    // Quick to get out of a wall, slow to move back.
    this.#distance.follow(room, room < this.#distance.value ? 26 : 5, dt);
    this.#place();
  }

  /** 0..1: how far the camera is inside a wall. Buildings open up in front of the player then. */
  inside = 0;

  #toWall = Infinity;

  #height(): number {
    return 3 + this.#pitch.value * 8;
  }

  /** How far back the camera can go before it meets a building. */
  #roomBehind(player: Vec3): number {
    const endX = player.x + Math.sin(this.#yaw.value) * DISTANCE;
    const endZ = player.z + Math.cos(this.#yaw.value) * DISTANCE;
    let share = 1;
    for (const { solid, height } of this.#blockers) {
      if (this.#height() > height + 1) continue;
      share = Math.min(share, entry(player.x, player.z, endX, endZ, solid, WALL_GAP));
    }
    this.#toWall = share < 1 ? share * DISTANCE : Infinity;
    return Math.max(CLOSEST, share * DISTANCE);
  }

  #place(): void {
    const back = this.#distance.value;
    this.inside = Math.min(1, Math.max(0, (back - this.#toWall) * 2));
    this.position.x = this.#x.value + Math.sin(this.#yaw.value) * back;
    // With a wall close behind, come down over the shoulder and look ahead instead of straight down.
    const closeness = 1 - back / DISTANCE;
    const above = this.#height() - LOOK_HEIGHT;
    this.position.y = this.#y.value + LOOK_HEIGHT + above * (1 - 0.55 * closeness * closeness);
    this.position.z = this.#z.value + Math.cos(this.#yaw.value) * back;
    const ahead = 2.6 * closeness * closeness; // the player stays in the picture
    this.lookAt.x = this.#x.value - Math.sin(this.#yaw.value) * ahead;
    this.lookAt.y = this.#y.value + LOOK_HEIGHT + Math.max(0, -this.#pitch.value) * 6;
    this.lookAt.z = this.#z.value - Math.cos(this.#yaw.value) * ahead;
  }
}
