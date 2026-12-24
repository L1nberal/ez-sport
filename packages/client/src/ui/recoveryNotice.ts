import { vi } from '../i18n/vi.ts';
import type { LifecycleOptions } from '../engine/lifecycle.ts';
import { el, onPress } from './dom.ts';

export function createRecoveryNotice(parent: HTMLElement): LifecycleOptions['notice'] {
  const text = el('p', 'recovery-text');
  const spinner = el('div', 'spinner');
  const button = el('button', 'action', vi.recovery.retry);
  const element = el('div', 'recovery', el('div', 'recovery-card glass', spinner, text, button));
  element.setAttribute('role', 'alert');
  parent.append(element);
  let retry: (() => void) | null = null;
  onPress(button, () => retry?.());
  const show = (message: string, onRetry: (() => void) | null) => {
    text.textContent = message;
    retry = onRetry;
    button.hidden = !onRetry;
    spinner.hidden = onRetry !== null;
    element.classList.add('is-open');
  };
  return {
    recovering: () => show(vi.recovery.working, null),
    failed: (onRetry) => show(vi.recovery.failed, onRetry),
    hide: () => element.classList.remove('is-open'),
  };
}
