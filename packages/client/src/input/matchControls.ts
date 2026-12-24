import type { Button, End, MatchInput } from '@racket/shared';
import { vi } from '../i18n/vi.ts';
import { el } from '../ui/dom.ts';
import { isTyping, type KeyboardMouse } from './keyboardMouse.ts';
import type { TouchControls } from './touchControls.ts';

const KEYS: Record<string, Button> = { KeyJ: 'clear', KeyK: 'drop', KeyL: 'smash' };
const SHOTS: readonly Button[] = ['smash', 'clear', 'drop'];

export interface MatchControls {
  /** What the player at `end` asks for in this tick. Every press is reported at least once. */
  sample(end: End): MatchInput;
  set enabled(value: boolean);
}

/** Adds the shots to the movement of the campus: keys, mouse buttons, and three buttons under the right thumb. */
export function createMatchControls(stage: HTMLElement, ui: HTMLElement, keys: KeyboardMouse, touch: TouchControls): MatchControls {
  /** Who holds which shot: a key, a mouse button or a finger. The last one counts. */
  const held = new Map<string, Button>();
  let pressed: Button | null = null;
  let enabled = false;
  const press = (source: string, shot: Button) => {
    held.delete(source);
    held.set(source, shot);
    pressed = shot;
  };
  const release = () => {
    held.clear();
    pressed = null;
    for (const button of buttons) button.classList.remove('is-held');
  };

  window.addEventListener('keydown', (event) => {
    const shot = KEYS[event.code];
    if (!shot || !enabled || event.repeat || isTyping(event) || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    press(event.code, shot);
    touch.keyboardUsed();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', release);
  stage.addEventListener('pointerdown', (event) => {
    if (!enabled || event.pointerType === 'touch' || (event.button !== 0 && event.button !== 2)) return;
    press(`mouse ${event.button}`, event.button === 2 ? 'drop' : event.shiftKey ? 'smash' : 'clear');
  });
  // A second mouse button while the first is down only shows as a change of buttons.
  stage.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') return;
    for (const [bit, button] of [[1, 0], [2, 2]] as const) if (!(event.buttons & bit)) held.delete(`mouse ${button}`);
    if (enabled && event.buttons & 2 && !held.has('mouse 2')) press('mouse 2', 'drop');
  });
  window.addEventListener('mouseup', (event) => held.delete(`mouse ${event.button}`));

  const buttons = SHOTS.map((shot) => {
    const button = el('button', `touch-button shot-button shot-${shot}`, vi.shots[shot]);
    button.type = 'button';
    button.addEventListener('pointerdown', (event) => {
      if (!enabled) return;
      press(`finger ${event.pointerId}`, shot);
      button.classList.add('is-held');
    });
    button.addEventListener('click', (event) => {
      if (event.detail === 0 && enabled) pressed = shot; // with a keyboard or screen reader
      else button.blur();
    });
    return button;
  });
  for (const type of ['pointerup', 'pointercancel'] as const) {
    window.addEventListener(type, (event) => {
      if (!held.delete(`finger ${event.pointerId}`)) return;
      for (const button of buttons) button.classList.remove('is-held');
    });
  }
  ui.append(el('div', 'touch-controls shot-buttons', ...buttons));

  return {
    sample(end) {
      const typed = keys.sample();
      const touched = touch.sample();
      const shot = pressed ?? [...held.values()].at(-1) ?? null;
      pressed = null;
      return {
        // Behind the end at +z right is +x and forward is -z.
        moveX: (typed.right || touched.right) * end,
        moveZ: -(typed.forward || touched.forward) * end,
        jump: typed.jump || touched.jump,
        shot,
      };
    },
    set enabled(value: boolean) {
      enabled = value;
      if (!value) release();
    },
  };
}
