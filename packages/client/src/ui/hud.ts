import type { Look } from '@racket/shared';
import { vi } from '../i18n/vi.ts';
import { HAIRS, SHIRTS } from '../world/chibi/colors.ts';
import { drawFace } from '../world/chibi/face.ts';
import { PALETTE } from '../world/palette.ts';
import { css, el } from './dom.ts';

function paintPortrait(canvas: HTMLCanvasElement, look: Look): void {
  const ctx = canvas.getContext('2d')!;
  const { hair: hairHex, eyes } = HAIRS[look.hairColor];
  const { shirt, trim } = SHIRTS[look.shirt];
  const hair = css(hairHex);
  const blob = (x: number, y: number, rx: number, ry: number, color: string, turn = 0) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
    ctx.fill();
  };
  const arc = (y: number, rx: number, ry: number, from: number, to: number, width: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.ellipse(72, y, rx, ry, 0, Math.PI * from, Math.PI * to);
    ctx.stroke();
  };
  const sky = ctx.createLinearGradient(0, 0, 0, 144);
  sky.addColorStop(0, css(PALETTE.badmintonLight));
  sky.addColorStop(1, css(PALETTE.badminton));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 144, 144);

  if (look.hair === 'ponytail') blob(124, 76, 16, 34, hair, -0.35);
  if (look.hair === 'bun') blob(72, 14, 22, 18, hair);
  if (look.hair === 'spiky') for (const [x, y, turn] of [[22, 40, -0.8], [46, 18, -0.4], [74, 12, 0.1], [100, 20, 0.5], [122, 42, 0.8]] as const) blob(x, y, 11, 20, hair, turn);
  if (look.hair === 'bob') blob(72, 88, 62, 48, hair);
  blob(72, 154, 40, 34, css(shirt));
  arc(124, 22, 8, 0, 1, 6, css(trim));
  blob(72, 72, 58, 57, hair);
  blob(72, 82, 48, 46, css(PALETTE.skin));
  ctx.drawImage(drawFace(look.expression, eyes, false), 14, 41, 116, 87);
  for (const [x, turn] of [[34, 0.5], [53, 0.2], [72, 0], [91, -0.2], [110, -0.5]] as const) blob(x, 44, 12, 15, hair, turn);

  if (look.hair === 'spiky') arc(74, 55, 46, 1.13, 1.87, 9, '#ffffff');
  if (look.hair === 'bun') arc(30, 18, 6, 0, 1, 6, css(PALETTE.fishball));
  if (look.hair === 'bob') blob(112, 46, 9, 5, css(PALETTE.gold), -0.5);
  if (look.hair === 'cap') {
    ctx.fillStyle = css(PALETTE.fishball);
    ctx.beginPath();
    ctx.ellipse(72, 46, 60, 42, 0, Math.PI, 0);
    ctx.fill();
    blob(72, 47, 50, 9, '#ffffff');
  } else if (look.hair === 'conical-hat') {
    ctx.fillStyle = '#f2dba4';
    ctx.beginPath();
    ctx.moveTo(72, -4);
    ctx.lineTo(146, 46);
    ctx.quadraticCurveTo(72, 62, -2, 46);
    ctx.fill();
    arc(40, 74, 12, 0.02, 0.98, 4, '#c9a865');
  }
}

export interface Hud {
  /** The parts that labels must not cover. */
  readonly keepClear: readonly HTMLElement[];
  /** Whose name and picture the card shows. */
  show(nickname: string, look: Look): void;
  /** The controls have been understood: takes the key hints away. */
  hideHints(): void;
}

export function createHud(parent: HTMLElement): Hud {
  const portrait = el('canvas', 'portrait');
  portrait.width = portrait.height = 144;
  portrait.setAttribute('aria-hidden', 'true');
  const name = el('p', 'status-name');
  const card = el('div', 'status-card glass', portrait, el('div', 'status-text', name, el('p', 'status-place', vi.hud.campus)));
  const hints = el(
    'div',
    'hints glass is-open',
    ...Object.values(vi.hints).map(({ key, action }) => el('span', 'hint', el('kbd', '', key), action)),
  );
  parent.append(card, hints);
  return {
    keepClear: [card, hints],
    show(nickname, look) {
      name.textContent = nickname;
      paintPortrait(portrait, look);
    },
    hideHints: () => hints.classList.remove('is-open'),
  };
}
