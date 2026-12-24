import type { Zone } from '@racket/shared';
import { vi } from '../i18n/vi.ts';
import { el, onPress } from './dom.ts';
import { createZoneIcon, zoneColor } from './icons.ts';

const CLOSING_MS = 160;

export interface InfoPanel {
  readonly isOpen: boolean;
  open(zone: Zone): void;
  close(): void;
}

/** A dialog about one place. The browser keeps focus inside it and gives focus back afterwards. */
export function createInfoPanel(parent: HTMLElement, onToggle: (open: boolean) => void): InfoPanel {
  const icon = el('div', 'panel-icon');
  const title = el('h2', 'panel-title');
  title.id = 'panel-title';
  const status = el('p', 'status-chip');
  const about = el('p', 'panel-about');
  const button = el('button', 'action', vi.panel.close);
  const card = el('div', 'panel-card', icon, title, status, about, button);
  const dialog = el('dialog', 'panel', card);
  dialog.setAttribute('aria-labelledby', title.id);
  parent.append(dialog);

  let closing = false;
  const close = () => {
    if (closing || !dialog.open) return;
    closing = true;
    dialog.classList.remove('is-open');
    onToggle(false); // the player can move while the panel fades
    window.setTimeout(() => dialog.close(), CLOSING_MS);
  };
  onPress(button, close);
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) close(); // outside the card
  });
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault(); // Escape: fade out first
    close();
  });
  dialog.addEventListener('close', () => {
    if (!closing) onToggle(false); // closed by the browser itself
    closing = false;
    dialog.classList.remove('is-open');
  });

  return {
    close,
    get isOpen() {
      return dialog.open;
    },
    open(zone) {
      if (dialog.open) return;
      const text = vi.zones[zone.id];
      icon.replaceChildren(createZoneIcon(zone.id, 72));
      title.textContent = text.name;
      status.textContent = text.status;
      about.textContent = text.about;
      dialog.style.setProperty('--accent', zoneColor(zone.id));
      dialog.showModal();
      void dialog.offsetWidth; // start the entrance from the closed look
      dialog.classList.add('is-open');
      onToggle(true);
    },
  };
}
