import type { Sound } from '../audio/sound.ts';
import { vi } from '../i18n/vi.ts';
import type { Store } from '../profile/store.ts';
import { createDialog, type Dialog } from './dialog.ts';
import { el, onPress } from './dom.ts';
import { createSoundControl } from './soundControl.ts';

/** How loud the game is, on the campus. */
export function createSoundPanel(parent: HTMLElement, store: Store, sound: Sound, onToggle: (open: boolean) => void): Dialog {
  const title = el('h2', 'panel-title', vi.sound.title);
  title.id = 'sound-title';
  const close = el('button', 'action', vi.panel.close);
  close.autofocus = true;
  const dialog = createDialog(parent, title, el('div', 'panel-card sound', title, createSoundControl(store, sound), close), onToggle);
  onPress(close, dialog.close);
  return dialog;
}
