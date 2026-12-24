import { CAMPUS } from '@racket/shared';
import {
  CanvasTexture,
  CircleGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  RepeatWrapping,
  RingGeometry,
  SRGBColorSpace,
} from 'three';
import { PALETTE } from './palette.ts';
import { ball, box, scatter, Shapes } from './stage.ts';

const css = (color: number) => `#${color.toString(16).padStart(6, '0')}`;

function canvasTexture(size: number, draw: (ctx: CanvasRenderingContext2D) => void): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  draw(canvas.getContext('2d')!);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Rings of paving stones around a compass star. */
function plazaTexture(): CanvasTexture {
  return canvasTexture(2048, (ctx) => {
    const c = 1024;
    const random = scatter(5);
    ctx.fillStyle = css(PALETTE.stoneDark);
    ctx.fillRect(0, 0, 2048, 2048);
    const rings = 15;
    const depth = c / rings;
    for (let ring = 0; ring < rings; ring++) {
      const inner = ring * depth;
      const count = Math.max(8, Math.round((Math.PI * 2 * (inner + depth / 2)) / 92 / 4) * 4);
      const accent = ring === 8 || ring === 14;
      for (let i = 0; i < count; i++) {
        const gap = 2.2 / (inner + depth / 2);
        const from = ((i + (ring % 2) / 2) / count) * Math.PI * 2 + gap;
        const to = ((i + 1 + (ring % 2) / 2) / count) * Math.PI * 2 - gap;
        const tone = (random() - 0.5) * 7;
        ctx.fillStyle = accent
          ? `hsl(${17 + tone * 0.4} 66% ${56 + tone}%)`
          : `hsl(${37 + tone * 0.5} ${ring % 4 === 2 ? 52 : 62}% ${(ring % 4 === 2 ? 70 : 79) + tone * 0.7}%)`;
        ctx.beginPath();
        ctx.arc(c, c, inner + depth - 2.5, from, to);
        ctx.arc(c, c, inner + 2.5, to, from, true);
        ctx.closePath();
        ctx.fill();
      }
    }
    for (let i = 0; i < 16; i++) {
      const long = i % 4 === 0 ? 545 : i % 2 === 0 ? 470 : 400;
      ctx.save();
      ctx.translate(c, c);
      ctx.rotate((i / 16) * Math.PI * 2);
      for (const side of [-1, 1]) {
        ctx.fillStyle = side < 0 ? css(i % 2 === 0 ? PALETTE.terracotta : PALETTE.gold) : i % 2 === 0 ? '#c9623b' : '#dfa02c';
        ctx.beginPath();
        ctx.moveTo(0, -long);
        ctx.lineTo(side * 34, -300);
        ctx.lineTo(0, -270);
        ctx.fill();
      }
      ctx.restore();
    }
  });
}

/** Long paving stones in a running bond. */
function pathTexture(): CanvasTexture {
  const texture = canvasTexture(512, (ctx) => {
    const random = scatter(9);
    ctx.fillStyle = '#b89f76';
    ctx.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 8; row++) {
      for (let i = -1; i < 4; i++) {
        const tone = (random() - 0.5) * 6;
        ctx.fillStyle = `hsl(${36 + tone * 0.6} 62% ${77 + tone}%)`;
        ctx.beginPath();
        ctx.roundRect(i * 128 + (row % 2) * 64 + 2, row * 64 + 2, 124, 60, 7);
        ctx.fill();
      }
    }
  });
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  return texture;
}

