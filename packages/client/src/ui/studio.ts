import { EXPRESSIONS, HAIR_COLORS, HAIR_STYLES, type Look, randomLook, randomNickname, type Save, SHIRT_COLORS } from '@racket/shared';
import { vi } from '../i18n/vi.ts';
import { HAIRS } from '../world/chibi/colors.ts';
import { css, el, onPress } from './dom.ts';
import { createNicknameField } from './nicknameField.ts';
import { createPicture, paintPortrait, paintShirt } from './portrait.ts';

type Profile = Pick<Save, 'nickname' | 'look'>;
const TABS = ['hair', 'expression', 'shirt', 'nickname'] as const;
type Tab = (typeof TABS)[number];

export interface StudioHandlers {
  /** The player as saved now. */
  current(): Profile;
  /** Each choice takes effect and is saved at once. */
  change(change: Partial<Profile>): void;
  /** Turns the character by a drag, in pixels. */
  turn(dx: number): void;
  onToggle(open: boolean): void;
}

export interface Studio {
  readonly isOpen: boolean;
  open(): void;
  close(): void;
  /** The player changed somewhere else. */
  refresh(): void;
  /** Pixels by which the middle of the free part of the screen differs from the middle of the screen. */
  readonly offset: { readonly x: number; readonly y: number };
}

/** One choice out of a few, with pictures. The browser's own radio buttons do the keyboard part. */
function choices<T extends string>(
  name: string,
  title: string,
  options: readonly T[],
  texts: Readonly<Record<T, string>>,
  paint: (option: T) => HTMLElement,
  choose: (option: T) => void,
  captions: boolean,
) {
  const inputs = options.map((option) => {
    const input = el('input', 'choice-input');
    input.type = 'radio';
    input.name = name;
    input.value = option;
    input.setAttribute('aria-label', texts[option]);
    input.addEventListener('change', () => input.checked && choose(option));
    return input;
  });
  const holders = options.map(() => el('span', 'choice-picture'));
  const group = el(
    'div',
    `choices ${captions ? '' : 'choices-small'}`,
    ...options.map((option, i) => el('label', 'choice', inputs[i]!, holders[i]!, ...(captions ? [el('span', 'choice-name', texts[option])] : []))),
  );
  group.setAttribute('role', 'radiogroup');
  group.setAttribute('aria-label', title);
  return {
    group,
    show(selected: T) {
      options.forEach((option, i) => {
        inputs[i]!.checked = option === selected;
        holders[i]!.replaceChildren(paint(option));
      });
    },
    focus: () => inputs.find((input) => input.checked)?.focus(),
  };
}

