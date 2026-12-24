import { vi } from '../i18n/vi.ts';
import { el, onPress } from './dom.ts';

/** The way out of the hall, and the keys. */
export function createHallBar(parent: HTMLElement, onLeave: () => void): { show(): void; hide(): void } {
  const button = el('button', 'action hall-leave', vi.hall.leave);
  onPress(button, onLeave);
  const hints = el(
    'div',
    'hints hall-hints glass is-open',
    ...Object.values(vi.hall.hints).map(({ key, action }) => el('span', 'hint', el('kbd', '', key), action)),
  );
  const bar = el('div', 'hall-bar', button, hints);
  bar.hidden = true;
  parent.append(bar);
  return {
    show: () => (bar.hidden = false),
    hide: () => (bar.hidden = true),
  };
}
