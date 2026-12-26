import { vi } from '../i18n/vi.ts';
import { el, onPress } from './dom.ts';

export interface OnlineBadge {
  readonly element: HTMLButtonElement;
  /** How many people are playing, or null without a server. */
  show(total: number | null): void;
}

/** Pressing it opens the list of channels. */
export function createOnlineBadge(parent: HTMLElement, onOpen: () => void): OnlineBadge {
  const count = el('span', 'online-count');
  const text = el('span', '');
  const element = el('button', 'online glass', el('span', 'online-dot'), count, text);
  element.setAttribute('aria-haspopup', 'dialog');
  onPress(element, onOpen);
  parent.append(element);
  let shown: number | null | undefined;
  const show = (total: number | null) => {
    if (total === shown) return;
    shown = total;
    element.classList.toggle('is-on', total !== null);
    count.hidden = total === null;
    count.textContent = total === null ? '' : String(total);
    text.textContent = total === null ? vi.online.alone : vi.online.count;
  };
  show(null);
  return { element, show };
}
