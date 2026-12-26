import type { PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import type { Sound } from '../audio/sound.ts';
import type { Detail } from '../engine/detail.ts';
import type { Quality } from '../engine/quality.ts';
import type { Viewport } from '../engine/viewport.ts';
import type { KeyboardMouse } from '../input/keyboardMouse.ts';
import type { TouchControls } from '../input/touchControls.ts';
import type { Online } from '../net/online.ts';
import type { Store } from '../profile/store.ts';
import type { Toast } from '../ui/toast.ts';

/** Somewhere to play: a scene of its own with its own rules. One of them is active at a time. */
export interface Place {
  readonly scene: Scene;
  readonly lens: PerspectiveCamera;
  /** How bright the picture is, and how far bright spots spread. */
  readonly light: { readonly exposure: number; readonly bloom: number };
  /** Creates what lives only in graphics memory. Called again for every new renderer. */
  renew(renderer: WebGLRenderer): void;
  /** Whatever takes a while before the first frame, out of sight. */
  prepare?(): Promise<void>;
  /** States that must be drawn once before play, so that nothing has to be prepared later. */
  readonly variants: readonly (() => void)[];
  /** `now`: before the first frame, so nothing has to fade. */
  setDetail(detail: Detail, now?: boolean): void;
  /** The player arrives, before the first frame; and is gone, after the last one. */
  enter(): void;
  leave(): void;
  /** One tick of the simulation. */
  step(): void;
  /** Brings the scene and the interface up to date. The picture itself is drawn by the game. */
  draw(alpha: number, dt: number): void;
  /** The view is turned with the mouse or a finger. */
  drag?(dx: number, dy: number): void;
  dragEnd?(): void;
  /** The player lost or got back control. */
  blocked?(on: boolean): void;
}

/** Why the player cannot be controlled right now. */
export type Reason = 'panel' | 'studio' | 'upright' | 'paused' | 'travel';

/** What every place can use. */
export interface Shell {
  readonly stage: HTMLElement;
  readonly ui: HTMLElement;
  readonly quality: Quality;
  readonly store: Store;
  readonly viewport: Viewport;
  readonly toast: Toast;
  readonly sound: Sound;
  readonly online: Online;
  readonly keys: KeyboardMouse;
  readonly touch: TouchControls;
  readonly debugging: boolean;
  block(reason: Reason, on: boolean): void;
  /** True while something keeps the player from being controlled. */
  readonly isBlocked: boolean;
}
