import { type Decoded, decodeSave, encodeSave, isOffensive, randomNickname, type Save } from '@racket/shared';
import { vi } from '../i18n/vi.ts';
import { createDialog, type Dialog } from './dialog.ts';
import { el, onPress } from './dom.ts';
import { createCoinIcon } from './icons.ts';
import { createPicture, paintPortrait } from './portrait.ts';

/** Shows the player's code, and brings a character back from one. */
export function createSaveCode(
  parent: HTMLElement,
  current: () => Save,
  onUse: (character: Decoded) => void,
  say: (message: string) => void,
  onToggle: (open: boolean) => void,
): Dialog {
  const title = el('h2', 'panel-title', vi.code.title);
  title.id = 'code-title';

  const mine = el('textarea', 'code-text');
  mine.readOnly = true;
  mine.rows = 2;
  mine.id = 'code-mine';
  const mineLabel = el('label', 'field-label', vi.code.mine);
  mineLabel.htmlFor = mine.id;
  const copy = el('button', 'action code-copy', vi.code.copy);
  const answer = el('p', 'field-help');
  answer.setAttribute('role', 'status');

  const paste = el('textarea', 'code-text');
  paste.rows = 2;
  paste.id = 'code-paste';
  paste.autocomplete = 'off';
  paste.autocapitalize = 'off';
  paste.spellcheck = false;
  const pasteLabel = el('label', 'field-label', vi.code.paste);
  pasteLabel.htmlFor = paste.id;
  const problem = el('p', 'field-help code-problem');
  problem.setAttribute('role', 'status');
  const picture = createPicture('code-picture');
  const name = el('strong', '');
  const coins = el('span', '');
  const use = el('button', 'action code-use', vi.code.use);
  const preview = el(
    'div',
    'code-preview',
    picture,
    el('div', 'code-who', name, el('span', 'status-coins', createCoinIcon(18), coins), el('span', 'field-help', vi.code.replace)),
    use,
  );
  const close = el('button', 'action', vi.panel.close);
  close.autofocus = true;
  const body = el('div', 'code-body', el('p', 'panel-about', vi.code.about), mineLabel, mine, copy, answer, pasteLabel, paste, problem, preview);
  const dialog = createDialog(parent, title, el('div', 'panel-card code', title, body, close), onToggle);

  let found: Decoded | null = null;
  const read = () => {
    const result = paste.value.trim() ? decodeSave(paste.value) : null;
    found = typeof result === 'object' ? result : null;
    const renamed = found !== null && isOffensive(found.nickname);
    if (found && renamed) found = { ...found, nickname: randomNickname(Math.random) };
    problem.textContent = typeof result === 'string' ? vi.code[result] : renamed ? vi.code.renamed : '';
    preview.hidden = !found;
    if (!found) return;
    paintPortrait(picture, found.look);
    name.textContent = found.nickname;
    coins.textContent = String(found.coins);
    if (document.documentElement.dataset.input === 'touch') paste.blur(); // the keyboard would cover the character
    preview.scrollIntoView({ block: 'nearest' });
  };
  paste.addEventListener('input', read);
  onPress(use, () => {
    if (!found) return;
    onUse(found);
    dialog.close();
    say(vi.code.used);
  });
  onPress(copy, async () => {
    try {
      await navigator.clipboard.writeText(mine.value);
      answer.textContent = vi.code.copied;
    } catch {
      // Not allowed here: the player copies it by hand.
      mine.focus();
      mine.select();
      answer.textContent = vi.code.select;
    }
  });
  onPress(close, dialog.close);

  return {
    element: dialog.element,
    close: dialog.close,
    get isOpen() {
      return dialog.isOpen;
    },
    open() {
      mine.value = encodeSave(current());
      paste.value = answer.textContent = '';
      read();
      dialog.open();
    },
  };
}
