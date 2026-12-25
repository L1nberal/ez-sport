import { VOLUME_MAX } from '@racket/shared';
import type { Sound } from '../audio/sound.ts';
import { vi } from '../i18n/vi.ts';
import type { Store } from '../profile/store.ts';
import { el, onPress } from './dom.ts';
import { createGlyph } from './icons.ts';

/** A switch for the sound and how loud it is. */
export function createSoundControl(store: Store, sound: Sound): HTMLElement {
  const [on, off] = [createGlyph('sound', 26), createGlyph('silent', 26)];
  const button = el('button', 'sound-switch', on, off);
  const slider = el('input', 'sound-volume');
  slider.type = 'range';
  slider.min = '0';
  slider.max = String(VOLUME_MAX);
  slider.setAttribute('aria-label', vi.sound.volume);
  const show = () => {
    const { muted, volume } = store.save;
    const silent = muted || volume === 0;
    on.hidden = silent;
    off.hidden = !silent;
    button.setAttribute('aria-label', silent ? vi.sound.unmute : vi.sound.mute);
    slider.value = String(muted ? 0 : volume);
  };
  onPress(button, () => {
    const { muted, volume } = store.save;
    if (muted || volume === 0) store.update({ muted: false, volume: volume || 7 });
    else store.update({ muted: true });
  });
  slider.addEventListener('input', () => {
    store.update({ volume: Number(slider.value), muted: false });
    sound.play('clear');
  });
  store.onChange(show);
  show();
  return el('div', 'sound-control', button, slider);
}
