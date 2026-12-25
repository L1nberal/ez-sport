/** What one visitor may ask of the server. */
export const LIMITS = {
  /** Players in one channel. */
  channel: 40,
  /** Lines in all, and from one address: schools and mobile networks share one. */
  lines: 200,
  linesPerAddress: 40,
  messageBytes: 1024,
  /** Messages a second, and how many may come at once after a pause. */
  messagesPerSecond: 30,
  messagesAtOnce: 60,
  helloMs: 5000,
  pingMs: 20_000,
  /** Waiting to be sent: beyond this a slow reader misses positions, and is dropped. */
  slowBytes: 256 * 1024,
  deadBytes: 1024 * 1024,
} as const;
export type Limits = { readonly [K in keyof typeof LIMITS]: number };

/** Why a line was closed. */
export const CLOSE = { outdated: 4000, busy: 4001, flood: 4002, nonsense: 1008, restart: 1012 } as const;

/** Lets `perSecond` things through, and up to `most` at once after a pause. */
export class Allowance {
  #left: number;
  #at: number;
  readonly #perSecond: number;
  readonly #most: number;

  constructor(perSecond: number, most: number, now: number) {
    this.#perSecond = perSecond;
    this.#most = this.#left = most;
    this.#at = now;
  }

  take(now: number): boolean {
    this.#left = Math.min(this.#most, this.#left + (Math.max(0, now - this.#at) / 1000) * this.#perSecond);
    this.#at = now;
    if (this.#left < 1) return false;
    this.#left--;
    return true;
  }
}

/** Counts lines by address and forgets addresses without any. */
export class Addresses {
  readonly #lines = new Map<string, number>();
  readonly #most: number;

  constructor(most: number) {
    this.#most = most;
  }

  add(address: string): boolean {
    const lines = this.#lines.get(address) ?? 0;
    if (lines >= this.#most) return false;
    this.#lines.set(address, lines + 1);
    return true;
  }

  remove(address: string): void {
    const lines = this.#lines.get(address) ?? 0;
    if (lines > 1) this.#lines.set(address, lines - 1);
    else this.#lines.delete(address);
  }
}
