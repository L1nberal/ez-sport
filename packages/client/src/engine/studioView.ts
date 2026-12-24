import type { PerspectiveCamera } from 'three';
import type { FollowCamera, Vec3 } from './followCamera.ts';

const GLIDE_SECONDS = 0.6;
/** Pixels kept free above the character for the name tag, which is as large here as anywhere. */
const TAG = 90;
/** Share of the remaining height that the character fills, and its height with hair in metres. */
const FILL = 0.76;
const TALL = 2.5;
/** Room to look for in front of the character. */
export const STUDIO_ROOM = 6.5;

/** Moves the picture from the follow camera to the front of the character and back. */
export class StudioView {
  #share = 0;
  #open = false;
  /** Direction from the character to the camera. */
  #yaw = 0;
  readonly #still: boolean;
  /** Where the free part of the screen was last, so that it glides back from there. */
  #offset = { x: 0, y: 0 };

  constructor(still: boolean) {
    this.#still = still;
  }

  get active(): boolean {
    return this.#share > 0;
  }

  open(yaw: number): void {
    this.#open = true;
    if (this.#share === 0) this.#yaw = yaw;
  }

  close(): void {
    this.#open = false;
  }

  /** Call after the follow camera has placed the lens. `offset` is the middle of the free part of the screen. */
  update(
    lens: PerspectiveCamera,
    follow: FollowCamera,
    player: Vec3,
    screen: { readonly width: number; readonly height: number },
    offset: { readonly x: number; readonly y: number },
    dt: number,
  ): void {
    const step = this.#still ? 1 : dt / GLIDE_SECONDS;
    const before = this.#share;
    this.#share = Math.min(1, Math.max(0, this.#share + (this.#open ? step : -step)));
    if (this.#share === 0) {
      if (before > 0) lens.clearViewOffset();
      return;
    }
    if (this.#open) this.#offset = { ...offset };
    const t = this.#share ** 2 * (3 - 2 * this.#share);
    const free = Math.max(0.2, 1 - (2 * this.#offset.y + TAG) / screen.height);
    const back = TALL / (FILL * free * 2 * Math.tan((lens.fov * Math.PI) / 360));
    const mix = (a: number, b: number) => a + (b - a) * t;
    lens.position.set(
      mix(follow.position.x, player.x + Math.sin(this.#yaw) * back),
      mix(follow.position.y, TALL * 0.72),
      mix(follow.position.z, player.z + Math.cos(this.#yaw) * back),
    );
    lens.lookAt(mix(follow.lookAt.x, player.x), mix(follow.lookAt.y, TALL * 0.5), mix(follow.lookAt.z, player.z));
    lens.setViewOffset(screen.width, screen.height, this.#offset.x * t, (this.#offset.y - TAG / 2) * t, screen.width, screen.height);
  }
}
