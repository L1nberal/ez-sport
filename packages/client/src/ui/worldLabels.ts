import { CAMPUS, type Zone } from '@racket/shared';
import { type PerspectiveCamera, Vector3 } from 'three';
import { vi } from '../i18n/vi.ts';
import { el, onPress } from './dom.ts';
import { createZoneIcon, zoneColor } from './icons.ts';

/** Space kept to the edges of the screen and between labels, in pixels. */
const EDGE = 12;
const GAP = 6;
const NEAR = 24;
const FAR = 60;
const FAINTEST = 0.55;

interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}
const overlap = (a: Box, b: Box) =>
  a.left < b.right + GAP && b.left < a.right + GAP && a.top < b.bottom + GAP && b.top < a.bottom + GAP;

export interface WorldLabels {
  /** Call after drawing, when the camera's matrices are up to date. `inside` is the zone the player stands in. */
  update(camera: PerspectiveCamera, inside: Zone | null, dt: number): void;
}

/** Buttons that float over each arena and stall. They never cover `keepClear`. */
export function createWorldLabels(
  parent: HTMLElement,
  keepClear: readonly HTMLElement[],
  onRunTo: (x: number, z: number) => void,
): WorldLabels {
  const layer = el('div', 'labels');
  parent.prepend(layer);
  const labels = CAMPUS.zones.map((zone) => {
    const button = el('button', 'label', createZoneIcon(zone.id, 22), el('span', '', vi.zones[zone.id].name));
    button.setAttribute('aria-label', vi.zones[zone.id].runTo);
    button.style.setProperty('--accent', zoneColor(zone.id));
    onPress(button, () => onRunTo(zone.x, zone.z));
    layer.append(button);
    // Over the front of an arena, clear of its sign; over the ring beside a stall.
    const arena = CAMPUS.arenas.find((a) => a.id === zone.id);
    const anchor = arena
      ? new Vector3(zone.x + (arena.x - zone.x) * 0.4, arena.height + 1.1, zone.z + (arena.z - zone.z) * 0.4)
      : new Vector3(zone.x, 1.1, zone.z);
    return { zone, button, anchor, width: 0, height: 0, push: 0, opacity: -1, shown: false };
  });

  let screen = { width: 0, height: 0 };
  let taken: Box[] = [];
  const measure = () => {
    screen = { width: parent.clientWidth, height: parent.clientHeight };
    taken = keepClear.map((e) => e.getBoundingClientRect());
    for (const label of labels) {
      label.width = label.button.offsetWidth;
      label.height = label.button.offsetHeight;
    }
  };
  const observer = new ResizeObserver(measure);
  for (const e of [parent, ...keepClear, ...labels.map((l) => l.button)]) observer.observe(e);
  measure();

  const point = new Vector3();
  return {
    update(camera, inside, dt) {
      const placed = [...taken];
      for (const label of labels) {
        point.copy(label.anchor).applyMatrix4(camera.matrixWorldInverse);
        const distance = -point.z;
        const visible = distance > 2 && inside !== label.zone;
        if (visible !== label.shown) {
          label.shown = visible;
          label.button.classList.toggle('is-open', visible);
          label.push = 0;
        }
        if (distance <= 2) continue;

        point.applyMatrix4(camera.projectionMatrix);
        const { width, height } = label;
        const clamp = (value: number, max: number) => Math.min(Math.max(value, EDGE), Math.max(EDGE, max - EDGE));
        const x = clamp((point.x * 0.5 + 0.5) * screen.width - width / 2, screen.width - width);
        const y = clamp((0.5 - point.y * 0.5) * screen.height - height, screen.height - height);

        // Slides down past whatever is in the way, or up when there is no room left below.
        const slide = (direction: 1 | -1) => {
          let top = y;
          for (let i = 0; i < placed.length; i++) {
            const other = placed[i]!;
            if (!overlap({ left: x, right: x + width, top, bottom: top + height }, other)) continue;
            top = direction > 0 ? other.bottom + GAP + 0.5 : other.top - GAP - 0.5 - height;
            i = -1;
          }
          return top;
        };
        let top = visible ? slide(1) : y;
        if (top + height > screen.height - EDGE / 2) top = slide(-1);
        const covers = taken.some((t) => overlap({ left: x, right: x + width, top: y + label.push, bottom: y + label.push + height }, t));
        label.push = covers ? top - y : label.push + (top - y - label.push) * (1 - Math.exp(-14 * dt));
        label.push = clamp(y + label.push, screen.height - height) - y; // the smoothing must not leave the screen
        if (visible) placed.push({ left: x, right: x + width, top, bottom: top + height });

        label.button.style.transform = `translate3d(${x.toFixed(1)}px, ${(y + label.push).toFixed(1)}px, 0)`;
        const fade = Math.min(Math.max((distance - NEAR) / (FAR - NEAR), 0), 1);
        const opacity = Math.round((1 - fade * (1 - FAINTEST)) * 20) / 20;
        if (opacity !== label.opacity) {
          label.opacity = opacity;
          label.button.style.setProperty('--fade', String(opacity));
        }
      }
    },
  };
}
