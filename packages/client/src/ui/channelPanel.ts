import { vi } from '../i18n/vi.ts';
import type { Online } from '../net/online.ts';
import { createDialog, type Dialog } from './dialog.ts';
import { el, onPress } from './dom.ts';

const nameOf = (channel: number) => `${vi.channels.name} ${channel}`;

/** One channel: its name, how full it is, and a way in. */
function createRow(channel: number, onGo: () => void) {
  const fill = el('span', 'channel-fill');
  const count = el('span', 'channel-count');
  const mark = el('span', 'channel-mark');
  const go = el('button', 'action channel-go', vi.channels.go);
  const name = el('strong', 'channel-name', nameOf(channel));
  name.id = `channel-${channel}`;
  go.setAttribute('aria-describedby', name.id);
  onPress(go, onGo);
  const element = el('li', 'channel', name, count, el('span', 'channel-bar', fill), el('span', 'channel-end', mark, go));
  return {
    element,
    show(people: number, size: number, own: boolean) {
      const full = people >= size;
      count.textContent = `${people}/${size}`;
      fill.style.transform = `scaleX(${Math.min(1, people / size)})`;
      element.classList.toggle('is-own', own);
      element.classList.toggle('is-full', full);
      mark.textContent = own ? vi.channels.own : full ? vi.channels.full : '';
      mark.hidden = !own && !full;
      go.hidden = own || full;
    },
  };
}

/** Friends agree on a channel here to meet. */
export function createChannelPanel(parent: HTMLElement, online: Online, say: (message: string) => void, onToggle: (open: boolean) => void): Dialog {
  const title = el('h2', 'panel-title', vi.channels.title);
  title.id = 'channels-title';
  const about = el('p', 'panel-about');
  const list = el('ul', 'channel-list');
  const problem = el('p', 'channel-problem');
  problem.setAttribute('role', 'status');
  const close = el('button', 'action', vi.panel.close);
  close.autofocus = true;
  const dialog = createDialog(parent, title, el('div', 'panel-card channels', title, about, list, problem, close), onToggle);
  onPress(close, dialog.close);

  const rows = new Map<number, ReturnType<typeof createRow>>();
  /** Asked for, and not answered yet. */
  let wanted: number | null = null;
  const refresh = () => {
    const connected = online.state === 'online' || online.state === 'returning';
    about.textContent = connected ? vi.channels.about : vi.channels.alone;
    const focused = list.contains(document.activeElement);
    const channels = connected ? online.channels : [];
    for (const [channel, row] of rows) {
      if (channels.some(([number]) => number === channel)) continue;
      row.element.remove();
      rows.delete(channel);
    }
    channels.forEach(([channel, people], i) => {
      let row = rows.get(channel);
      if (!row) {
        row = createRow(channel, () => {
          if (wanted !== null || online.state !== 'online') return;
          problem.textContent = '';
          wanted = channel;
          online.go(channel);
        });
        rows.set(channel, row);
        list.insertBefore(row.element, list.children[i] ?? null);
      }
      row.show(people, online.size, channel === online.channel);
    });
    // The button that had the focus may be gone.
    if (focused && !(document.activeElement instanceof HTMLButtonElement && document.activeElement.offsetParent)) close.focus();
  };

  online.onNews(() => {
    if (online.state !== 'online') wanted = null;
    else if (wanted !== null && online.channel === wanted) {
      say(`${vi.channels.moved} ${nameOf(wanted)}`);
      wanted = null;
      dialog.close();
    }
    if (dialog.isOpen) refresh();
  });
  online.onFull(() => {
    if (wanted === null) return;
    wanted = null;
    problem.textContent = vi.channels.filled;
  });

  return {
    element: dialog.element,
    close: dialog.close,
    get isOpen() {
      return dialog.isOpen;
    },
    open() {
      problem.textContent = '';
      refresh();
      dialog.open();
    },
  };
}
