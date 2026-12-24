import { vi } from '../i18n/vi.ts';
import { el } from './dom.ts';

export interface LoadingScreen {
  hide(): void;
}

export function createLoadingScreen(parent: HTMLElement): LoadingScreen {
  const ball = el('div', 'loading-ball');
  const screen = el('div', 'loading', el('div', 'loading-court', ball, el('div', 'loading-shadow')), el('p', 'loading-text', vi.loading));
  screen.setAttribute('role', 'status');
  parent.append(screen);
  return {
    hide() {
      screen.classList.add('is-gone');
      window.setTimeout(() => screen.remove(), 500);
    },
  };
}
