import type { Expression } from '@racket/shared';

const LINE = '#2a1f3d';
type Ctx = CanvasRenderingContext2D;

function ellipse(ctx: Ctx, x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient, turn = 0): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  ctx.fill();
}
function curve(ctx: Ctx, width: number, x1: number, y1: number, cx: number, cy: number, x2: number, y2: number): void {
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo(cx, cy, x2, y2);
  ctx.stroke();
}

function openEye(ctx: Ctx, x: number, side: number, eyes: string): void {
  ellipse(ctx, x, 182, 43, 58, LINE);
  const iris = ctx.createLinearGradient(0, 140, 0, 238);
  iris.addColorStop(0, '#1c1730');
  iris.addColorStop(0.45, eyes);
  iris.addColorStop(1, `color-mix(in srgb, ${eyes} 45%, white)`);
  ellipse(ctx, x, 186, 35, 49, iris);
  ellipse(ctx, x, 184, 17, 26, '#1a1528');
  ellipse(ctx, x - 13, 158, 13, 17, '#ffffff');
  ellipse(ctx, x + 15, 212, 7, 9, 'rgba(255, 255, 255, 0.9)');
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.arc(x, 186, 54, Math.PI * (side < 0 ? 1.12 : 1.3), Math.PI * (side < 0 ? 1.7 : 1.88));
  ctx.stroke();
}
/** `arch` > 0 smiles, < 0 rests. */
function closedEye(ctx: Ctx, x: number, side: number, arch: number): void {
  curve(ctx, 13, x - 42, 198, x, 198 - arch, x + 42, 198);
  curve(ctx, 8, x + side * 40, 198, x + side * 50, 196, x + side * 56, 186);
}

function sunglasses(ctx: Ctx, gleam: boolean): void {
  ctx.lineWidth = 12;
  ctx.strokeStyle = '#20222e';
  curve(ctx, 12, 0, 158, 40, 156, 90, 160);
  curve(ctx, 12, 422, 160, 472, 156, 512, 158);
  curve(ctx, 14, 214, 168, 256, 150, 298, 168);
  for (const side of [-1, 1]) {
    const x = 256 + side * 98;
    const lens = ctx.createLinearGradient(0, 128, 0, 240);
    lens.addColorStop(0, '#15172a');
    lens.addColorStop(0.6, '#3b3f86');
    lens.addColorStop(1, '#ff8f6b');
    ctx.fillStyle = lens;
    ctx.beginPath();
    ctx.roundRect(x - 66, 136, 132, 100, side < 0 ? [22, 22, 40, 56] : [22, 22, 56, 40]);
    ctx.fill();
    ctx.lineWidth = 11;
    ctx.strokeStyle = '#20222e';
    ctx.stroke();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = gleam ? 'rgba(255, 255, 255, 0.95)' : 'rgba(255, 255, 255, 0.4)';
    const shift = gleam ? 26 : -26;
    for (const [from, width] of [[0, 22], [32, 9]] as const) {
      ctx.beginPath();
      ctx.moveTo(x + shift + from, 126);
      ctx.lineTo(x + shift + from + width, 126);
      ctx.lineTo(x + shift + from + width - 46, 246);
      ctx.lineTo(x + shift + from - 46, 246);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.strokeStyle = LINE;
}

/**
 * A face on a clear background, 512 x 384. The character and the portrait both use it.
 * `closed` is the moment of a blink; sunglasses gleam instead.
 */
export function drawFace(expression: Expression, eyes: string, closed: boolean): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.strokeStyle = LINE;

  for (const side of [-1, 1]) {
    const x = 256 + side * 98;
    const blush = ctx.createRadialGradient(x + side * 42, 262, 4, x + side * 42, 262, 46);
    blush.addColorStop(0, 'rgba(255, 120, 120, 0.6)');
    blush.addColorStop(1, 'rgba(255, 120, 120, 0)');
    ellipse(ctx, x + side * 42, 262, 46, 34, blush);

    if (expression === 'cool') {
      curve(ctx, 10, x - side * 34, 106, x, 92, x + side * 34, 100);
      continue;
    }
    if (closed) closedEye(ctx, x, side, expression === 'sleepy' ? -34 : 30);
    else if (expression === 'wink' && side > 0) closedEye(ctx, x, side, 74);
    else {
      openEye(ctx, x, side, eyes);
      if (expression === 'sleepy' || expression === 'determined') {
        // A lid cuts off the top of the eye; the skin shows there.
        const low = expression === 'sleepy' ? 186 : 146;
        const tilt = expression === 'sleepy' ? 4 : -side * 16;
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.fillStyle = '#000000'; // must be solid to erase everything
        ctx.beginPath();
        ctx.moveTo(x - 64, 108);
        ctx.lineTo(x + 64, 108);
        ctx.lineTo(x + 64, low + tilt);
        ctx.lineTo(x - 64, low - tilt);
        ctx.fill();
        ctx.restore();
        curve(ctx, 13, x - 48, low - tilt * 0.75, x, low - 5, x + 48, low + tilt * 0.75);
      }
    }
    if (expression === 'determined') curve(ctx, 13, x - side * 40, 124, x, 108, x + side * 42, 88);
    else if (expression === 'sleepy') curve(ctx, 9, x - side * 28, 104, x, 100, x + side * 30, 114);
    else if (expression === 'wink' && side < 0) curve(ctx, 9, x - 30, 92, x, 70, x + 28, 86);
    else curve(ctx, 9, x - 28, 100 + (side < 0 ? 6 : -4), x, 86, x + 28, 100 + (side < 0 ? -4 : 6));
  }
  if (expression === 'cool') sunglasses(ctx, closed);

  if (expression === 'happy' || expression === 'wink') {
    // Open smile, with the tongue out for the wink.
    ctx.fillStyle = '#a8323e';
    ctx.beginPath();
    ctx.moveTo(222, 266);
    ctx.quadraticCurveTo(256, 278, 290, 266);
    ctx.quadraticCurveTo(286, 314, 256, 314);
    ctx.quadraticCurveTo(226, 314, 222, 266);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ellipse(ctx, 256, 314, 24, 16, '#ff8088');
    ctx.restore();
    if (expression === 'wink') {
      ellipse(ctx, 272, 308, 15, 20, '#ff8088', -0.2);
      ctx.strokeStyle = '#e0606c';
      curve(ctx, 3, 271, 298, 272, 306, 274, 314);
    }
  } else if (expression === 'cool') {
    curve(ctx, 10, 230, 284, 268, 300, 296, 272);
  } else if (expression === 'determined') {
    curve(ctx, 11, 222, 282, 256, 292, 290, 278);
    curve(ctx, 7, 292, 270, 298, 276, 294, 286);
  } else {
    ellipse(ctx, 256, 290, 13, 16, '#a8323e');
    ellipse(ctx, 256, 298, 8, 6, '#ff8088');
  }
  return canvas;
}
