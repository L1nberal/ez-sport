import { cleanNickname, isOffensive, NICKNAME_MAX, nicknameLength } from '@racket/shared';
import { vi } from '../i18n/vi.ts';
import { el } from './dom.ts';

export interface NicknameField {
  readonly element: HTMLElement;
  /** Shows another name. While the player is typing one, only if `force` is set. */
  show(nickname: string, force?: boolean): void;
  /** Takes what was typed. False, with a message, if it cannot be a name. */
  commit(): boolean;
  focus(): void;
}

/**
 * A plain text field. Vietnamese keyboards (Telex, VNI) rewrite letters while a word is typed, so the
 * field is never changed from here before the player is done with it.
 */
export function createNicknameField(onName: (nickname: string) => void, onEnter: () => void): NicknameField {
  const input = el('input', 'nickname-input');
  input.id = 'nickname';
  input.type = 'text';
  input.enterKeyHint = 'done';
  input.autocomplete = 'off';
  input.autocapitalize = 'words';
  input.spellcheck = false;
  const label = el('label', 'field-label', vi.nickname.label);
  label.htmlFor = input.id;
  const count = el('span', 'nickname-count');
  const help = el('p', 'field-help', vi.nickname.help);
  help.id = 'nickname-help';
  help.setAttribute('aria-live', 'polite');
  input.setAttribute('aria-describedby', help.id);
  const element = el('div', 'nickname-field', el('div', 'field-head', label, count), input, help);

  let composing = false;
  let current = '';
  type Problem = 'wrong' | 'offensive';
  let problem: Problem | null = null;
  const problemOf = (name: string | null): Problem | null => (name === null ? 'wrong' : isOffensive(name) ? 'offensive' : null);
  const complain = (next: Problem | null) => {
    problem = next;
    help.textContent = vi.nickname[next ?? 'help'];
    element.classList.toggle('is-wrong', next !== null);
    input.setAttribute('aria-invalid', String(next !== null));
  };
  const measure = () => {
    const length = nicknameLength(input.value.normalize('NFC').trim());
    count.textContent = `${length}/${NICKNAME_MAX}`;
    count.classList.toggle('is-over', length > NICKNAME_MAX);
  };
  const commit = () => {
    if (composing) return false;
    const name = cleanNickname(input.value);
    const found = problemOf(name);
    complain(found);
    if (name === null || found) return false;
    if (input.value !== name) input.value = name;
    measure();
    if (name !== current) {
      current = name;
      onName(name);
    }
    return true;
  };

  input.addEventListener('compositionstart', () => (composing = true));
  input.addEventListener('compositionend', () => {
    composing = false;
    measure();
  });
  input.addEventListener('input', () => {
    measure();
    if (composing || !problem) return;
    // Words on the way to a harmless one are nobody's business: only a message that is there may stay.
    const now = problemOf(cleanNickname(input.value));
    complain(now === 'offensive' && problem !== now ? null : now);
  });
  input.addEventListener('keydown', (event) => {
    // While a word is being composed, Enter only accepts that word. Safari reports it as key 229.
    if (event.key !== 'Enter' || event.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    if (commit()) onEnter();
  });
  input.addEventListener('blur', () => {
    composing = false;
    commit();
  });

  return {
    element,
    show(nickname, force = false) {
      if (document.activeElement === input && !force) return;
      current = nickname;
      input.value = nickname;
      complain(null);
      measure();
    },
    commit,
    focus: () => input.focus(),
  };
}
