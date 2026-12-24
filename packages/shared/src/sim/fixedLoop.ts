/** Length of one simulation step in seconds. Client and server share it. */
export const TICK = 1 / 60;

/** A longer frame than this is cut short, so a paused tab never replays lost time. */
const MAX_FRAME = 0.1;

/** Turns uneven display frames into even simulation steps. The caller supplies the time. */
export class FixedLoop {
  #last: number | null = null;
  #pending = 0;

  /** Runs `step` once per due tick. Returns how far the display is into the next tick, in [0, 1). */
  advance(nowMs: number, step: () => void): number {
    const elapsed = this.#last === null ? 0 : Math.max(0, (nowMs - this.#last) / 1000);
    this.#last = nowMs;
    this.#pending = Math.min(this.#pending + elapsed, MAX_FRAME);
    while (this.#pending >= TICK) {
      this.#pending -= TICK;
      step();
    }
    return this.#pending / TICK;
  }

  /** Forgets the past. Call after a pause. */
  reset(): void {
    this.#last = null;
    this.#pending = 0;
  }
}
