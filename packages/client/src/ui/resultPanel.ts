import type { Side } from '@racket/shared';
import { vi } from '../i18n/vi.ts';
import { createDialog } from './dialog.ts';
import { el, onPress } from './dom.ts';
import { createCoinIcon, zoneColor } from './icons.ts';

export interface Result {
  readonly won: boolean;
  readonly gaveUp: boolean;
  readonly names: readonly [string, string];
  /** Points of each game. */
  readonly games: readonly (readonly [number, number])[];
  readonly longestRally: number;
  /** Kilometres per hour; 0 if there was no smash. */
  readonly smash: number;
  readonly coins: number;
}
export interface ResultPanel {
  open(result: Result): void;
  hide(): void;
}

const fact = (label: string, ...value: (Node | string)[]) => el('div', 'fact', el('dt', '', label), el('dd', '', ...value));

/** The end of a match. */
export function createResultPanel(parent: HTMLElement, onAnswer: (answer: 'again' | 'leave') => void): ResultPanel {
  const title = el('h2', 'panel-title');
  title.id = 'result-title';
  const note = el('p', 'result-note');
  const table = el('div', 'result-games');
  const facts = el('dl', 'facts');
  const again = el('button', 'action result-again', vi.result.again);
  const leave = el('button', 'action', vi.hall.leave);
  const card = el('div', 'panel-card result', title, note, table, facts, el('div', 'panel-buttons', leave, again));
  let silent = false;
  let answer: 'again' | 'leave' = 'leave';
  const dialog = createDialog(
    parent,
    title,
    card,
    (open) => {
      if (!open && !silent) onAnswer(answer);
    },
    true,
  );
  onPress(again, () => {
    answer = 'again';
    dialog.close();
  });
  onPress(leave, dialog.close);
  return {
    open({ won, gaveUp, names, games, longestRally, smash, coins }) {
      silent = false;
      answer = 'leave';
      title.textContent = won ? vi.result.won : vi.result.lost;
      note.textContent = gaveUp ? vi.result.gaveUp : won ? vi.result.wonNote : vi.result.lostNote;
      const row = (side: Side) =>
        el('div', `result-row${(side === 0) === won ? ' is-winner' : ''}`, el('span', 'result-name', names[side]), ...games.map((g) => el('span', g[side] > g[side === 0 ? 1 : 0] ? 'result-points is-won' : 'result-points', String(g[side]))));
      table.replaceChildren(row(0), row(1));
      table.hidden = games.length === 0;
      const coin = el('span', 'result-coins', createCoinIcon(20), `+${coins}`);
      facts.replaceChildren(
        fact(vi.result.rally, String(longestRally)),
        fact(vi.result.smash, smash > 0 ? `${smash} km/h` : '–'),
        fact(vi.result.coins, coins > 0 ? coin : '0'),
      );
      dialog.element.style.setProperty('--accent', won ? zoneColor('badminton') : '#64748b');
      dialog.open();
      again.focus();
    },
    hide() {
      silent = true;
      dialog.close();
    },
  };
}
