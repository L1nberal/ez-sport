import { vi } from '../i18n/vi.ts';
import { el, onPress } from './dom.ts';

export interface RefreshCard {
  show(): void;
  close(): void;
}

/** Asks to load the newer version. The player can go on walking meanwhile. */
export function createRefreshCard(parent: HTMLElement, onReload: () => void, onLater: () => void): RefreshCard {
  const text = el('p', 'refresh-text');
  text.setAttribute('role', 'status');
  const later = el('button', 'action', vi.refresh.later);
  const reload = el('button', 'action refresh-now', vi.refresh.now);
  const element = el('div', 'refresh glass', text, el('div', 'refresh-buttons', later, reload));
  element.inert = true;
  parent.append(element);
  const toggle = (open: boolean) => {
    element.inert = !open;
    element.classList.toggle('is-open', open);
    text.textContent = open ? vi.refresh.text : ''; // read out when it appears
  };
  onPress(later, () => {
    toggle(false);
    onLater();
  });
  onPress(reload, onReload);
  return {
    show: () => {
      if (!element.classList.contains('is-open')) toggle(true);
    },
    close: () => {
      if (element.classList.contains('is-open')) toggle(false);
    },
  };
}
