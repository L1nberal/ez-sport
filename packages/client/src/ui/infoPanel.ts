import type { Zone } from '@racket/shared';
import { vi } from '../i18n/vi.ts';
import { createDialog } from './dialog.ts';
import { el, onPress } from './dom.ts';
import { createZoneIcon, zoneColor } from './icons.ts';

export interface InfoPanel {
  readonly isOpen: boolean;
  open(zone: Zone): void;
  close(): void;
}

/** A dialog about one place. */
export function createInfoPanel(parent: HTMLElement, onToggle: (open: boolean) => void): InfoPanel {
  const icon = el('div', 'panel-icon');
  const title = el('h2', 'panel-title');
  title.id = 'panel-title';
  const status = el('p', 'status-chip');
  const about = el('p', 'panel-about');
  const button = el('button', 'action', vi.panel.close);
  const card = el('div', 'panel-card', icon, title, status, about, button);
  const dialog = createDialog(parent, title, card, onToggle);
  onPress(button, dialog.close);

  return {
    close: dialog.close,
    get isOpen() {
      return dialog.isOpen;
    },
    open(zone) {
      if (dialog.isOpen) return;
      const text = vi.zones[zone.id];
      icon.replaceChildren(createZoneIcon(zone.id, 72));
      title.textContent = text.name;
      status.textContent = text.status;
      about.textContent = text.about;
      dialog.element.style.setProperty('--accent', zoneColor(zone.id));
      dialog.open();
    },
  };
}
