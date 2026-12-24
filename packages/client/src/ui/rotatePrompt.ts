import { vi } from '../i18n/vi.ts';
import { el } from './dom.ts';

/** Asks to turn an upright phone. `onChange` hears whether it covers the game. */
export function createRotatePrompt(parent: HTMLElement, onChange: (covering: boolean) => void): void {
  const element = el('div', 'rotate', el('div', 'rotate-phone', el('div', 'rotate-screen')), el('p', 'rotate-text', vi.rotate));
  element.setAttribute('role', 'status');
  parent.append(element);
  const upright = window.matchMedia('(orientation: portrait) and (pointer: coarse)');
  const update = () => {
    element.classList.toggle('is-open', upright.matches);
    onChange(upright.matches);
  };
  upright.addEventListener('change', update);
  update();
}
