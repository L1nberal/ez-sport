import { COURT, type End } from '@racket/shared';
import type { Vec3 } from './followCamera.ts';

const BACK = 14.8;
/** The way round leads past the side of the court, inside the walls. */
const BESIDE = 9.6;
const HEIGHT = 7.6;
const LOOK = { y: 0.6, z: 1.2 };
/** Seconds to walk round to the other end. */
const ROUND = 1.3;
/** Vertical opening in degrees: the whole court fits from 16:9 on. */
export const COURT_LENS = 44;

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Stands behind the player's end, high enough to see every line, and leans a little with the player. */
export class CourtCamera {
  readonly position: Vec3 = { x: 0, y: HEIGHT, z: BACK };
  readonly lookAt: Vec3 = { x: 0, y: LOOK.y, z: -LOOK.z };
  /** 0 behind the end at +z, 1 behind the other. */
  #turned = 0;
  #aside = 0;
  #up = 0;
  /** A short push after a smash. */
  #push = 0;
  readonly #calm: boolean;

  constructor(calm = false) {
    this.#calm = calm;
  }

  snapTo(end: End): void {
    this.#turned = end === 1 ? 0 : 1;
    this.#aside = this.#up = this.#push = 0;
    this.#place();
  }

  push(strength: number): void {
    if (!this.#calm) this.#push = Math.min(1, strength);
  }

  update(playerX: number, shuttleY: number, end: End, dt: number): void {
    if (dt <= 0) return;
    const goal = end === 1 ? 0 : 1;
    const way = Math.min(Math.abs(goal - this.#turned), this.#calm ? 1 : dt / ROUND);
    this.#turned += Math.sign(goal - this.#turned) * way;
    this.#aside += (playerX - this.#aside) * (1 - Math.exp(-3.5 * dt));
    this.#up += (Math.min(1, Math.max(0, (shuttleY - 4) / 4)) - this.#up) * (1 - Math.exp(-3 * dt));
    this.#push *= Math.exp(-9 * dt);
    this.#place();
  }

  #place(): void {
    const angle = smooth(this.#turned) * Math.PI;
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    const back = BACK - this.#push * 0.35;
    this.position.x = sin * BESIDE + this.#aside * 0.32;
    this.position.y = HEIGHT - this.#push * 0.12;
    this.position.z = cos * back;
    this.lookAt.x = -sin * LOOK.z + this.#aside * 0.22;
    this.lookAt.y = LOOK.y + this.#up * 0.4;
    this.lookAt.z = -cos * LOOK.z;
  }
}

/** The corners that must always be seen. */
export const COURT_CORNERS: readonly (readonly [number, number])[] = [1, -1].flatMap((x) => [1, -1].map((z) => [x * COURT.halfWidth.doubles, z * COURT.back] as const));
