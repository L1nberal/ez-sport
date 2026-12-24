import { vi } from '../i18n/vi.ts';
import { el, onPress } from './dom.ts';

export interface WelcomeCard {
  readonly isOpen: boolean;
  show(nickname: string): void;
  close(): void;
}

/** Greets a first visitor without getting in the way: the player can walk while it is open. */
export function createWelcomeCard(parent: HTMLElement, onClose: () => void, onChange: () => void): WelcomeCard {
  const name = el('strong', 'welcome-name');
  const change = el('button', 'action', vi.welcome.change);
  const play = el('button', 'action welcome-play', vi.welcome.play);
  const text = el('div', 'welcome-text', el('p', 'welcome-title', vi.welcome.title), el('p', '', el('span', '', vi.welcome.name), ' ', name));
  text.setAttribute('role', 'status');
  const element = el('div', 'welcome glass', text, el('div', 'welcome-buttons', change, play));
  element.inert = true;
  parent.append(element);
  let open = false;
  const close = () => {
    if (!open) return;
    open = false;
    element.classList.remove('is-open');
    element.inert = true;
    onClose();
  };
  onPress(play, close);
  onPress(change, () => {
    close();
    onChange();
  });
  return {
    get isOpen() {
      return open;
    },
    show(nickname) {
      name.textContent = nickname;
      if (open) return;
      open = true;
      element.inert = false;
      element.classList.add('is-open');
    },
    close,
  };
}
