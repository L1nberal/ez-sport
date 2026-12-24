import { FULL_CHARGE, IDEAL_CHARGE } from '@racket/shared';
import { vi } from '../i18n/vi.ts';
import { el } from './dom.ts';

export interface ServeMeter {
  /** Ticks the button has been held; null when the player does not serve. */
  show(ticks: number | null): void;
}

/** How long the serve is held. Letting go in the bright part sends it where it should go. */
export function createServeMeter(parent: HTMLElement): ServeMeter {
  const fill = el('div', 'meter-fill');
  const best = el('div', 'meter-best');
  best.style.left = `${((IDEAL_CHARGE * 0.7) / FULL_CHARGE) * 100}%`;
  best.style.width = `${((IDEAL_CHARGE * 0.6) / FULL_CHARGE) * 100}%`;
  const element = el('div', 'meter glass', el('p', 'meter-text', vi.match.serve), el('div', 'meter-track', best, fill));
  parent.append(element);
  return {
    show(ticks) {
      element.classList.toggle('is-open', ticks !== null);
      fill.style.transform = `scaleX(${(ticks ?? 0) / FULL_CHARGE})`;
    },
  };
}
