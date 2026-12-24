import { cleanMove, type MoveInput, type PlayerState } from './movement.ts';
import type { NavGrid, Point } from './pathfinding.ts';

/** `arrived`, `cancelled` and `blocked` are reported once, on the tick the run ends. */
export type AutoRunStatus = 'idle' | 'running' | 'arrived' | 'cancelled' | 'blocked';

export interface AutoRunOutput {
  readonly moveX: number;
  readonly moveZ: number;
  readonly status: AutoRunStatus;
}

const ARRIVE_DISTANCE = 0.15;
const WAYPOINT_DISTANCE = 0.25;
/** The run eases to a stop over this distance. */
const SLOW_DISTANCE = 1;
const SLOWEST = 0.25;
/** Give up after this long without getting closer. */
const STUCK_SECONDS = 1.5;
const PROGRESS = 0.05;
const MAX_SECONDS = 20;

const distance = (a: Point, b: Point) => Math.sqrt((a.x - b.x) ** 2 + (a.z - b.z) ** 2);
const stop = (status: AutoRunStatus): AutoRunOutput => ({ moveX: 0, moveZ: 0, status });

/**
 * Runs the player to a chosen place. Works only in world directions, so the camera cannot affect it,
 * and any manual input takes control back at once.
 */
export class AutoRun {
  readonly #nav: NavGrid;
  #path: Point[] = [];
  #active = false;
  #elapsed = 0;
  #sinceProgress = 0;
  #closest = Infinity;

  constructor(nav: NavGrid) {
    this.#nav = nav;
  }

  get active(): boolean {
    return this.#active;
  }

  /** Points still ahead, ending at the destination. */
  get path(): readonly Point[] {
    return this.#path;
  }

  /** Sets off, replacing any earlier run. The destination is the last point of `path`. */
  start(target: Point, from: Point): void {
    this.#path = this.#nav.findPath(from, target);
    this.#active = true;
    this.#elapsed = 0;
    this.#sinceProgress = 0;
    this.#closest = Infinity;
  }

  /** Stops without reporting anything. */
  cancel(): void {
    this.#active = false;
    this.#path = [];
  }

  /** Call once per tick with what the player is pressing. */
  update(player: Pick<PlayerState, 'x' | 'z'>, manual: MoveInput, dt: number): AutoRunOutput {
    if (!this.#active) return stop('idle');
    if (manual.jump || cleanMove(manual).length > 0.01) return this.#end('cancelled');

    while (this.#path.length > 1 && distance(player, this.#path[0]!) < WAYPOINT_DISTANCE) this.#path.shift();
    const next = this.#path[0];
    if (!next) return this.#end('blocked');

    const toNext = distance(player, next);
    const last = this.#path.length === 1;
    if (last && toNext < ARRIVE_DISTANCE) return this.#end('arrived');

    let remaining = toNext;
    for (let i = 1; i < this.#path.length; i++) remaining += distance(this.#path[i - 1]!, this.#path[i]!);
    this.#elapsed += dt;
    this.#sinceProgress += dt;
    if (remaining < this.#closest - PROGRESS) {
      this.#closest = remaining;
      this.#sinceProgress = 0;
    }
    if (this.#sinceProgress >= STUCK_SECONDS || this.#elapsed >= MAX_SECONDS) return this.#end('blocked');

    const effort = last ? Math.min(1, Math.max(SLOWEST, toNext / SLOW_DISTANCE)) : 1;
    return {
      moveX: ((next.x - player.x) / toNext) * effort,
      moveZ: ((next.z - player.z) / toNext) * effort,
      status: 'running',
    };
  }

  #end(status: AutoRunStatus): AutoRunOutput {
    this.cancel();
    return stop(status);
  }
}
