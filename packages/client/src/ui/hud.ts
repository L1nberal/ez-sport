import type { Look } from '@racket/shared';
import { vi } from '../i18n/vi.ts';
import { el, onPress } from './dom.ts';
import { createCoinIcon } from './icons.ts';
import { createSnackBadge, type SnackBadge } from './snackBadge.ts';
import { createPicture, paintPortrait } from './portrait.ts';

export interface Hud {
  readonly snacks: SnackBadge;
  /** The parts that labels must not cover. */
  readonly keepClear: readonly HTMLElement[];
  /** The card with the player's character. Pressing it opens the studio. */
  readonly card: HTMLButtonElement;
  /** Whose name, picture and coins the card shows. */
  show(nickname: string, look: Look, coins: number): void;
  /** The controls have been understood: takes the key hints away. */
  hideHints(): void;
}

export function createHud(parent: HTMLElement, onOpen: () => void): Hud {
  const portrait = createPicture('portrait');
  const name = el('span', 'status-name');
  const purse = el('span', '');
  const snacks = createSnackBadge();
  const card = el('button', 'status-card glass', portrait, el('span', 'status-text', name, el('span', 'status-coins', createCoinIcon(18), purse, snacks.element)));
  card.setAttribute('aria-label', vi.studio.open);
  onPress(card, onOpen);
  const hints = el(
    'div',
    'hints glass is-open',
    ...Object.values(vi.hints).map(({ key, action }) => el('span', 'hint', el('kbd', '', key), action)),
  );
  parent.append(card, hints);
  let shown = '';
  return {
    snacks,
    keepClear: [card, hints],
    card,
    show(nickname, look, coins) {
      name.textContent = nickname;
      purse.textContent = String(coins);
      const key = JSON.stringify(look);
      if (key !== shown) paintPortrait(portrait, look);
      shown = key;
    },
    hideHints: () => hints.classList.remove('is-open'),
  };
}
