import { type BufferGeometry, CanvasTexture, Group, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, TorusGeometry } from 'three';
import { finishMaterial, rod, Shapes } from '../world/stage.ts';

/** The racket as drawn below is made larger by this, so that it can be seen from behind the court. */
const SIZE = 1.6;
const LENGTH = 0.74;
/** From the hand to the middle of the strings, in the measure of the body. */
export const RACKET_LENGTH = LENGTH * SIZE;
const HEAD = { x: 0.175, y: 0.215 };

let parts: { frame: BufferGeometry; strings: BufferGeometry; material: MeshStandardMaterial } | null = null;

function stringPicture(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.beginPath();
  ctx.ellipse(64, 64, 62, 62, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 6; i < 128; i += 12) {
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 128);
    ctx.moveTo(0, i);
    ctx.lineTo(128, i);
  }
  ctx.stroke();
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** A racket that hangs down from the hand at the origin; the strings face +z. A little larger than life, like the hands. */
export function createRacket(): Group {
  parts ??= (() => {
    const shapes = new Shapes();
    shapes.add(rod(0.028, 0.032, 0.24, 10), 0x22304a, { y: 0.02 });
    shapes.add(rod(0.034, 0.028, 0.04, 10), 0xf5b83d, { y: -0.11 });
    shapes.add(rod(0.013, 0.013, 0.42, 8), 0xf8fafc, { y: -0.32 });
    shapes.add(new TorusGeometry(HEAD.x, 0.019, 8, 28), 0xef4444, { y: -LENGTH, scale: [1, HEAD.y / HEAD.x, 1] });
    return {
      frame: shapes.geometry(),
      strings: new PlaneGeometry(HEAD.x * 2, HEAD.y * 2).translate(0, -LENGTH, 0),
      material: new MeshStandardMaterial({ map: stringPicture(), transparent: true, side: 2, depthWrite: false, roughness: 0.6 }),
    };
  })();
  const group = new Group();
  group.name = 'racket';
  group.scale.setScalar(SIZE);
  const frame = new Mesh(parts.frame, finishMaterial('matte'));
  frame.castShadow = true;
  group.add(frame, new Mesh(parts.strings, parts.material));
  return group;
}
