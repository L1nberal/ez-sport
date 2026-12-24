import { el } from './dom.ts';

const SHOWN_MS = 2600;

export interface Toast {
  /** Replaces the message on screen and starts its time again. */
  show(message: string): void;
}

export function createToast(parent: HTMLElement): Toast {
  const element = el('div', 'toast glass');
  element.setAttribute('role', 'status');
  parent.append(element);
  let timer = 0;
  return {
    show(message) {
      element.textContent = message;
      element.classList.add('is-open');
      window.clearTimeout(timer);
      timer = window.setTimeout(() => element.classList.remove('is-open'), SHOWN_MS);
    },
  };
}
