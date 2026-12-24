import { BACKDROP } from '@racket/shared';

/** The body runs along x from the tail to the neck; the head sits just beyond. */
export const DRAGON = { tailX: -66, neckX: 66, arches: 5, neckFrom: 0.88 } as const;

/** Arches start and end a little below the deck. */
const LOW = BACKDROP.bridge.deckY - 1.4;
const smooth = (v: number) => v * v * (3 - 2 * v);

/** Middle of the body at t, from 0 at the tail to 1 at the neck. */
export function dragonPoint(t: number): { x: number; y: number; radius: number } {
  const x = DRAGON.tailX + (DRAGON.neckX - DRAGON.tailX) * t;
  const along = Math.min(1, t / DRAGON.neckFrom);
  const height = 5.6 + 2.6 * Math.sin(Math.PI * along);
  const arch = (1 - Math.cos(along * DRAGON.arches * Math.PI * 2)) / 2;
  const tail = 6 * Math.max(0, 1 - t / 0.1) ** 2; // the tip curls up out of the deck
  const neck = 10 * smooth(Math.max(0, (t - DRAGON.neckFrom) / (1 - DRAGON.neckFrom)));
  const radius = t < 0.35 ? 0.5 + 1.2 * smooth(t / 0.35) : t < 0.7 ? 1.7 : 1.7 - 0.4 * smooth((t - 0.7) / 0.3);
  return { x, y: LOW + height * arch + tail + neck, radius };
}

/** Same line, by position along the river. */
export const dragonAt = (x: number) => dragonPoint((x - DRAGON.tailX) / (DRAGON.neckX - DRAGON.tailX));
