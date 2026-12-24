import { type Save, SNACK_SECONDS, SNACKS, type SnackId } from '@racket/shared';
import { vi } from '../i18n/vi.ts';
import { createDialog } from './dialog.ts';
import { el, onPress } from './dom.ts';
import { createCoinIcon, createZoneIcon, zoneColor } from './icons.ts';

export interface StallPanel {
  readonly isOpen: boolean;
  open(id: SnackId): void;
  /** Coins may change while it is open. */
  refresh(): void;
  close(): void;
}

/** A snack, what it does and what it costs. */
export function createStallPanel(parent: HTMLElement, current: () => Save, onBuy: (id: SnackId) => void, onEarn: () => void, onToggle: (open: boolean) => void): StallPanel {
  const icon = el('div', 'panel-icon');
  const title = el('h2', 'panel-title');
  title.id = 'stall-title';
  const about = el('p', 'panel-about');
  const effect = el('strong', 'stall-effect');
  const price = el('dd', 'result-coins');
  const purse = el('dd', 'result-coins');
  const missing = el('p', 'stall-missing');
  const buy = el('button', 'action stall-buy', vi.stalls.buy);
  const earn = el('button', 'action stall-buy', vi.stalls.earn);
  const close = el('button', 'action stall-close', vi.panel.close);
  const card = el(
    'div',
    'panel-card stall',
    icon,
    title,
    about,
    effect,
    el('dl', 'facts', el('div', 'fact', el('dt', '', vi.stalls.price), price), el('div', 'fact', el('dt', '', vi.stalls.purse), purse), el('div', 'fact', el('dt', '', vi.stalls.lasts), el('dd', '', String(SNACK_SECONDS / 60), ' ', vi.stalls.minutes))),
    missing,
    el('div', 'panel-buttons', close, buy, earn),
  );
  const dialog = createDialog(parent, title, card, onToggle);
  let id: SnackId = 'fishball';
  onPress(close, dialog.close);
  onPress(buy, () => {
    dialog.close();
    onBuy(id);
  });
  onPress(earn, () => {
    dialog.close();
    onEarn();
  });
  const refresh = () => {
    const { coins } = current();
    const cost = SNACKS[id].price;
    price.replaceChildren(createCoinIcon(18), String(cost));
    purse.replaceChildren(createCoinIcon(18), String(coins));
    const poor = coins < cost;
    missing.hidden = !poor;
    missing.replaceChildren(vi.stalls.missing, ' ', el('strong', '', String(cost - coins)), ' ', vi.stalls.coins, ' ', vi.stalls.how);
    buy.hidden = poor;
    earn.hidden = !poor;
  };
  return {
    close: dialog.close,
    refresh,
    get isOpen() {
      return dialog.isOpen;
    },
    open(next) {
      id = next;
      icon.replaceChildren(createZoneIcon(id, 64));
      title.textContent = vi.zones[id].name;
      about.textContent = vi.zones[id].about;
      effect.textContent = vi.stalls.effects[id];
      refresh();
      dialog.element.style.setProperty('--accent', zoneColor(id));
      dialog.open();
      (buy.hidden ? earn : buy).focus();
    },
  };
}
