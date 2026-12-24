import { el } from './dom.ts';

const MOVE_MS = 350;

export interface Curtain {
  /** Resolves when nothing behind it can be seen. */
  close(text: string): Promise<void>;
  open(): void;
}

/** Hides the change from one place to another. */
export function createCurtain(parent: HTMLElement): Curtain {
  const text = el('p', 'loading-text');
  const element = el('div', 'curtain', el('div', 'loading-court', el('div', 'loading-shadow'), el('div', 'loading-ball')), text);
  element.setAttribute('role', 'status');
  parent.append(element);
  return {
    close(message) {
      text.textContent = message;
      element.classList.add('is-open');
      return new Promise((resolve) => window.setTimeout(resolve, MOVE_MS + 30));
    },
    open: () => element.classList.remove('is-open'),
  };
}
