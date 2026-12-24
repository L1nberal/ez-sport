import {
  CanvasTexture,
  CapsuleGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  Group,
  LatheGeometry,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector2,
} from 'three';
import { PALETTE } from './palette.ts';
import { ball, box, finishMaterial, rod, Shapes } from './stage.ts';

export type HairStyle = 'spiky' | 'bob' | 'bun' | 'cap' | 'conical-hat';

export interface ChibiLook {
  readonly shirt: number;
  readonly shorts: number;
  readonly hair: number;
  readonly style: HairStyle;
  readonly eyes: string;
}

/** What the character is doing right now. */
export interface ChibiMotion {
  /** Ground speed in metres per second. */
  readonly speed: number;
  /** Height above the ground. */
  readonly height: number;
  readonly verticalSpeed: number;
  readonly grounded: boolean;
  /** Radians per second, positive to the left. */
  readonly turning: number;
}

export interface Chibi {
  readonly group: Group;
  update(motion: ChibiMotion, dt: number): void;
  /** Turns the head, in radians from straight ahead. */
  lookTowards(yaw: number, dt: number): void;
}

const HEAD_Y = 1.98;
const HEAD_RADIUS = 0.62;
const FULL_SPEED = 9.2;
const SQUASH_TIME = 0.15;

export function drawFace(eyes: string): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;
  const ellipse = (x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient, turn = 0) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const side of [-1, 1]) {
    const x = 256 + side * 98;
    const blush = ctx.createRadialGradient(x + side * 42, 262, 4, x + side * 42, 262, 46);
    blush.addColorStop(0, 'rgba(255, 120, 120, 0.6)');
    blush.addColorStop(1, 'rgba(255, 120, 120, 0)');
    ellipse(x + side * 42, 262, 46, 34, blush);

    ellipse(x, 182, 43, 58, '#2a1f3d');
    const iris = ctx.createLinearGradient(0, 140, 0, 238);
    iris.addColorStop(0, '#1c1730');
    iris.addColorStop(0.45, eyes);
    iris.addColorStop(1, `color-mix(in srgb, ${eyes} 45%, white)`);
    ellipse(x, 186, 35, 49, iris);
    ellipse(x, 184, 17, 26, '#1a1528');
    ellipse(x - 13, 158, 13, 17, '#ffffff');
    ellipse(x + 15, 212, 7, 9, 'rgba(255, 255, 255, 0.9)');

    ctx.strokeStyle = '#2a1f3d';
    ctx.lineCap = 'round';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.arc(x, 186, 54, Math.PI * (side < 0 ? 1.12 : 1.3), Math.PI * (side < 0 ? 1.7 : 1.88));
    ctx.stroke();
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(x - 28, 100 + (side < 0 ? 6 : -4));
    ctx.quadraticCurveTo(x, 86, x + 28, 100 + (side < 0 ? -4 : 6));
    ctx.stroke();
  }
  // Open smile.
  ctx.fillStyle = '#a8323e';
  ctx.beginPath();
  ctx.moveTo(224, 268);
  ctx.quadraticCurveTo(256, 278, 288, 268);
  ctx.quadraticCurveTo(284, 312, 256, 312);
  ctx.quadraticCurveTo(228, 312, 224, 268);
  ctx.fill();
  ctx.save();
  ctx.clip();
  ellipse(256, 312, 22, 14, '#ff8088');
  ctx.restore();

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** A patch on the front (+z) of the head that carries the drawn face. */
function facePatch(): SphereGeometry {
  const wide = 2.0;
  return new SphereGeometry(HEAD_RADIUS * 1.012, 32, 24, Math.PI / 2 - wide / 2, wide, Math.PI * 0.27, Math.PI * 0.48);
}

