import { ASSETS } from '../assets/manifest.ts';
import { vi } from '../i18n/vi.ts';
import { createDialog, type Dialog } from './dialog.ts';
import { el, onPress } from './dom.ts';

interface Credit {
  readonly title: string;
  readonly author: string;
  readonly licence: string;
  readonly source: string;
}

/** What the game is, and everything in it that others made. */
export function createCreditsPanel(parent: HTMLElement, onToggle: (open: boolean) => void): Dialog {
  const title = el('h2', 'panel-title', vi.credits.title);
  title.id = 'credits-title';
  const row = (credit: Credit) =>
    el(
      'li',
      'credit',
      el('span', 'credit-title', credit.title),
      el('span', 'credit-licence', credit.licence),
      el('span', 'credit-author', credit.author),
      el('span', 'credit-source', credit.source),
    );
  const section = (heading: string, credits: readonly Credit[]) => [
    el('h3', 'credits-heading', heading),
    el('ul', 'credits-list', ...credits.map(row)),
  ];
  const text = el(
    'div',
    'credits-text',
    el('p', 'panel-about', vi.credits.about),
    ...section(vi.credits.models, ASSETS),
    ...section(vi.credits.software, vi.credits.parts),
  );
  const button = el('button', 'action', vi.panel.close);
  button.autofocus = true;
  const dialog = createDialog(parent, title, el('div', 'panel-card credits', title, text, button), onToggle);
  onPress(button, dialog.close);
  return dialog;
}
