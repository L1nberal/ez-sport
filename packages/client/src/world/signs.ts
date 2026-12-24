import { CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';

const FONT = '"Be Vietnam Pro"';
let fontReady: Promise<unknown> | null = null;

/** Sign text is drawn once and labels are measured, so the fonts must be there first. */
export function loadFonts(): Promise<unknown> {
  fontReady ??= Promise.all([
    document.fonts.load(`800 64px ${FONT}`, 'ĐẤU CẦU LÔNG'),
    document.fonts.load(`700 64px ${FONT}`, 'Đà Nẵng'),
    document.fonts.load(`500 64px ${FONT}`, 'Đà Nẵng'),
  ]);
  return fontReady;
}

export interface SignText {
  readonly title: string;
  readonly subtitle?: string;
}

/** A rounded board whose text always fits. */
export function createSign(text: SignText, width: number, height: number, board: string, accent: string): Mesh {
  const canvas = document.createElement('canvas');
  canvas.height = 320;
  canvas.width = Math.round((320 * width) / height);
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;

  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.roundRect(4, 4, w - 8, 312, 78);
  ctx.fill();
  const gradient = ctx.createLinearGradient(0, 0, 0, 320);
  gradient.addColorStop(0, board);
  gradient.addColorStop(1, `color-mix(in srgb, ${board} 78%, black)`);
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.roundRect(20, 20, w - 40, 280, 64);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const fit = (line: string, weight: number, size: number) => {
    ctx.font = `${weight} ${size}px ${FONT}`;
    const room = w - 120;
    const measured = ctx.measureText(line).width;
    if (measured > room) ctx.font = `${weight} ${Math.floor((size * room) / measured)}px ${FONT}`;
  };
  ctx.fillStyle = '#ffffff';
  fit(text.title, 800, text.subtitle ? 124 : 150);
  ctx.fillText(text.title, w / 2, text.subtitle ? 178 : 212);
  if (text.subtitle) {
    ctx.fillStyle = accent;
    fit(text.subtitle, 700, 58);
    ctx.fillText(text.subtitle, w / 2, 256);
  }

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  const material = new MeshBasicMaterial({ map: texture, transparent: true });
  material.color.setScalar(1.2); // tone mapping would dull the white
  return new Mesh(new PlaneGeometry(width, height), material);
}

/** The same sign readable from both sides. */
export function createTwoSidedSign(sign: Mesh, thickness: number): Group {
  const group = new Group();
  const back = sign.clone();
  sign.position.z = thickness / 2;
  back.position.z = -thickness / 2;
  back.rotation.y = Math.PI;
  group.add(sign, back);
  return group;
}
