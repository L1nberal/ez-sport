import { vi } from '../i18n/vi.ts';
import { createDialog } from './dialog.ts';
import { el, onPress } from './dom.ts';

export interface PausePanel {
  readonly isOpen: boolean;
  open(): void;
  /** Away without an answer: something else covers the game. */
  hide(): void;
}

/** The match stands still. Giving up asks once more. */
export function createPausePanel(parent: HTMLElement, sound: HTMLElement, onAnswer: (answer: 'resume' | 'guide' | 'giveUp') => void): PausePanel {
  const title = el('h2', 'panel-title', vi.pause.title);
  title.id = 'pause-title';
  const resume = el('button', 'action pause-resume', vi.pause.resume);
  const guide = el('button', 'action pause-guide', vi.pause.guide);
  const giveUp = el('button', 'action pause-give-up', vi.pause.giveUp);
  const first = el('div', 'pause-buttons', resume, guide, giveUp);
  const sure = el('button', 'action pause-give-up', vi.pause.sure);
  const back = el('button', 'action pause-resume', vi.pause.back);
  const second = el('div', 'pause-buttons', el('p', 'panel-about', vi.pause.ask), back, sure);
  const card = el('div', 'panel-card pause', title, first, second, sound);
  let silent = false;
  let answer: 'resume' | 'guide' | 'giveUp' = 'resume';
  const dialog = createDialog(parent, title, card, (open) => {
    if (!open && !silent) onAnswer(answer);
  });
  const ask = (on: boolean) => {
    first.hidden = on;
    second.hidden = !on;
    title.textContent = on ? vi.pause.giveUp : vi.pause.title;
  };
  onPress(resume, dialog.close);
  onPress(guide, () => {
    answer = 'guide';
    dialog.close();
  });
  onPress(giveUp, () => {
    ask(true);
    back.focus();
  });
  onPress(back, () => {
    ask(false);
    resume.focus();
  });
  onPress(sure, () => {
    answer = 'giveUp';
    dialog.close();
  });
  return {
    get isOpen() {
      return dialog.isOpen;
    },
    open() {
      silent = false;
      answer = 'resume';
      ask(false);
      dialog.open();
      resume.focus();
    },
    hide() {
      silent = true;
      dialog.close();
    },
  };
}
