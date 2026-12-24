import { vi } from '../i18n/vi.ts';
import { el, onPress } from './dom.ts';

export interface HallBar {
  /** In practice the button leads out; in a match it stops the play. */
  show(kind: 'practice' | 'match'): void;
  /** The keys have been understood. */
  hideHints(): void;
  hide(): void;
}

/** The button in the corner of the hall, and the keys. */
export function createHallBar(parent: HTMLElement, onLeave: () => void, onPause: () => void): HallBar {
  const leave = el('button', 'action hall-corner hall-leave', vi.hall.leave);
  onPress(leave, onLeave);
  const pause = el('button', 'hall-corner hall-pause glass', el('i', 'pause-mark'));
  pause.setAttribute('aria-label', vi.pause.button);
  onPress(pause, onPause);
  const hints = el('div', 'hints hall-hints glass', ...Object.values(vi.hall.hints).map(({ key, action }) => el('span', 'hint', el('kbd', '', key), action)));
  const bar = el('div', 'hall-bar', leave, pause, hints);
  bar.hidden = true;
  parent.append(bar);
  return {
    show(kind) {
      leave.hidden = kind !== 'practice';
      pause.hidden = kind !== 'match';
      hints.classList.add('is-open');
      bar.hidden = false;
    },
    hideHints: () => hints.classList.remove('is-open'),
    hide: () => (bar.hidden = true),
  };
}