function addHair(s: Shapes, look: ChibiLook): void {
  const { hair, style } = look;
  const shell = (reach: number, tilt: number, grow = 1.08) =>
    s.add(new SphereGeometry(HEAD_RADIUS * grow, 28, 18, 0, Math.PI * 2, 0, Math.PI * reach), hair, { y: 0.02, rx: tilt }, 'matte', 0.3);
  /** A rounded lock of hair lying on the head. */
  const lock = (yaw: number, pitch: number, length: number, width: number, lift = 1.03) => {
    s.at({ ry: yaw })
      .at({ rx: pitch })
      .add(ball(1, 10), hair, { z: HEAD_RADIUS * lift, scale: [width, length, 0.11] }, 'matte', 0.3);
  };

  shell(style === 'bob' ? 0.62 : 0.53, -0.42);
  for (const [yaw, length] of [[-0.62, 0.24], [-0.3, 0.26], [0.02, 0.22], [0.34, 0.27], [0.66, 0.24]] as const) {
    lock(yaw, -0.72, length, 0.17);
  }
  for (const side of [-1, 1]) lock(side * 1.28, style === 'bob' ? 0.1 : -0.15, style === 'bob' ? 0.46 : 0.32, 0.17);

  if (style === 'spiky') {
    // Rows of thick overlapping locks, longest at the neck, with a tuft on top.
    for (const [pitch, count, length, width] of [[0.42, 7, 0.27, 0.19], [-0.02, 7, 0.32, 0.22], [-0.5, 6, 0.34, 0.24], [-0.98, 5, 0.34, 0.25]] as const) {
      for (let i = 0; i < count; i++) lock(Math.PI + (i - (count - 1) / 2) * (3.5 / count), pitch, length, width, 0.97);
    }
    for (const [x, z, rx, rz, size] of [[-0.13, 0.05, -0.35, 0.7, 0.32], [0.04, 0.1, 0.45, -0.2, 0.38], [0.18, 0, -0.45, -0.8, 0.3]] as const) {
      s.at({ x, y: HEAD_RADIUS * 1.02, z, rx, rz }).add(new ConeGeometry(0.15, size, 12).translate(0, size * 0.3, 0), hair, {}, 'matte', 0.3);
    }
  } else if (style === 'bun') {
    s.add(ball(0.27, 16), hair, { y: 0.72, z: -0.2 }, 'matte', 0.3);
    s.add(new TorusGeometry(0.17, 0.05, 8, 18), PALETTE.fishball, { y: 0.56, z: -0.14, rx: Math.PI / 2 - 0.25 });
  } else if (style === 'cap') {
    s.add(new SphereGeometry(HEAD_RADIUS * 1.14, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.42), PALETTE.fishball, { y: 0.06, rx: -0.12 }, 'matte', 0.15);
    s.add(rod(0.5, 0.5, 0.07, 24), PALETTE.white, { y: 0.27, z: 0.56, rx: 0.12, scale: [1, 1, 0.75] });
    s.add(ball(0.07, 8), PALETTE.white, { y: 0.76, z: -0.09 });
  } else if (style === 'conical-hat') {
    s.add(new ConeGeometry(1.02, 0.62, 32, 1, true), 0xf2dba4, { y: 0.66, rx: -0.08 }, 'matte', 0.18);
    s.add(new ConeGeometry(0.99, 0.6, 32, 1, true).scale(-1, 1, 1), 0xd9bd80, { y: 0.65, rx: -0.08 }, 'matte', 0);
    s.add(new TorusGeometry(1.01, 0.025, 6, 40), 0xc9a865, { y: 0.355, z: 0.02, rx: Math.PI / 2 - 0.08 });
  }
  if (style === 'spiky' || style === 'bob') {
    // Sweatband.
    s.add(new TorusGeometry(HEAD_RADIUS * (style === 'spiky' ? 1.03 : 0.99), 0.062, 10, 40), PALETTE.white, { y: 0.26, z: -0.03, rx: Math.PI / 2 - 0.34, scale: [0.97, 0.97, 1.35] }, 'matte', 0);
  }
}

