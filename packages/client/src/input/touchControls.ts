import { vi } from '../i18n/vi.ts';
import { el, onPress } from '../ui/dom.ts';
import { createGlyph } from '../ui/icons.ts';
import { joystickVector, knobOffset } from './joystick.ts';
import type { DragHandlers, ScreenInput } from './keyboardMouse.ts';

/** The joystick appears for thumbs that land in this share of the screen. */
const JOYSTICK_SIDE = 0.45;
/** A finger on a label is a tap until it has moved this far. */
const TAP_SLOP = 10;

interface Finger {
  readonly id: number;
  readonly startX: number;
  readonly startY: number;
  x: number;
  y: number;
}

export interface TouchControls {
  /** What labels must not cover. */
  readonly keepClear: readonly HTMLElement[];
  sample(): ScreenInput;
  release(): void;
  set enabled(value: boolean);
  /** Shows the button for the place the player stands at, and says what it does. */
  set interact(action: (() => void) | null);
  /** Touch controls make room when the keyboard is used. */
  keyboardUsed(): void;
}

/** Joystick under the left thumb, camera under any other finger, and buttons for jump and interact. */
export function createTouchControls(stage: HTMLElement, ui: HTMLElement, handlers: DragHandlers): TouchControls {
  const knob = el('div', 'joystick-knob');
  const base = el('div', 'joystick', knob);
  const jump = el('button', 'touch-button touch-jump', createGlyph('jump', 34));
  const interact = el('button', 'touch-button touch-interact', createGlyph('info', 28));
  jump.type = 'button';
  jump.setAttribute('aria-label', vi.touch.jump);
  interact.setAttribute('aria-label', vi.prompt.action);
  interact.inert = true;
  ui.append(el('div', 'touch-controls', base, interact, jump));

  const root = document.documentElement;
  const setMode = (mode: 'touch' | 'keys') => {
    if (root.dataset.input !== mode) root.dataset.input = mode;
  };
  setMode(window.matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys');

  let enabled = true;
  let action: (() => void) | null = null;
  let stick: Finger | null = null;
  let look: Finger | null = null;
  /** A finger that landed on a label and may still be a tap. */
  let maybe: Finger | null = null;
  let draggedLabelAt = -Infinity;
  let jumpHeld: number | null = null;
  let jumpPressed = false;

  const showStick = () => {
    if (stick) {
      const box = ui.getBoundingClientRect();
      base.style.left = `${stick.startX - box.left}px`;
      base.style.top = `${stick.startY - box.top}px`;
      const at = knobOffset(stick.x - stick.startX, stick.y - stick.startY);
      knob.style.transform = `translate3d(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px, 0)`;
    } else {
      base.style.left = base.style.top = knob.style.transform = '';
    }
    base.classList.toggle('is-held', stick !== null);
  };

  const begin = (finger: Finger) => {
    if (!stick && finger.startX < window.innerWidth * JOYSTICK_SIDE) {
      stick = finger;
      showStick();
    } else if (!look) {
      look = finger;
    }
  };

  const lift = (id: number) => {
    if (maybe?.id === id) maybe = null;
    if (stick?.id === id) {
      stick = null;
      showStick();
    }
    if (look?.id === id) {
      look = null;
      handlers.dragEnd();
    }
    if (jumpHeld === id) {
      jumpHeld = null;
      jump.classList.remove('is-held');
    }
  };
  const release = () => {
    for (const id of [maybe?.id, stick?.id, look?.id, jumpHeld]) if (id != null) lift(id);
    jumpPressed = false;
  };

  window.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'touch') return;
    setMode('touch');
    if (!enabled || !(event.target instanceof Element)) return;
    const { pointerId: id, clientX: x, clientY: y } = event;
    const finger: Finger = { id, startX: x, startY: y, x, y };
    if (stage.contains(event.target)) {
      stage.setPointerCapture(id); // the canvas below may be replaced, the stage is not
      begin(finger);
    } else if (event.target.closest('.label')) {
      maybe = finger;
    }
  });
  window.addEventListener('pointermove', (event) => {
    const { pointerId: id, clientX: x, clientY: y } = event;
    if (maybe?.id === id && Math.hypot(x - maybe.startX, y - maybe.startY) > TAP_SLOP) {
      const finger = maybe;
      maybe = null;
      draggedLabelAt = Infinity;
      begin(finger);
    }
    if (stick?.id === id) {
      stick.x = x;
      stick.y = y;
      showStick();
    }
    if (look?.id === id) {
      handlers.drag(x - look.x, y - look.y);
      look.x = x;
      look.y = y;
    }
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    window.addEventListener(type, (event) => {
      if (draggedLabelAt === Infinity && (stick?.id === event.pointerId || look?.id === event.pointerId)) {
        draggedLabelAt = event.timeStamp;
      }
      lift(event.pointerId);
    });
  }
  // A drag that began on a label is not a tap on it.
  window.addEventListener(
    'click',
    (event) => {
      if (event.timeStamp - draggedLabelAt < 80) event.stopPropagation();
    },
    { capture: true },
  );
  window.addEventListener('blur', release);

  jump.addEventListener('pointerdown', (event) => {
    if (!enabled) return;
    jumpHeld = event.pointerId;
    jumpPressed = true;
    jump.classList.add('is-held');
  });
  jump.addEventListener('click', (event) => {
    if (event.detail === 0 && enabled) jumpPressed = true; // pressed with a keyboard or screen reader
    else jump.blur();
  });
  onPress(interact, () => {
    if (enabled) action?.();
  });

  // The page itself never zooms, scrolls or shows a menu while playing.
  stage.addEventListener('touchstart', (event) => event.preventDefault(), { passive: false });
  stage.addEventListener('dblclick', (event) => event.preventDefault());
  document.addEventListener('gesturestart', (event) => event.preventDefault());
  for (const element of [stage, ui]) element.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    keepClear: [base, jump, interact],
    sample() {
      const move = stick ? joystickVector(stick.x - stick.startX, stick.y - stick.startY) : { right: 0, forward: 0 };
      const input = { ...move, jump: jumpPressed || jumpHeld !== null };
      jumpPressed = false;
      return input;
    },
    release,
    set enabled(value: boolean) {
      enabled = value;
      if (!value) release();
    },
    set interact(value: (() => void) | null) {
      action = value;
      interact.classList.toggle('is-open', value !== null);
      interact.inert = value === null;
    },
    keyboardUsed: () => setMode('keys'),
  };
}