function lawn(): Mesh {
  const geometry = new PlaneGeometry(460, 460, 100, 100);
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  const dark = new Color(PALETTE.grassDark);
  const light = new Color(PALETTE.grassLight);
  const base = new Color(PALETTE.grass);
  const mixed = new Color();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const patches = Math.sin(x * 0.13 + Math.sin(z * 0.09) * 2) * Math.cos(z * 0.11 + Math.sin(x * 0.07) * 2);
    mixed.copy(base).lerp(patches > 0 ? light : dark, Math.abs(patches) * 0.5);
    mixed.toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  const mesh = new Mesh(geometry, new MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  mesh.receiveShadow = true;
  return mesh;
}

export function buildGround(): Group {
  const group = new Group();
  group.name = 'ground';
  group.add(lawn());

  const paving = pathTexture();
  for (const path of CAMPUS.paths) {
    const geometry = new PlaneGeometry(path.width, path.depth);
    geometry.rotateX(-Math.PI / 2);
    const uv = geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * path.width) / 3.6, (uv.getY(i) * path.depth) / 3.6);
    const mesh = new Mesh(geometry, new MeshStandardMaterial({ map: paving, roughness: 0.9 }));
    mesh.position.set(path.x, 0.02, path.z);
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  const { plaza, bounds } = CAMPUS;
  const disc = new CircleGeometry(plaza.radius, 96);
  disc.rotateX(-Math.PI / 2);
  const plazaMesh = new Mesh(disc, new MeshStandardMaterial({ map: plazaTexture(), roughness: 0.78 }));
  plazaMesh.position.set(plaza.x, 0.03, plaza.z);
  plazaMesh.receiveShadow = true;
  group.add(plazaMesh);

  const shapes = new Shapes();
  // A flat rim around the plaza and slim kerbs along the paths.
  const rim = new RingGeometry(plaza.radius - 0.12, plaza.radius + 0.38, 96);
  rim.rotateX(-Math.PI / 2);
  shapes.add(rim, PALETTE.stoneDark, { y: 0.036 }, 'matte', 0);
  for (const path of CAMPUS.paths) {
    const alongZ = path.depth > path.width;
    const length = Math.max(path.width, path.depth) / 2 - plaza.radius + 0.6;
    for (const end of [-1, 1]) {
      for (const side of [-1, 1]) {
        const along = end * (plaza.radius - 0.6 + length / 2);
        const across = (side * Math.min(path.width, path.depth)) / 2;
        shapes.add(
          alongZ ? box(0.26, 0.12, length, 0.05) : box(length, 0.12, 0.26, 0.05),
          PALETTE.stone,
          alongZ ? { x: across, y: 0.04, z: along } : { x: along, y: 0.04, z: across },
        );
      }
    }
  }

  // Pavement outside each gate, ending in a planted border where the playable area stops.
  const random = scatter(31);
  const width = bounds.maxX - bounds.minX;
  for (const gate of CAMPUS.gates) {
    const out = Math.sign(gate.z);
    const edge = out > 0 ? bounds.maxZ : bounds.minZ;
    const strip = new PlaneGeometry(width, Math.abs(edge - gate.z));
    strip.rotateX(-Math.PI / 2);
    shapes.add(strip, PALETTE.path, { y: 0.015, z: (edge + gate.z) / 2 }, 'matte', 0);
    shapes.add(box(width + 1, 0.45, 0.9, 0.1), PALETTE.stone, { y: 0.22, z: edge + out * 0.45 });
    for (let x = bounds.minX; x <= bounds.maxX; x += 0.95) {
      const r = 0.52 + random() * 0.2;
      shapes.add(ball(r, 9), random() > 0.5 ? PALETTE.leaf : PALETTE.leafDark, {
        x: x + random() * 0.3,
        y: 0.55 + random() * 0.12,
        z: edge + out * 0.45,
      }, 'matte', 0.4);
      if (random() > 0.55) {
        const petal = [PALETTE.fishball, PALETTE.gold, PALETTE.white][Math.floor(random() * 3)]!;
        shapes.add(ball(0.13, 7), petal, { x: x + random() * 0.4, y: 1.08, z: edge + out * (0.2 + random() * 0.3) });
      }
    }
  }
  group.add(shapes.build('kerbs'));
  return group;
}
