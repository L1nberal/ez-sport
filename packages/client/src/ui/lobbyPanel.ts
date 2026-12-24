import { type BotLevel, LEVEL_IDS, MATCH_MODES, type Mode } from '@racket/shared';
import type { Choice } from '../hall/roster.ts';
import { vi } from '../i18n/vi.ts';
import { createDialog } from './dialog.ts';
import { el, onPress } from './dom.ts';
import { zoneColor } from './icons.ts';

export interface LobbyPanel {
  readonly isOpen: boolean;
  open(last: Choice): void;
  close(): void;
}

/** One choice of several, as a row of buttons that work with arrow keys. */
function createRow<T extends string>(name: string, label: string, ids: readonly T[], texts: Record<T, { name: string; about?: string }>, onPick: (id: T) => void) {
  const inputs = ids.map((id) => {
    const input = el('input', 'choice-input');
    input.type = 'radio';
    input.name = name;
    input.value = id;
    input.addEventListener('change', () => onPick(id));
    return input;
  });
  const row = el(
    'div',
    'pick-row',
    ...ids.map((id, i) => el('label', 'choice pick', inputs[i]!, el('span', 'pick-name', texts[id].name), ...(texts[id].about ? [el('span', 'pick-about', texts[id].about)] : []))),
  );
  row.setAttribute('role', 'radiogroup');
  row.setAttribute('aria-label', label);
  return {
    row,
    inputs,
    pick(id: T) {
      inputs[ids.indexOf(id)]!.checked = true;
    },
  };
}

/** Chooses a match at the door of the badminton hall. */
export function createLobbyPanel(parent: HTMLElement, onToggle: (open: boolean) => void, onPlay: (choice: Choice | 'practice') => void): LobbyPanel {
  const title = el('h2', 'panel-title', vi.lobby.title);
  title.id = 'lobby-title';
  let mode: Mode = 'singles';
  let level: BotLevel = 'easy';
  const rival = el('p', 'lobby-rival');
  rival.setAttribute('role', 'status');
  const refresh = () => {
    const [first, second, partner] = vi.bots[level];
    const pair = mode === 'doubles';
    rival.replaceChildren(vi.lobby.rival, ' ', el('strong', '', pair ? `${first} ${vi.match.and} ${second}` : first));
    if (pair) rival.append(' · ', vi.lobby.partner, ' ', el('strong', '', partner));
  };
  const modes = createRow('match-mode', vi.lobby.mode, MATCH_MODES, vi.lobby.modes, (id) => {
    mode = id;
    refresh();
  });
  const levels = createRow('match-level', vi.lobby.level, LEVEL_IDS, vi.lobby.levels, (id) => {
    level = id;
    refresh();
  });

  const play = el('button', 'action lobby-play', vi.lobby.play);
  const practice = el('button', 'action lobby-practice', vi.lobby.practice);
  const close = el('button', 'panel-close');
  close.setAttribute('aria-label', vi.panel.close);
  const card = el('div', 'panel-card lobby', close, title, modes.row, levels.row, rival, el('div', 'panel-buttons', practice, play));
  const dialog = createDialog(parent, title, card, onToggle);
  dialog.element.style.setProperty('--accent', zoneColor('badminton'));
  onPress(close, dialog.close);
  onPress(play, () => {
    dialog.close();
    onPlay({ mode, level });
  });
  onPress(practice, () => {
    dialog.close();
    onPlay('practice');
  });
  return {
    close: dialog.close,
    get isOpen() {
      return dialog.isOpen;
    },
    open(last) {
      ({ mode, level } = last);
      modes.pick(mode);
      levels.pick(level);
      refresh();
      dialog.open();
      play.focus();
    },
  };
}
