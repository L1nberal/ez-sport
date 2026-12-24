import { MOOD_IDS, type MoodId, nextMood } from '@racket/shared';
import { vi } from '../i18n/vi.ts';
import { el, onPress } from './dom.ts';
import { createMoodIcon } from './icons.ts';

export interface MoodButton {
  readonly element: HTMLElement;
  set mood(id: MoodId);
}

/** Shows the time of day. Pressing it asks for the next one. */
export function createMoodButton(parent: HTMLElement, onChange: (id: MoodId) => void): MoodButton {
  const icons = new Map(MOOD_IDS.map((id) => [id, createMoodIcon(id, 30)]));
  const element = el('button', 'round-button mood-button glass', ...icons.values());
  parent.append(element);
  let current: MoodId = 'day';
  const show = (id: MoodId) => {
    current = id;
    for (const [key, icon] of icons) icon.classList.toggle('is-open', key === id);
    element.setAttribute('aria-label', vi.mood.button[id]);
  };
  show(current);
  onPress(element, () => {
    show(nextMood(current));
    onChange(current);
  });
  return {
    element,
    set mood(id: MoodId) {
      show(id);
    },
  };
}
