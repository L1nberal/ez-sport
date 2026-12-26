import { CAMPUS, type Point } from '@racket/shared';
import { vi } from '../i18n/vi.ts';
import { PALETTE } from '../world/palette.ts';
import { css, el, onPress } from './dom.ts';
import { drawZoneIcon, zoneColor } from './icons.ts';
import { MAP_METRES, mapToWorld, worldToMap } from './mapView.ts';

export { mapToWorld, worldToMap } from './mapView.ts';

export interface MinimapState {
  readonly x: number;
  readonly z: number;
  readonly facing: number;
  readonly yaw: number;
  /** Points still ahead during an automatic run. */
  readonly path: readonly Point[];
  /** The other players. */
  readonly people: readonly MapDot[];
}

export interface MapDot {
  x: number;
  z: number;
  color: number;
}

export interface Minimap {
  readonly element: HTMLElement;
  update(state: MinimapState, time: number): void;
}

/** Everything that never changes, drawn once for each size. */
function drawCampus(width: number, ratio: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round((width * MAP_METRES.height * ratio) / MAP_METRES.width);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(ratio, ratio);
  const scale = width / MAP_METRES.width;
  const at = (x: number, z: number) => worldToMap({ x, z }, width);
  const rect = (x: number, z: number, w: number, d: number, color: string, radius = 0) => {
    const p = at(x - w / 2, z - d / 2);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(p.x, p.y, w * scale, d * scale, radius);
    ctx.fill();
  };
  const disc = (x: number, z: number, r: number, color: string) => {
    const p = at(x, z);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * scale, 0, Math.PI * 2);
    ctx.fill();
  };

  ctx.fillStyle = css(PALETTE.grass);
  ctx.fillRect(0, 0, width, canvas.height / ratio);
  const { bounds, plaza, fountain } = CAMPUS;
  for (const gate of CAMPUS.gates) {
    const edge = gate.z > 0 ? bounds.maxZ : bounds.minZ;
    rect(0, (gate.z + edge) / 2, bounds.maxX - bounds.minX, Math.abs(edge - gate.z), css(PALETTE.path));
  }
  for (const p of CAMPUS.paths) rect(p.x, p.z, p.width, p.depth, css(PALETTE.path));
  disc(plaza.x, plaza.z, plaza.radius, css(PALETTE.terracotta));
  disc(plaza.x, plaza.z, plaza.radius - 1.4, '#f8e9cb');
  disc(fountain.x, fountain.z, fountain.radius, css(PALETTE.white));
  disc(fountain.x, fountain.z, fountain.radius - 1, css(PALETTE.water));

  ctx.strokeStyle = css(PALETTE.iron);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const f of CAMPUS.fences) {
    const from = at(f.x1, f.z1);
    const to = at(f.x2, f.z2);
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
  }
  ctx.stroke();
  for (const t of CAMPUS.trees) disc(t.x, t.z, 1.9, css(PALETTE.leafDark));

  for (const a of CAMPUS.arenas) {
    if (a.shape === 'box') rect(a.x, a.z, a.width, a.depth, zoneColor(a.id), 3);
    else disc(a.x, a.z, a.radius, zoneColor(a.id));
    const p = at(a.x, a.z);
    drawZoneIcon(ctx, a.id, p.x, p.y, Math.max(15, 9.5 * scale));
  }
  for (const s of CAMPUS.stalls) {
    const p = at(s.x, s.z);
    drawZoneIcon(ctx, s.id, p.x, p.y, Math.max(11, 6 * scale));
  }
  return canvas;
}

/** A live map. Tapping it calls `onRunTo` with a place in the world. */
export function createMinimap(parent: HTMLElement, onRunTo: (x: number, z: number) => void): Minimap {
  const canvas = document.createElement('canvas');
  const element = el('button', 'minimap', canvas);
  element.setAttribute('aria-label', vi.map.label);
  parent.append(element);
  const ctx = canvas.getContext('2d')!;
  const ratio = Math.min(window.devicePixelRatio, 3);

  let width = 0;
  let campus: HTMLCanvasElement | null = null;
  let drawn = '';
  const resize = () => {
    const next = canvas.clientWidth;
    if (next === 0 || next === width) return;
    width = next;
    campus = drawCampus(width, ratio);
    canvas.width = campus.width;
    canvas.height = campus.height;
    drawn = '';
  };
  canvas.style.aspectRatio = `${MAP_METRES.width} / ${MAP_METRES.height}`;
  new ResizeObserver(resize).observe(canvas);
  resize();

  onPress(element, (event) => {
    if (event.detail === 0) {
      onRunTo(CAMPUS.spawn.x, CAMPUS.spawn.z); // pressed with the keyboard, so no place was chosen
      return;
    }
    const box = canvas.getBoundingClientRect();
    const place = mapToWorld({ x: event.clientX - box.left, y: event.clientY - box.top }, box.width);
    onRunTo(place.x, place.z);
  });

  return {
    element,
    update({ x, z, facing, yaw, path, people }, time) {
      if (!campus) return;
      const running = path.length > 0;
      const key = `${x.toFixed(2)} ${z.toFixed(2)} ${facing.toFixed(2)} ${yaw.toFixed(2)}${people.map((p) => ` ${Math.round(p.x * 4)} ${Math.round(p.z * 4)} ${p.color}`).join('')}`;
      if (!running && key === drawn) return;
      drawn = running ? '' : key;

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(campus, 0, 0);
      ctx.scale(ratio, ratio);
      const me = worldToMap({ x, z }, width);

      if (running) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.4;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.setLineDash([1, 5]);
        ctx.beginPath();
        ctx.moveTo(me.x, me.y);
        for (const point of path) {
          const p = worldToMap(point, width);
          ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
        ctx.setLineDash([]);
        const goal = worldToMap(path.at(-1)!, width);
        const pulse = (time * 1.2) % 1;
        ctx.strokeStyle = `rgba(244, 63, 94, ${1 - pulse})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(goal.x, goal.y, 3 + pulse * 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.arc(goal.x, goal.y, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }

      // What the camera sees.
      ctx.save();
      ctx.translate(me.x, me.y);
      ctx.rotate(-yaw);
      const cone = ctx.createRadialGradient(0, 0, 2, 0, 0, 30);
      cone.addColorStop(0, 'rgba(255, 255, 255, 0.7)');
      cone.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 30, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      for (const person of people) {
        const p = worldToMap(person, width);
        ctx.fillStyle = css(person.color);
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // The player.
      ctx.save();
      ctx.translate(me.x, me.y);
      ctx.rotate(Math.PI - facing);
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -7.5);
      ctx.lineTo(5.4, 5.4);
      ctx.lineTo(0, 2.8);
      ctx.lineTo(-5.4, 5.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    },
  };
}
