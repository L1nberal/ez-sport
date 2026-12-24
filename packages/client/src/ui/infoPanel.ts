import type { Zone } from '@racket/shared';
import { vi } from '../i18n/vi.ts';
import { createDialog } from './dialog.ts';
import { el, onPress } from './dom.ts';
import { createZoneIcon, zoneColor } from './icons.ts';

export interface InfoPanel {
  readonly isOpen: boolean;
  /** `extra`: something to do here. */
  open(zone: Zone, extra?: { readonly label: string; run(): void }): void;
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
  const extraButton = el('button', 'action panel-extra');
  let run = () => {};
  const card = el('div', 'panel-card', icon, title, status, about, el('div', 'panel-buttons', extraButton, button));
  const dialog = createDialog(parent, title, card, onToggle);
  onPress(button, dialog.close);
  onPress(extraButton, () => {
    dialog.close();
    run();
  });

  return {
    close: dialog.close,
    get isOpen() {
      return dialog.isOpen;
    },
    open(zone, extra) {
      if (dialog.isOpen) return;
      const text = vi.zones[zone.id];
      icon.replaceChildren(createZoneIcon(zone.id, 72));
      title.textContent = text.name;
      status.textContent = text.status;
      about.textContent = text.about;
      extraButton.hidden = !extra;
      extraButton.textContent = extra?.label ?? '';
      run = extra?.run ?? run;
      dialog.element.style.setProperty('--accent', zoneColor(zone.id));
      dialog.open();
    },
  };
}
