import { el } from './dom.ts';

export type Tone = 'good' | 'bad' | 'plain';
export interface CallBanner {
  /** Shows a call in the middle of the picture for `seconds`. */
  show(title: string, detail: string, tone: Tone, seconds: number): void;
  /** Time goes on only while the match is drawn. */
  tick(dt: number): void;
  hide(): void;
}

/** What the umpire calls. */
export function createCallBanner(parent: HTMLElement): CallBanner {
  const title = el('strong', 'call-title');
  const detail = el('span', 'call-detail');
  const element = el('div', 'call', title, detail);
  element.setAttribute('role', 'status');
  parent.append(element);
  let left = 0;
  const hide = () => {
    left = 0;
    element.classList.remove('is-open');
  };
  return {
    show(text, more, tone, seconds) {
      title.textContent = text;
      detail.textContent = more;
      detail.hidden = more === '';
      element.dataset.tone = tone;
      element.classList.remove('is-open');
      void element.offsetWidth;
      element.classList.add('is-open');
      left = seconds;
    },
    tick(dt) {
      if (left <= 0) return;
      left -= dt;
      if (left <= 0) hide();
    },
    hide,
  };
}
