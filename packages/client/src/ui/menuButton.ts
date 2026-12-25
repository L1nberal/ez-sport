import { vi } from '../i18n/vi.ts';
import { el, onPress } from './dom.ts';
import { createGlyph } from './icons.ts';

/** A round button with a small menu below it. */
export function createMenuButton(parent: HTMLElement, choices: { readonly code: () => void; readonly credits: () => void; readonly sound: () => void }): { readonly element: HTMLElement } {
  const button = el('button', 'round-button menu-button glass', createGlyph('menu', 26));
  button.setAttribute('aria-label', vi.menu.button);
  const items = (['code', 'credits', 'sound'] as const).map((id) => {
    const item = el('button', 'menu-item', vi.menu[id]);
    onPress(item, (event) => {
      if (event.detail === 0) button.focus(); // keyboard: come back here after the dialog
      show(false);
      choices[id]();
    });
    return item;
  });
  const menu = el('div', 'menu glass', ...items);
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