/** Beside the real character in the campus: hair, face, shirt and nickname. */
export function createStudio(parent: HTMLElement, handlers: StudioHandlers): Studio {
  const look = (part: Partial<Look>) => ({ look: { ...handlers.current().look, ...part } });
  const picture = (part: Partial<Look>) => {
    const canvas = createPicture('choice-canvas');
    paintPortrait(canvas, { ...handlers.current().look, ...part });
    return canvas;
  };
  const change = (part: Partial<Look>) => handlers.change(look(part));
  const hair = choices('hair', vi.studio.tabs.hair, HAIR_STYLES, vi.studio.hair, (id) => picture({ hair: id }), (id) => change({ hair: id }), true);
  const hairColor = choices(
    'hair-color',
    vi.studio.hairColorTitle,
    HAIR_COLORS,
    vi.studio.hairColor,
    (id) => {
      const swatch = el('span', 'swatch');
      swatch.style.backgroundColor = css(HAIRS[id].hair);
      return swatch;
    },
    (id) => change({ hairColor: id }),
    false,
  );
  const face = choices('expression', vi.studio.tabs.expression, EXPRESSIONS, vi.studio.expression, (id) => picture({ expression: id }), (id) => change({ expression: id }), true);
  const shirt = choices(
    'shirt',
    vi.studio.tabs.shirt,
    SHIRT_COLORS,
    vi.studio.shirt,
    (id) => {
      const canvas = createPicture('choice-canvas');
      paintShirt(canvas, id);
      return canvas;
    },
    (id) => change({ shirt: id }),
    true,
  );
  const nickname = createNicknameField(
    (name) => handlers.change({ nickname: name }),
    () => close(),
  );

  const pages: Record<Tab, HTMLElement> = {
    hair: el('div', 'studio-page', el('div', 'hair-colors', el('p', 'field-label', vi.studio.hairColorTitle), hairColor.group), hair.group),
    expression: el('div', 'studio-page', face.group),
    shirt: el('div', 'studio-page', shirt.group),
    nickname: el('div', 'studio-page', nickname.element),
  };
  const tabs = TABS.map((id) => {
    const tab = el('button', 'studio-tab', vi.studio.tabs[id]);
    tab.id = `tab-${id}`;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', `page-${id}`);
    pages[id].id = `page-${id}`;
    pages[id].setAttribute('role', 'tabpanel');
    pages[id].setAttribute('aria-labelledby', tab.id);
    onPress(tab, () => select(id));
    return tab;
  });
  const bar = el('div', 'studio-tabs', ...tabs);
  bar.setAttribute('role', 'tablist');
  bar.addEventListener('keydown', (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    select(TABS[(TABS.indexOf(shown) + step + TABS.length) % TABS.length]!);
    tabs[TABS.indexOf(shown)]!.focus();
  });

  const title = el('h2', 'studio-title', vi.studio.title);
  title.id = 'studio-title';
  const random = el('button', 'action studio-random', vi.studio.random);
  const done = el('button', 'action studio-done', vi.studio.done);
  const panel = el('section', 'studio-panel', title, bar, el('div', 'studio-pages', ...Object.values(pages)), el('div', 'studio-foot', random, done));
  const stand = el('div', 'studio-stand', el('p', 'studio-hint glass', vi.studio.turn));
  const element = el('div', 'studio', stand, panel);
  element.setAttribute('role', 'dialog');
  element.setAttribute('aria-labelledby', title.id);
  element.inert = true;
  parent.append(element);

  let shown: Tab = 'hair';
  let open = false;
  let before: Element | null = null;
  const paint = () => {
    const { look: now, nickname: name } = handlers.current();
    if (shown === 'hair') {
      hair.show(now.hair);
      hairColor.show(now.hairColor);
    } else if (shown === 'expression') face.show(now.expression);
    else if (shown === 'shirt') shirt.show(now.shirt);
    else nickname.show(name);
  };
  function select(id: Tab): void {
    shown = id;
    TABS.forEach((tab, i) => {
      tabs[i]!.setAttribute('aria-selected', String(tab === id));
      tabs[i]!.tabIndex = tab === id ? 0 : -1;
      pages[tab].hidden = tab !== id;
    });
    paint();
  }
  function close(): void {
    if (!open) return;
    open = false;
    element.classList.remove('is-open');
    if (element.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
    element.inert = true;
    delete document.documentElement.dataset.studio;
    for (const other of parent.children) if (other instanceof HTMLElement && hidden.has(other)) other.inert = false;
    hidden.clear();
    handlers.onToggle(false);
    if (before instanceof HTMLElement && before !== document.body) before.focus({ preventScroll: true });
  }
  /** Parts of the interface that were taken away while the studio is open. */
  const hidden = new Set<HTMLElement>();

  onPress(random, () => {
    // On the page with the name, a new name; everywhere else, a new look.
    if (shown === 'nickname') {
      handlers.change({ nickname: randomNickname(Math.random) });
      nickname.show(handlers.current().nickname, true);
    } else handlers.change({ look: randomLook(Math.random) });
  });
  onPress(done, () => {
    if (shown !== 'nickname' || nickname.commit()) close();
    else nickname.focus();
  });
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && open && !event.isComposing && event.keyCode !== 229) close();
  });

  let pointer: number | null = null;
  let lastX = 0;
  stand.addEventListener('pointerdown', (event) => {
    if (pointer !== null || event.button !== 0) return;
    pointer = event.pointerId;
    lastX = event.clientX;
    stand.setPointerCapture(pointer);
  });
  stand.addEventListener('pointermove', (event) => {
    if (event.pointerId !== pointer) return;
    handlers.turn(event.clientX - lastX);
    lastX = event.clientX;
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    stand.addEventListener(type, (event) => {
      if (event.pointerId === pointer) pointer = null;
    });
  }

  select('hair');
  return {
    close,
    get isOpen() {
      return open;
    },
    get offset() {
      const [width, height] = [parent.clientWidth, parent.clientHeight];
      const wide = panel.offsetWidth > width * 0.75; // at the bottom instead of the side
      return wide ? { x: 0, y: panel.offsetHeight / 2 } : { x: (width - panel.offsetLeft) / 2, y: 0 };
    },
    open() {
      if (open) return;
      open = true;
      before = document.activeElement;
      for (const other of parent.children) {
        if (!(other instanceof HTMLElement) || other === element || other.inert || other.matches('.recovery, .rotate, .toast, dialog')) continue;
        other.inert = true;
        hidden.add(other);
      }
      element.inert = false;
      document.documentElement.dataset.studio = 'open';
      element.classList.add('is-open');
      select('hair');
      handlers.onToggle(true);
      tabs[0]!.focus({ preventScroll: true });
    },
    refresh() {
      if (open) paint();
    },
  };
}
