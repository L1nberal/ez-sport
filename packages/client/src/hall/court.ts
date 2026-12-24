import { COURT, netTop } from '@racket/shared';
import { CanvasTexture, DoubleSide, Group, type IUniform, type Material, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, RepeatWrapping, SRGBColorSpace, Vector2 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PALETTE } from '../world/palette.ts';
import { ball, rod, scatter, Shapes } from '../world/stage.ts';

const MAT = { x: 9.4, z: 16.8 };

function woodPicture(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  const random = scatter(41);
  const board = 64;
  for (let x = 0; x < 1024; x += board) {
    let y = -random() * 400;
    while (y < 1024) {
      const length = 300 + random() * 380;
      ctx.fillStyle = `hsl(${29 + random() * 6} ${50 + random() * 10}% ${58 + random() * 11}%)`;
      ctx.fillRect(x, y, board, length);
      ctx.strokeStyle = 'rgba(120, 70, 30, 0.13)';
      for (let i = 0; i < 5; i++) {
        const gx = x + 6 + random() * (board - 12);
        ctx.beginPath();
        ctx.moveTo(gx, y);
        ctx.bezierCurveTo(gx + 5, y + length * 0.3, gx - 5, y + length * 0.7, gx, y + length);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(90, 50, 20, 0.35)';
      ctx.fillRect(x, y + length - 2, board, 2);
      y += length;
    }
    ctx.fillStyle = 'rgba(90, 50, 20, 0.3)';
    ctx.fillRect(x, 0, 2, 1024);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** The wooden floor, the green mat and the lines. */
export function buildFloor(width: number, length: number): Group {
  const group = new Group();
  const wood = woodPicture();
  wood.repeat.set(width / 5, length / 5);
  const floor = new Mesh(new PlaneGeometry(width, length).rotateX(-Math.PI / 2), new MeshStandardMaterial({ map: wood, roughness: 0.34, envMapIntensity: 0.9 }));
  const mat = new Mesh(new PlaneGeometry(MAT.x, MAT.z).rotateX(-Math.PI / 2).translate(0, 0.008, 0), new MeshStandardMaterial({ color: 0x14936c, roughness: 0.55 }));
  const inner = new Mesh(
    new PlaneGeometry(COURT.halfWidth.doubles * 2, COURT.length).rotateX(-Math.PI / 2).translate(0, 0.013, 0),
    new MeshStandardMaterial({ color: 0x18a87b, roughness: 0.55 }),
  );

  // Every line lies inside the measure it belongs to.
  const w = COURT.line;
  const strip = (x0: number, x1: number, z0: number, z1: number) => new PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0.02, (z0 + z1) / 2);
  const { singles, doubles } = COURT.halfWidth;
  const strips = [];
  for (const s of [1, -1]) {
    for (const x of [singles, doubles]) strips.push(s > 0 ? strip(x - w, x, -COURT.back, COURT.back) : strip(-x, -x + w, -COURT.back, COURT.back));
    const across = (near: number, far: number) => strips.push(s > 0 ? strip(-doubles, doubles, near, far) : strip(-doubles, doubles, -far, -near));
    across(COURT.shortService, COURT.shortService + w);
    across(COURT.longService.doubles - w, COURT.longService.doubles);
    across(COURT.back - w, COURT.back);
    strips.push(s > 0 ? strip(-w / 2, w / 2, COURT.shortService, COURT.back) : strip(-w / 2, w / 2, -COURT.back, -COURT.shortService));
  }
  const lines = new Mesh(mergeGeometries(strips), new MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }));
  for (const mesh of [floor, mat, inner, lines]) {
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

function meshPicture(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.strokeStyle = 'rgba(38, 32, 46, 0.95)';
  ctx.lineWidth = 5;
  for (let i = 16; i < 128; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 128);
    ctx.moveTo(0, i);
    ctx.lineTo(128, i);
    ctx.stroke();
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export interface Net {
  readonly group: Group;
  /** The shuttle touches it here. */
  hit(x: number, y: number, strength: number): void;
  animate(dt: number): void;
}

/** Posts, net and white tape. The net swings when something hits it. */
export function buildNet(): Net {
  const at: IUniform<Vector2> = { value: new Vector2() };
  const age: IUniform<number> = { value: 9 };
  const force: IUniform<number> = { value: 0 };
  const swinging = <T extends Material>(material: T): T => {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { hitAt: at, hitAge: age, hitForce: force });
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 hitAt;\nuniform float hitAge, hitForce;').replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float away = distance(position.xy, hitAt);
        float held = 1.0 - pow(abs(position.x) / ${COURT.postX.toFixed(2)}, 4.0);
        transformed.z += hitForce * held * exp(-away * away * 1.6) * exp(-hitAge * 4.5) * sin(hitAge * 24.0 - away * 2.0);`,
      );
    };
    material.customProgramCacheKey = () => 'net';
    return material;
  };

  const { depth } = COURT.net;
  const cords = new PlaneGeometry(COURT.postX * 2, depth, 60, 8);
  const tape = new PlaneGeometry(COURT.postX * 2, 0.075, 60, 1);
  const place = (geometry: PlaneGeometry, below: number) => {
    const points = geometry.getAttribute('position');
    for (let i = 0; i < points.count; i++) points.setY(i, points.getY(i) + netTop(points.getX(i)) - below);
    geometry.computeBoundingSphere();
  };
  place(cords, depth / 2);
  place(tape, 0.0375);
  const picture = meshPicture();
  picture.repeat.set((COURT.postX * 2) / 0.22, depth / 0.22);

  const posts = new Shapes();
  for (const s of [1, -1]) {
    posts.add(rod(0.026, 0.03, COURT.net.posts, 12), 0x2b3650, { x: s * (COURT.postX + 0.02), y: COURT.net.posts / 2 });
    posts.add(ball(0.034, 12), PALETTE.gold, { x: s * (COURT.postX + 0.02), y: COURT.net.posts + 0.01 });
    posts.add(rod(0.24, 0.3, 0.12, 20), 0x2b3650, { x: s * (COURT.postX + 0.2), y: 0.06 });
  }
  const group = posts.build('net');
  const cordMesh = new Mesh(cords, swinging(new MeshBasicMaterial({ map: picture, transparent: true, side: DoubleSide, depthWrite: false, opacity: 0.85 })));
  cordMesh.renderOrder = 3;
  const tapeMesh = new Mesh(tape, swinging(new MeshStandardMaterial({ color: 0xffffff, side: DoubleSide, roughness: 0.8, emissive: 0xffffff, emissiveIntensity: 0.15 })));
  tapeMesh.castShadow = true;
  group.add(cordMesh, tapeMesh);
  return {
    group,
    hit(x, y, strength) {
      at.value.set(x, y);
      age.value = 0;
      force.value = Math.min(0.32, 0.08 + strength * 0.012);
    },
    animate: (dt) => void (age.value += dt),
  };
}
