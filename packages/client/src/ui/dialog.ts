import { el } from './dom.ts';

const CLOSING_MS = 160;

export interface Dialog {
  readonly element: HTMLDialogElement;
  readonly isOpen: boolean;
  open(): void;
  close(): void;
}

/**
 * A card over the game that fades in and out. The browser keeps focus inside it and gives focus
 * back afterwards. Escape and a tap outside the card close it, unless it `needsAnswer`.
 */
export function createDialog(parent: HTMLElement, title: HTMLElement, card: HTMLElement, onToggle: (open: boolean) => void, needsAnswer = false): Dialog {
  const dialog = el('dialog', 'panel', card);
  dialog.setAttribute('aria-labelledby', title.id);
  parent.append(dialog);

  let closing = false;
  let timer = 0;
  const close = () => {
    if (closing || !dialog.open) return;
    closing = true;
    dialog.classList.remove('is-open');
    onToggle(false); // the player can move while the card fades
    timer = window.setTimeout(() => dialog.close(), CLOSING_MS);
  };
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog && !needsAnswer) close(); // outside the card
  });
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault(); // Escape: fade out first
    if (!needsAnswer) close();
  });
  dialog.addEventListener('close', () => {
    if (!closing) onToggle(false); // closed by the browser itself
    closing = false;
    dialog.classList.remove('is-open');
  });

  return {
    element: dialog,
    close,
    get isOpen() {
      return dialog.open && !closing;
    },
    open() {
      if (dialog.open && !closing) return;
      window.clearTimeout(timer);
      closing = false;
      if (!dialog.open) dialog.showModal();
      void dialog.offsetWidth; // start the entrance from the closed look
      dialog.classList.add('is-open');
      onToggle(true);
    },
  };
}
