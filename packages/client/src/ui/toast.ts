import { el } from './dom.ts';

const SHOWN_MS = 2600;

export interface Toast {
  /** Replaces the message on screen and starts its time again. */
  show(message: string, milliseconds?: number): void;
}

export function createToast(parent: HTMLElement): Toast {
  const element = el('div', 'toast glass');
  element.setAttribute('role', 'status');
  parent.append(element);
  let timer = 0;
  return {
    show(message, milliseconds = SHOWN_MS) {
      element.textContent = message;
      element.classList.add('is-open');
      window.clearTimeout(timer);
      timer = window.setTimeout(() => element.classList.remove('is-open'), milliseconds);
    },
  };
}
