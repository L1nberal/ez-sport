export interface ScreenInput {
  /** -1 to 1, to the right of the screen. */
  right: number;
  /** -1 to 1, away from the camera. */
  forward: number;
  jump: boolean;
}

export interface KeyHandlers extends DragHandlers {
  /** A movement key or jump was pressed. */
  keyUsed(): void;
}

export interface DragHandlers {
  drag(dx: number, dy: number): void;
  dragEnd(): void;
}

const MOVE_KEYS: Record<string, readonly [right: number, forward: number]> = {
  KeyW: [0, 1],
  ArrowUp: [0, 1],
  KeyS: [0, -1],
  ArrowDown: [0, -1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

/** Whether a key press belongs to a text field, not to the game. */
export function isTyping(event: KeyboardEvent): boolean {
  const target = event.target;
  return (
    event.isComposing ||
    (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)))
  );
}

/** Keyboard movement and drag-to-look with a mouse. Everything is let go when the window loses focus. */
export class KeyboardMouse {
  readonly #held = new Set<string>();
  #jumpPressed = false;
  #enabled = true;
  #dragPointer: number | null = null;
  #dragX = 0;
  #dragY = 0;
  readonly #handlers: KeyHandlers;

  constructor(surface: HTMLElement, handlers: KeyHandlers) {
    this.#handlers = handlers;
    window.addEventListener('keydown', (event) => {
      if (!this.#enabled || isTyping(event) || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.code !== 'Space' && !(event.code in MOVE_KEYS)) return;
      // Space on a focused button presses that button.
      if (event.code === 'Space' && event.target instanceof HTMLButtonElement) return;
      event.preventDefault(); // keeps the page from scrolling
      if (event.code === 'Space' && !event.repeat) this.#jumpPressed = true;
      this.#held.add(event.code);
      this.#handlers.keyUsed();
    });
    window.addEventListener('keyup', (event) => this.#held.delete(event.code));
    window.addEventListener('blur', () => this.release());

    surface.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'touch' || this.#dragPointer !== null || event.button !== 0) return;
      this.#dragPointer = event.pointerId;
      this.#dragX = event.clientX;
      this.#dragY = event.clientY;
      surface.setPointerCapture(event.pointerId);
    });
    surface.addEventListener('pointermove', (event) => {
      if (event.pointerId !== this.#dragPointer) return;
      this.#handlers.drag(event.clientX - this.#dragX, event.clientY - this.#dragY);
      this.#dragX = event.clientX;
      this.#dragY = event.clientY;
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      surface.addEventListener(type, (event) => {
        if (event.pointerId === this.#dragPointer) this.#endDrag();
      });
    }
  }

  /** What is pressed now. Call once per simulation tick: a quick tap on jump is reported exactly once. */
  sample(): ScreenInput {
    let right = 0;
    let forward = 0;
    for (const code of this.#held) {
      const [r, f] = MOVE_KEYS[code] ?? [0, 0];
      right += r;
      forward += f;
    }
    const jump = this.#jumpPressed || this.#held.has('Space');
    this.#jumpPressed = false;
    return { right: Math.sign(right), forward: Math.sign(forward), jump };
  }

  /** While disabled, keys are left to whatever is open on top of the game. */
  set enabled(value: boolean) {
    this.#enabled = value;
    if (!value) this.release();
  }

  release(): void {
    this.#held.clear();
    this.#jumpPressed = false;
    this.#endDrag();
  }

  #endDrag(): void {
    if (this.#dragPointer === null) return;
    this.#dragPointer = null;
    this.#handlers.dragEnd();
  }
}
