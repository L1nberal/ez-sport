import type { Zone } from '@racket/shared';
import { vi } from '../i18n/vi.ts';
import { el, onPress } from './dom.ts';
import { createZoneIcon, zoneColor } from './icons.ts';

export interface ZonePrompt {
  /** Shows the prompt for a zone, or takes it away. */
  show(zone: Zone | null): void;
}

export function createZonePrompt(parent: HTMLElement, onOpen: () => void): ZonePrompt {
  const icon = el('div', 'prompt-icon');
  const name = el('p', 'prompt-name');
  const status = el('p', 'status-chip');
  const button = el('button', 'action', vi.prompt.action, el('kbd', '', vi.prompt.key));
  const element = el('div', 'prompt glass', icon, el('div', 'prompt-text', name, status), button);
  element.inert = true;
  onPress(button, onOpen);
  parent.append(element);
  return {
    show(zone) {
      element.classList.toggle('is-open', zone !== null);
      element.inert = zone === null;
      if (!zone) return; // keeps its text while it slides away
      const text = vi.zones[zone.id];
      icon.replaceChildren(createZoneIcon(zone.id, 40));
      name.textContent = text.name;
      status.textContent = text.status;
      element.style.setProperty('--accent', zoneColor(zone.id));
    },
  };
}
