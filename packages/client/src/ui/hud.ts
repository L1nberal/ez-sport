import { vi } from '../i18n/vi.ts';
import { type ChibiLook, drawFace } from '../world/chibi.ts';
import { PALETTE } from '../world/palette.ts';
import { css, el } from './dom.ts';

function createPortrait(look: ChibiLook): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 144;
  canvas.className = 'portrait';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d')!;
  const blob = (x: number, y: number, rx: number, ry: number, color: string, turn = 0) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
    ctx.fill();
  };
  const sky = ctx.createLinearGradient(0, 0, 0, 144);
  sky.addColorStop(0, css(PALETTE.badmintonLight));
  sky.addColorStop(1, css(PALETTE.badminton));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 144, 144);
  const hair = css(look.hair);
  blob(72, 154, 40, 34, css(look.shirt));
  blob(72, 72, 58, 57, hair);
  blob(72, 82, 48, 46, css(PALETTE.skin));
  ctx.drawImage(drawFace(look.eyes).image as HTMLCanvasElement, 14, 41, 116, 87);
  for (const [x, turn] of [[34, 0.5], [53, 0.2], [72, 0], [91, -0.2], [110, -0.5]] as const) blob(x, 44, 12, 15, hair, turn);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.ellipse(72, 74, 55, 46, 0, Math.PI * 1.13, Math.PI * 1.87);
  ctx.stroke();
  return canvas;
}

export interface Hud {
  /** The parts that labels must not cover. */
  readonly keepClear: readonly HTMLElement[];
  /** The controls have been understood: takes the key hints away. */
  hideHints(): void;
}

export function createHud(parent: HTMLElement, look: ChibiLook): Hud {
  const card = el(
    'div',
    'status-card glass',
    createPortrait(look),
    el('div', 'status-text', el('p', 'status-name', vi.hud.guest), el('p', 'status-place', vi.hud.campus)),
  );
  const hints = el(
    'div',
    'hints glass is-open',
    ...Object.values(vi.hints).map(({ key, action }) => el('span', 'hint', el('kbd', '', key), action)),
  );
  parent.append(card, hints);
  return { keepClear: [card, hints], hideHints: () => hints.classList.remove('is-open') };
}
