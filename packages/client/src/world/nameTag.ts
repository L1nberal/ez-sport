import { CanvasTexture, type PerspectiveCamera, Sprite, SpriteMaterial, SRGBColorSpace, Vector3 } from 'three';

const FONT = '700 60px "Be Vietnam Pro"';
/** Canvas pixels: text size, and the pill around it with room for marks above and below. */
const TEXT = 60;
const PILL = 96;
const SIDE = 34;
const EDGE = 4;

/** Height of the letters in the world, and its limits on the screen in CSS pixels. */
const WORLD_TEXT = 0.3;
const SMALLEST = 14;
const LARGEST = 26;
/** Metres from the player over which a tag fades away. */
const NEAR = 22;
const FAR = 30;
const GAP = 0.16;

export interface NameTag {
  readonly sprite: Sprite;
  setText(text: string): void;
  /**
   * `distance` is measured from the player, `top` is the head's height above the sprite's parent,
   * `screen` is the height of the picture in CSS pixels and `exposure` that of the picture.
   */
  update(camera: PerspectiveCamera, screen: number, top: number, distance: number, exposure: number): void;
  dispose(): void;
}

function drawTag(text: string, kind: 'player' | 'npc'): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  ctx.font = FONT;
  canvas.width = Math.ceil(ctx.measureText(text).width) + 2 * (SIDE + EDGE);
  canvas.height = PILL + 2 * EDGE;
  ctx.font = FONT; // a new size resets the canvas
  ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
  ctx.beginPath();
  ctx.roundRect(EDGE, EDGE, canvas.width - 2 * EDGE, PILL, PILL / 2);
  ctx.fill();
  if (kind === 'player') {
    ctx.strokeStyle = '#6fe3b4';
    ctx.lineWidth = 5;
    ctx.stroke();
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgb(15, 23, 42)';
  const baseline = EDGE + PILL / 2 + TEXT * 0.35;
  ctx.strokeText(text, canvas.width / 2, baseline);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, canvas.width / 2, baseline);
  return canvas;
}

/** A name that floats above a head, always faces the camera and stays readable at any distance. */
export function createNameTag(first: string, kind: 'player' | 'npc'): NameTag {
  const material = new SpriteMaterial({ transparent: true, depthWrite: false, fog: false });
  const sprite = new Sprite(material);
  sprite.name = 'name-tag';
  sprite.center.set(0.5, 0);
  sprite.renderOrder = 5;
  let shown = '';
  let ratio = 1;
  let gone = false;
  const show = (text: string) => {
    const canvas = drawTag(text, kind);
    material.map?.dispose();
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    material.map = texture;
    ratio = canvas.width / canvas.height;
  };
  const setText = (text: string) => {
    if (text === shown) return;
    shown = text;
    show(text);
    // Letters outside the loaded part of the font arrive later.
    if (document.fonts.check(FONT, text)) return;
    void document.fonts.load(FONT, text).then(
      () => !gone && shown === text && show(text),
      () => {},
    );
  };
  setText(first);

  const eye = new Vector3();
  return {
    sprite,
    setText,
    update(camera, screen, top, distance, exposure) {
      const opacity = Math.min(1, Math.max(0, (FAR - distance) / (FAR - NEAR)));
      sprite.visible = opacity > 0;
      if (!sprite.visible) return;
      material.opacity = opacity;
      // The same white by day and by night.
      material.color.setScalar(Math.min(1.2, 1.15 / exposure));
      sprite.position.y = top + GAP;
      sprite.getWorldPosition(eye).applyMatrix4(camera.matrixWorldInverse);
      const metre = screen / (2 * Math.tan((camera.fov * Math.PI) / 360) * Math.max(0.1, -eye.z)); // in pixels
      const text = Math.min(LARGEST, Math.max(SMALLEST, WORLD_TEXT * metre)) / metre;
      const height = (text * (PILL + 2 * EDGE)) / TEXT;
      // The same size on whoever wears it.
      const wearer = sprite.parent?.scale.x ?? 1;
      sprite.scale.set((height * ratio) / wearer, height / wearer, 1);
    },
    dispose() {
      gone = true;
      material.map?.dispose();
      material.dispose();
      sprite.removeFromParent();
    },
  };
}
