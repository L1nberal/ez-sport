import type { MoodId, Zone } from '@racket/shared';
import { PALETTE } from '../world/palette.ts';
import { css } from './dom.ts';

type ZoneId = Zone['id'];

const circle = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number) => {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
};

const speaker = (ctx: CanvasRenderingContext2D) => {
  ctx.beginPath();
  ctx.moveTo(3, 9.2);
  ctx.lineTo(6.6, 9.2);
  ctx.lineTo(11.4, 4.8);
  ctx.lineTo(11.4, 19.2);
  ctx.lineTo(6.6, 14.8);
  ctx.lineTo(3, 14.8);
  ctx.fill();
};

/** White drawings on a 24 x 24 grid. `hole` is the colour behind them. */
const DRAWINGS: Record<ZoneId, (ctx: CanvasRenderingContext2D, hole: string) => void> = {
  badminton(ctx, hole) {
    ctx.translate(12, 12);
    ctx.rotate(0.6);
    ctx.beginPath();
    ctx.moveTo(-2.6, 3.6);
    ctx.lineTo(-6.4, -7);
    ctx.quadraticCurveTo(-4.4, -9, -2.6, -7.6);
    ctx.quadraticCurveTo(0, -10, 2.6, -7.6);
    ctx.quadraticCurveTo(4.4, -9, 6.4, -7);
    ctx.lineTo(2.6, 3.6);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 5, 3.6, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = hole;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const [x1, x2] of [[-0.9, -2.6], [0.9, 2.6]] as const) {
      ctx.moveTo(x1, 3.4);
      ctx.lineTo(x2, -6.6);
    }
    ctx.moveTo(-5, -2.6);
    ctx.lineTo(5, -2.6);
    ctx.stroke();
  },
  pickleball(ctx, hole) {
    circle(ctx, 12, 12, 8.6);
    ctx.fillStyle = hole;
    circle(ctx, 12, 12, 1.5);
    for (let i = 0; i < 6; i++) circle(ctx, 12 + Math.cos(i * 1.0472) * 5, 12 + Math.sin(i * 1.0472) * 5, 1.4);
  },
  tabletennis(ctx) {
    ctx.save();
    ctx.translate(10.6, 10.6);
    ctx.rotate(-Math.PI / 4);
    circle(ctx, 0, 0, 6.8);
    ctx.beginPath();
    ctx.roundRect(-1.7, 5, 3.4, 8, 1.4);
    ctx.fill();
    ctx.restore();
    circle(ctx, 19, 5.4, 2.3);
  },
  fishball(ctx) {
    ctx.translate(12, 12);
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.roundRect(-0.7, -11, 1.4, 22, 0.7);
    ctx.fill();
    for (const y of [-6, 0, 6]) circle(ctx, 0, y - 1, 3.5);
  },
  drinks(ctx) {
    ctx.beginPath();
    ctx.moveTo(6.6, 9.6);
    ctx.lineTo(17.4, 9.6);
    ctx.lineTo(15.9, 20.4);
    ctx.quadraticCurveTo(12, 21.8, 8.1, 20.4);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(5.4, 6.4, 13.2, 2.4, 1.2);
    ctx.fill();
    ctx.lineWidth = 1.7;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(12.4, 6.4);
    ctx.lineTo(13.4, 2.4);
    ctx.lineTo(16.4, 2.4);
    ctx.stroke();
  },
};

const GLYPHS = {
  jump(ctx: CanvasRenderingContext2D) {
    ctx.beginPath();
    ctx.moveTo(5, 11.5);
    ctx.lineTo(12, 4.5);
    ctx.lineTo(19, 11.5);
    ctx.moveTo(5, 19);
    ctx.lineTo(12, 12);
    ctx.lineTo(19, 19);
    ctx.stroke();
  },
  menu(ctx: CanvasRenderingContext2D) {
    ctx.beginPath();
    for (const y of [6.5, 12, 17.5]) {
      ctx.moveTo(5, y);
      ctx.lineTo(19, y);
    }
    ctx.stroke();
  },
  sound(ctx: CanvasRenderingContext2D) {
    speaker(ctx);
    ctx.lineWidth = 1.8;
    for (const r of [4.6, 8.6]) {
      ctx.beginPath();
      ctx.arc(12, 12, r, -0.85, 0.85);
      ctx.stroke();
    }
  },
  silent(ctx: CanvasRenderingContext2D) {
    speaker(ctx);
    ctx.beginPath();
    ctx.moveTo(15.5, 9);
    ctx.lineTo(21, 15);
    ctx.moveTo(21, 9);
    ctx.lineTo(15.5, 15);
    ctx.stroke();
  },
  info(ctx: CanvasRenderingContext2D) {
    circle(ctx, 12, 5, 2);
    ctx.beginPath();
    ctx.moveTo(12, 11);
    ctx.lineTo(12, 19.5);
    ctx.stroke();
  },
};

