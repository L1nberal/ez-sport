import type { Look, ShirtColor } from '@racket/shared';
import { HAIRS, SHIRTS } from '../world/chibi/colors.ts';
import { drawFace } from '../world/chibi/face.ts';
import { PALETTE } from '../world/palette.ts';
import { css } from './dom.ts';

/** Size of every picture in this file, in canvas pixels. */
const SIZE = 144;
export function createPicture(className: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  canvas.className = className;
  canvas.setAttribute('aria-hidden', 'true');
  return canvas;
}

/** The character's head and shoulders. */
export function paintPortrait(canvas: HTMLCanvasElement, look: Look): void {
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

/** A shirt on a clear background. */
export function paintShirt(canvas: HTMLCanvasElement, color: ShirtColor): void {
  const ctx = canvas.getContext('2d')!;
  const { shirt, trim, shorts } = SHIRTS[color];
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.fillStyle = css(shorts);
  ctx.beginPath();
  ctx.roundRect(42, 104, 60, 26, [0, 0, 10, 10]);
  ctx.fill();
  ctx.fillStyle = css(shirt);
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.16)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(52, 22);
  ctx.quadraticCurveTo(72, 42, 92, 22);
  ctx.lineTo(128, 42);
  ctx.lineTo(116, 70);
  ctx.lineTo(102, 63);
  ctx.lineTo(104, 112);
  ctx.quadraticCurveTo(72, 118, 40, 112);
  ctx.lineTo(42, 63);
  ctx.lineTo(28, 70);
  ctx.lineTo(16, 42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = ctx.fillStyle = css(trim);
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(52, 22);
  ctx.quadraticCurveTo(72, 42, 92, 22);
  ctx.moveTo(42, 97);
  ctx.quadraticCurveTo(72, 102, 102, 97);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(88, 62, 6, 0, Math.PI * 2);
  ctx.fill();
}
