import { cleanNickname, NICKNAME_MAX, nicknameLength } from '@racket/shared';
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
  const complain = (wrong: boolean) => {
    help.textContent = wrong ? vi.nickname.wrong : vi.nickname.help;
    element.classList.toggle('is-wrong', wrong);
    input.setAttribute('aria-invalid', String(wrong));
  };
  const measure = () => {
    const length = nicknameLength(input.value.normalize('NFC').trim());
    count.textContent = `${length}/${NICKNAME_MAX}`;
    count.classList.toggle('is-over', length > NICKNAME_MAX);
  };
  const commit = () => {
    if (composing) return false;
    const name = cleanNickname(input.value);
    complain(name === null);
    if (name === null) return false;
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
    if (!composing && element.classList.contains('is-wrong')) complain(cleanNickname(input.value) === null);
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
      complain(false);
      measure();
    },
    commit,
    focus: () => input.focus(),
  };
}