/** A gold coin with a shuttlecock's round nose. */
export function createCoinIcon(size: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size * 3;
  canvas.style.width = canvas.style.height = `${size}px`;
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d')!;
  ctx.scale(size / 8, size / 8);
  ctx.fillStyle = '#c47f12';
  circle(ctx, 12, 12.6, 11);
  ctx.fillStyle = '#ffc93c';
  circle(ctx, 12, 11.4, 10.6);
  ctx.fillStyle = '#f0a51e';
  circle(ctx, 12, 11.4, 7.8);
  ctx.fillStyle = '#fff3c4';
  circle(ctx, 12, 14.4, 2.6);
  ctx.beginPath();
  ctx.moveTo(9.8, 12.6);
  ctx.lineTo(7.6, 6.4);
  ctx.lineTo(16.4, 6.4);
  ctx.lineTo(14.2, 12.6);
  ctx.fill();
  return canvas;
}

/** A plain white sign for a button. */
export function createGlyph(name: keyof typeof GLYPHS, size: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size * 3;
  canvas.style.width = canvas.style.height = `${size}px`;
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d')!;
  ctx.scale(size / 8, size / 8);
  ctx.strokeStyle = ctx.fillStyle = '#ffffff';
  ctx.lineWidth = 3.4;
  ctx.lineCap = ctx.lineJoin = 'round';
  GLYPHS[name](ctx);
  return canvas;
}

const MOOD_DRAWINGS: Record<MoodId, (ctx: CanvasRenderingContext2D) => void> = {
  day(ctx) {
    ctx.fillStyle = ctx.strokeStyle = '#ffd84d';
    circle(ctx, 12, 12, 4.8);
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const [x, y] = [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)];
      ctx.moveTo(12 + x * 7.6, 12 + y * 7.6);
      ctx.lineTo(12 + x * 9.8, 12 + y * 9.8);
    }
    ctx.stroke();
  },
  sunset(ctx) {
    ctx.fillStyle = ctx.strokeStyle = '#ffa45c';
    ctx.beginPath();
    ctx.arc(12, 14, 5, Math.PI, 0);
    ctx.fill();
    ctx.beginPath();
    for (let i = 1; i < 6; i++) {
      const [x, y] = [Math.cos((i * Math.PI) / 6), -Math.sin((i * Math.PI) / 6)];
      ctx.moveTo(12 + x * 7.8, 14 + y * 7.8);
      ctx.lineTo(12 + x * 10, 14 + y * 10);
    }
    ctx.moveTo(3, 17);
    ctx.lineTo(21, 17);
    ctx.moveTo(7, 20.6);
    ctx.lineTo(17, 20.6);
    ctx.stroke();
  },
  night(ctx) {
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(11, 12.5, 7.6, Math.PI * 1.62, Math.PI * 0.88);
    ctx.quadraticCurveTo(13.5, 14.5, 13.8, 5.4);
    ctx.fill();
    circle(ctx, 18.6, 7, 1.3);
    circle(ctx, 20, 13, 0.9);
  },
};

export function createMoodIcon(id: MoodId, size: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size * 3;
  canvas.style.width = canvas.style.height = `${size}px`;
  canvas.className = 'mood-icon';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d')!;
  ctx.scale(size / 8, size / 8);
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  MOOD_DRAWINGS[id](ctx);
  return canvas;
}

export const zoneColor = (id: ZoneId) => css(PALETTE[id]);

/** Draws a round badge centred on (x, y). */
export function drawZoneIcon(ctx: CanvasRenderingContext2D, id: ZoneId, x: number, y: number, size: number): void {
  const color = zoneColor(id);
  ctx.save();
  ctx.translate(x - size / 2, y - size / 2);
  ctx.scale(size / 24, size / 24);
  ctx.fillStyle = color;
  circle(ctx, 12, 12, 12);
  ctx.translate(12, 12);
  ctx.scale(0.74, 0.74);
  ctx.translate(-12, -12);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';
  DRAWINGS[id](ctx, color);
  ctx.restore();
}

export function createZoneIcon(id: ZoneId, size: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size * 2;
  canvas.style.width = canvas.style.height = `${size}px`;
  canvas.className = 'icon';
  canvas.setAttribute('aria-hidden', 'true');
  drawZoneIcon(canvas.getContext('2d')!, id, size, size, size * 2);
  return canvas;
}
