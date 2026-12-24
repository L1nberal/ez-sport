/** Random numbers that belong to the match: the same seed always gives the same row. */
export interface Draw {
  /** From 0 up to, but not including, 1. */
  readonly value: number;
  readonly seed: number;
}

export function draw(seed: number): Draw {
  const next = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(next ^ (next >>> 15), 1 | next);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, seed: next };
}
