import { vi } from '../i18n/vi.ts';
import { el, onPress } from './dom.ts';
import { createGlyph } from './icons.ts';

/** A round button with a small menu below it. */
export function createMenuButton(parent: HTMLElement, onCredits: () => void): { readonly element: HTMLElement } {
  const button = el('button', 'round-button menu-button glass', createGlyph('menu', 26));
  button.setAttribute('aria-label', vi.menu.button);
  const credits = el('button', 'menu-item', vi.menu.credits);
  const menu = el('div', 'menu glass', credits);
  menu.id = 'menu';
  button.setAttribute('aria-controls', menu.id);
  parent.append(button, menu);

  const show = (open: boolean) => {
    menu.classList.toggle('is-open', open);
    button.setAttribute('aria-expanded', String(open));
  };
  const isOpen = () => menu.classList.contains('is-open');
  show(false);

  onPress(button, () => show(!isOpen()));
  onPress(credits, (event) => {
    if (event.detail === 0) button.focus(); // keyboard: come back here after the dialog
    show(false);
    onCredits();
  });
  window.addEventListener('pointerdown', (event) => {
    if (isOpen() && !menu.contains(event.target as Node) && !button.contains(event.target as Node)) show(false);
  });
  window.addEventListener('keydown', (event) => {
    if (event.code !== 'Escape' || !isOpen()) return;
    if (menu.contains(document.activeElement)) button.focus();
    show(false);
  });
  return { element: button };
}
