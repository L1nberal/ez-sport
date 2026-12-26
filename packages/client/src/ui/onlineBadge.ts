import { vi } from '../i18n/vi.ts';
import { el } from './dom.ts';

export interface OnlineBadge {
  readonly element: HTMLElement;
  /** How many people are playing, or null without a server. */
  show(total: number | null): void;
}

export function createOnlineBadge(parent: HTMLElement): OnlineBadge {
  const count = el('span', 'online-count');
  const text = el('span', '');
  const element = el('div', 'online glass', el('span', 'online-dot'), count, text);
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
