import { vi } from '../i18n/vi.ts';
import { el, onPress } from './dom.ts';

export type GuideStep = keyof typeof vi.guide.steps;
export const GUIDE_STEPS = Object.keys(vi.guide.steps) as GuideStep[];

export interface MatchGuide {
  show(step: GuideStep): void;
  /** A word of praise, or what went wrong. */
  note(text: string): void;
  hide(): void;
}

/** One card at a time over the running court. It names the keys or the buttons, whichever are in use. */
export function createMatchGuide(parent: HTMLElement, onSkip: () => void, onReady: () => void): MatchGuide {
  const title = el('strong', 'guide-title');
  const keys = el('span', 'for-keys');
  const touch = el('span', 'for-touch');
  const note = el('p', 'guide-note');
  const text = el('div', 'guide-text', title, el('p', 'guide-how', keys, touch), note);
  text.setAttribute('role', 'status');
  const dots = GUIDE_STEPS.map(() => el('i', 'guide-dot'));
  const skip = el('button', 'action guide-skip', vi.guide.skip);
  const ready = el('button', 'action guide-ready', vi.guide.ready);
  const element = el('div', 'guide glass', el('div', 'guide-dots', ...dots), text, el('div', 'guide-buttons', skip, ready));
  element.inert = true;
  parent.append(element);
  onPress(skip, onSkip);
  onPress(ready, onReady);
  return {
    show(step) {
      const words = vi.guide.steps[step];
      title.textContent = words.title;
      keys.textContent = words.keys;
      touch.textContent = words.touch;
      note.textContent = '';
      const at = GUIDE_STEPS.indexOf(step);
      dots.forEach((dot, i) => dot.classList.toggle('is-done', i <= at));
      const last = at === GUIDE_STEPS.length - 1;
      ready.hidden = !last;
      element.inert = false;
      element.classList.add('is-open');
      if (last) ready.focus();
    },
    note(words) {
      note.textContent = words;
    },
    hide() {
      element.inert = true;
      element.classList.remove('is-open');
    },
  };
}
