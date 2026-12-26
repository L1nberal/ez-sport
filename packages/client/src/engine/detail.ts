import type { Quality } from './quality.ts';

/** What changes with the level. None of it needs a new shader, so a change is cheap. */
export interface Detail {
  readonly pixelRatio: number;
  /** Width of the picture in the river. 0: the water works it out more simply. */
  readonly mirror: number;
  /** Half the grass and flowers, simpler street furniture, no far row of houses. */
  readonly sparse: boolean;
  /** The shadows are drawn again every so many frames. */
  readonly shadowEvery: number;
  /** Simple shapes, half the traffic, and only the player casts a real shadow. */
  readonly plain: boolean;
  /** How many other players are drawn. */
  readonly people: number;
}

const steps = (first: Detail, ...changes: Partial<Detail>[]): readonly Detail[] =>
  changes.reduce<Detail[]>((all, change) => [...all, { ...all.at(-1)!, ...change }], [first]);

/** From everything to the least, for each preset. */
export const DETAIL_LEVELS: Record<Quality['name'], readonly Detail[]> = {
  phone: steps(
    { pixelRatio: 1.5, mirror: 0, sparse: false, shadowEvery: 1, plain: false, people: 14 },
    { pixelRatio: 1.25 },
    { sparse: true },
    { pixelRatio: 1, shadowEvery: 2 },
    { pixelRatio: 0.85, plain: true, people: 8 },
  ),
  high: steps(
    { pixelRatio: 2, mirror: 1024, sparse: false, shadowEvery: 1, plain: false, people: 24 },
    { mirror: 512 },
    { pixelRatio: 1.25 },
    { mirror: 0 },
    { sparse: true },
    { pixelRatio: 1, shadowEvery: 2 },
    { pixelRatio: 0.85, plain: true, people: 8 },
  ),
};

/** The levels that make a difference on this screen: one with few pixels cannot save any by asking for 1.25. */
export function detailLevels(name: Quality['name'], screenRatio: number): readonly Detail[] {
  const levels = DETAIL_LEVELS[name].map((d) => ({ ...d, pixelRatio: Math.min(d.pixelRatio, screenRatio) }));
  return levels.filter((d, i) => i === 0 || JSON.stringify(d) !== JSON.stringify(levels[i - 1]));
}

const SLOW_MS = 24;
const FAST_MS = 17.5;
/** Frames are judged by the median of this much time. */
const WINDOW_MS = 2000;
const FAST_FOR_MS = 20_000;
/** Longer ones are pauses, not frames. */
const PAUSE_MS = 250;
const SETTLE_MS = 3000;
/** How long a level that was too slow is left alone. Doubles each time it is too slow again. */
const REST_MS = 5 * 60_000;
/** Two steps down that improve less than this were for nothing. */
const WORTH = 0.9;

/** Chooses the level of detail from the time each frame takes. Level 0 has everything. */
export class DetailControl {
  readonly #levels: number;
  #level = 0;
  #now = 0;
  #settleUntil = SETTLE_MS;
  #window: number[] = [];
  #sum = 0;
  #fastSince: number | null = null;
  /** For each level: not before this time, and how long the next rest is. */
  readonly #rest: { until: number; next: number }[];
  /** Medians before the steps down that were made in a row. */
  #descent: number[] = [];
  /** Detail does not make this device faster, so it is left alone until then. */
  #helpless = { until: 0, next: REST_MS };

  constructor(levels: number) {
    this.#levels = levels;
    this.#rest = Array.from({ length: levels }, () => ({ until: 0, next: REST_MS }));
  }

  get level(): number {
    return this.#level;
  }

  /** After loading, a pause or lost graphics: the first frames say nothing. The level stays. */
  reset(): void {
    this.#settleUntil = this.#now + SETTLE_MS;
    this.#clear();
    this.#descent = [];
  }

  /** Call with the length of each frame. True if the level has changed. */
  frame(ms: number): boolean {
    if (ms > PAUSE_MS) return false;
    this.#now += ms;
    if (this.#now < this.#settleUntil) return false;
    this.#window.push(ms);
    this.#sum += ms;
    if (this.#sum < WINDOW_MS) return false;
    const median = [...this.#window].sort((a, b) => a - b)[this.#window.length >> 1]!;
    this.#window = [];
    this.#sum = 0;
    return this.#judge(median);
  }

  #judge(median: number): boolean {
    if (median > SLOW_MS) {
      this.#fastSince = null;
      const [first] = this.#descent.slice(-2);
      if (this.#descent.length >= 2 && median > first! * WORTH) {
        // Something else sets the pace, such as a 30 Hz screen or a power-saving mode.
        this.#helpless = { until: this.#now + this.#helpless.next, next: this.#helpless.next * 2 };
        return this.#go(this.#level - 2, []);
      }
      if (this.#now < this.#helpless.until || this.#level === this.#levels - 1) return false;
      const rest = this.#rest[this.#level]!;
      rest.until = this.#now + rest.next;
      rest.next *= 2;
      return this.#go(this.#level + 1, [...this.#descent, median]);
    }
    this.#descent = [];
    if (median >= FAST_MS || this.#level === 0) {
      this.#fastSince = null;
      return false;
    }
    this.#fastSince ??= this.#now - WINDOW_MS;
    if (this.#now - this.#fastSince < FAST_FOR_MS || this.#now < this.#rest[this.#level - 1]!.until) return false;
    return this.#go(this.#level - 1, []);
  }

  #go(level: number, descent: number[]): boolean {
    this.#level = level;
    this.#clear();
    this.#descent = descent;
    return true;
  }

  #clear(): void {
    this.#window = [];
    this.#sum = 0;
    this.#fastSince = null;
  }
}