let shadowMaterial: Material | null = null;
function softShadow(): Mesh {
  if (!shadowMaterial) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const fade = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    fade.addColorStop(0, 'rgba(30, 34, 60, 0.6)');
    fade.addColorStop(0.55, 'rgba(30, 34, 60, 0.3)');
    fade.addColorStop(1, 'rgba(30, 34, 60, 0)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 128, 128);
    shadowMaterial = new MeshBasicMaterial({ map: new CanvasTexture(canvas), transparent: true, depthWrite: false });
  }
  const mesh = new Mesh(new CircleGeometry(0.72, 24).rotateX(-Math.PI / 2), shadowMaterial);
  mesh.position.y = 0.05;
  mesh.renderOrder = 2;
  return mesh;
}

/** Share of the way to move in `dt` so that a change takes about `time` seconds at any frame rate. */
const ease = (dt: number, time: number) => 1 - Math.exp((-3 * dt) / time);

/** People who only stand need no separate limbs, which saves most of their draw calls. */
export function createChibi(look: ChibiLook, moves = true): Chibi {
  const group = new Group();
  const body = new Group(); // moves up with a jump, squashes and leans
  const upper = new Group(); // everything above the hips
  const head = new Group();
  body.add(upper);
  group.add(body, softShadow());
  const shadow = group.children[1]!;

  const part = (shapes: Shapes, parent: Group) => {
    const mesh = new Mesh(shapes.geometry(), finishMaterial('matte'));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  // Torso: soft bell shape with collar, stripe and shorts.
  const torso = new Shapes();
  torso.add(new LatheGeometry([[0, -0.08], [0.36, -0.06], [0.42, 0.04], [0.4, 0.3], [0.33, 0.58], [0.2, 0.7], [0, 0.72]].map(([x, y]) => new Vector2(x, y)), 26), look.shirt, { y: 0.72, scale: [1, 1, 0.86] }, 'matte', 0.22);
  torso.add(new TorusGeometry(0.19, 0.05, 8, 22), PALETTE.white, { y: 1.4, rx: Math.PI / 2 }, 'matte', 0);
  torso.add(new TorusGeometry(0.405, 0.028, 8, 32), PALETTE.white, { y: 0.92, rx: Math.PI / 2, scale: [1, 0.87, 1] }, 'matte', 0);
  torso.add(ball(0.41, 20), look.shorts, { y: 0.66, scale: [1, 0.52, 0.88] });
  const limbs = { legs: [] as Group[], arms: [] as Group[] };
  for (const side of [-1, 1]) {
    const leg = new Group();
    leg.position.set(side * 0.2, 0.62, 0);
    const legShapes = (moves ? new Shapes() : torso.at({ x: side * 0.2, y: 0.62 }))
      .add(new CapsuleGeometry(0.17, 0.12, 6, 14), look.shorts, { y: -0.08 })
      .add(new CapsuleGeometry(0.115, 0.22, 6, 12), PALETTE.skin, { y: -0.3 })
      .add(rod(0.125, 0.125, 0.09, 14), PALETTE.white, { y: -0.41 })
      .add(box(0.27, 0.2, 0.42, 0.095), PALETTE.white, { y: -0.51, z: 0.06 }, 'matte', 0)
      .add(box(0.28, 0.07, 0.43, 0.03), look.shirt, { y: -0.585, z: 0.06 }, 'matte', 0);
    if (moves) part(legShapes, leg);
    body.add(leg);
    limbs.legs.push(leg);

    const arm = new Group();
    arm.position.set(side * 0.35, 1.25, 0);
    const armShapes = (moves ? new Shapes() : torso.at({ x: side * 0.35, y: 1.25, rz: side * 0.2 }))
      .add(new CapsuleGeometry(0.135, 0.1, 6, 14), look.shirt, { y: -0.08 })
      .add(new CapsuleGeometry(0.088, 0.24, 6, 12), PALETTE.skin, { y: -0.27 })
      .add(rod(0.1, 0.1, 0.08, 14), PALETTE.white, { y: -0.38 }, 'matte', 0)
      .add(ball(0.125, 14), PALETTE.skin, { y: -0.49 });
    if (moves) part(armShapes, arm);
    upper.add(arm);
    limbs.arms.push(arm);
  }
  part(torso, upper);

  head.position.y = HEAD_Y;
  const skull = new Shapes().add(ball(HEAD_RADIUS, 32), PALETTE.skin, {}, 'matte', 0.12);
  for (const side of [-1, 1]) skull.add(ball(0.12, 12), PALETTE.skin, { x: side * HEAD_RADIUS * 0.98, y: -0.08, scale: [0.6, 1, 0.8] });
  addHair(skull, look);
  part(skull, head);
  const face = new Mesh(
    facePatch(),
    new MeshStandardMaterial({ map: drawFace(look.eyes), transparent: true, roughness: 0.7, emissive: new Color(0xffffff), emissiveIntensity: 0 }),
  );
  head.add(face);
  upper.add(head);

  let clock = Math.abs(Math.sin(look.shirt)) * 10; // characters breathe out of step
  let stride = 0;
  let run = 0;
  let air = 0;
  let lean = 0;
  let squash = SQUASH_TIME;
  let wasGrounded = true;
  let headYaw = 0;

  return {
    group,
    lookTowards(yaw, dt) {
      headYaw += (yaw - headYaw) * ease(dt, 0.5);
      head.rotation.y = headYaw;
    },
    update(motion, dt) {
      clock += dt;
      const pace = Math.min(motion.speed / FULL_SPEED, 1);
      run += (pace - run) * ease(dt, 0.12);
      air += ((motion.grounded ? 0 : 1) - air) * ease(dt, 0.12);
      lean += (Math.max(-1, Math.min(1, motion.turning / 8)) * pace - lean) * ease(dt, 0.2);
      stride += motion.speed * dt * 1.55; // feet keep up with the ground
      if (motion.grounded && !wasGrounded) squash = 0;
      wasGrounded = motion.grounded;
      squash = Math.min(squash + dt, SQUASH_TIME);

      const onGround = 1 - air;
      const swing = Math.sin(stride) * run * onGround;
      const bounce = Math.abs(Math.cos(stride)) * 0.1 * run * onGround;
      const breath = Math.sin(clock * 2.3) * (1 - run) * onGround;

      const [left, right] = limbs.legs as [Group, Group];
      left.rotation.x = -swing * 1.0 - air * 0.75;
      right.rotation.x = swing * 1.0 + air * 0.4;
      const [armL, armR] = limbs.arms as [Group, Group];
      armL.rotation.x = swing * 1.15 - run * 0.25 - air * 0.5;
      armR.rotation.x = -swing * 1.15 - run * 0.25 - air * 0.5;
      const spread = 0.2 + breath * 0.035 + run * 0.12 + air * 1.35;
      armL.rotation.z = -spread;
      armR.rotation.z = spread;

      upper.rotation.x = run * 0.17 * onGround + air * 0.06;
      upper.rotation.y = swing * 0.16;
      upper.position.y = breath * 0.012;
      upper.scale.set(1 - breath * 0.006, 1 + breath * 0.012, 1 - breath * 0.006);
      head.rotation.x = -upper.rotation.x * 0.7 + breath * 0.02;
      head.rotation.z = Math.sin(clock * 0.9) * 0.03 * (1 - run) - lean * 0.08;

      const flat = Math.sin((squash / SQUASH_TIME) * Math.PI) * 0.12;
      const stretch = air * Math.min(Math.abs(motion.verticalSpeed) / 9.8, 1) * 0.05;
      const tall = 1 - flat + stretch;
      body.scale.set(1 / Math.sqrt(tall), tall, 1 / Math.sqrt(tall));
      body.position.y = motion.height + bounce;
      body.rotation.z = lean * 0.2;

      const far = Math.min(motion.height / 2.2, 1);
      shadow.scale.setScalar(1 - far * 0.45);
      shadow.visible = far < 0.98;
    },
  };
}
