import { SNACK_IDS, SNACK_SECONDS, type Snacks } from '@racket/shared';
import { vi } from '../i18n/vi.ts';
import { el } from './dom.ts';
import { createZoneIcon, zoneColor } from './icons.ts';

export interface SnackBadge {
  readonly element: HTMLElement;
  show(snacks: Snacks): void;
}

/** What still works, with the time left as a ring. */
export function createSnackBadge(): SnackBadge {
  const badges = SNACK_IDS.map((id) => {
    const badge = el('span', 'snack', createZoneIcon(id, 22));
    badge.setAttribute('role', 'img');
    badge.setAttribute('aria-label', vi.zones[id].name);
    badge.style.setProperty('--accent', zoneColor(id));
    badge.hidden = true;
    return badge;
  });
  const element = el('span', 'snacks', ...badges);
  const shown = SNACK_IDS.map(() => -1);
  return {
    element,
    show(snacks) {
      SNACK_IDS.forEach((id, i) => {
        const left = Math.ceil(snacks[id]);
        if (left === shown[i]) return;
        shown[i] = left;
        badges[i]!.hidden = left === 0;
        badges[i]!.style.setProperty('--left', String(left / SNACK_SECONDS));
      });
    },
  };
}
