import { CAMPUS } from '@racket/shared';
import { expect, test } from 'vitest';
import { FollowCamera, type Vec3 } from './followCamera.ts';

const running = (t: number): Vec3 => ({ x: 9.2 * t, y: 0, z: 0 });

function after(fps: number, seconds: number, path = running) {
  const camera = new FollowCamera();
  camera.snapTo(path(0));
  for (let i = 1; i <= fps * seconds; i++) camera.update(path(i / fps), 1 / fps);
  return camera.position;
}
const gap = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

test('following a runner looks the same at 30, 60 and 120 fps', () => {
  const at60 = after(60, 1);
  expect(gap(after(30, 1), at60)).toBeLessThan(0.05);
  expect(gap(after(120, 1), at60)).toBeLessThan(0.05);
  expect(at60.x).toBeGreaterThan(7);
});

test('it settles on a player who stands still, without overshooting', () => {
  const camera = new FollowCamera();
  camera.snapTo({ x: 0, y: 0, z: 0 });
  for (let i = 0; i < 180; i++) {
    camera.update({ x: 5, y: 0, z: 0 }, 1 / 60);
    if (i > 0) expect(camera.position.x).toBeLessThan(5.5);
  }
  expect(camera.position.x).toBeCloseTo(5, 3);
});

test('pitch stays within limits however far it is dragged', () => {
  const camera = new FollowCamera();
  camera.drag(0, 1e5);
  for (let i = 0; i < 200; i++) camera.update({ x: 0, y: 0, z: 0 }, 1 / 60);
  expect(camera.position.y).toBeCloseTo(3 + 1.15 * 8, 2);
  camera.drag(0, -1e5);
  for (let i = 0; i < 200; i++) camera.update({ x: 0, y: 0, z: 0 }, 1 / 60);
  expect(camera.position.y).toBeCloseTo(1, 2); // above the ground, looking up
  expect(camera.lookAt.y).toBeGreaterThan(camera.position.y + 2);
});

test('the view glides on a little after a drag, then stops', () => {
  const camera = new FollowCamera();
  for (let i = 0; i < 20; i++) {
    camera.drag(-10, 0);
    camera.update({ x: 0, y: 0, z: 0 }, 1 / 60);
  }
  camera.dragEnd();
  const dragged = 200 * 0.0055;
  for (let i = 0; i < 300; i++) camera.update({ x: 0, y: 0, z: 0 }, 1 / 60);
  const settled = camera.yaw;
  expect(settled).toBeGreaterThan(dragged);
  expect(settled).toBeLessThan(dragged + 0.8);
  camera.update({ x: 0, y: 0, z: 0 }, 1 / 60);
  expect(camera.yaw).toBeCloseTo(settled, 4);
});

test('a building behind the player pulls the camera in', () => {
  const solid = CAMPUS.colliders.find((c) => c.id === 'badminton')!;
  const camera = new FollowCamera([{ solid, height: 9 }]);
  camera.snapTo({ x: 0, y: 0, z: -14 }, Math.PI);
  expect(camera.position.z).toBeGreaterThan(-18.25);
  camera.snapTo({ x: 0, y: 0, z: -14 }, 0);
  expect(camera.position.z).toBeCloseTo(-0.5, 6);
});

test('it says when it had to go into a wall', () => {
  const solid = CAMPUS.colliders.find((c) => c.id === 'badminton')!;
  const camera = new FollowCamera([{ solid, height: 9 }]);
  camera.snapTo({ x: 0, y: 0, z: -14 }, 0);
  expect(camera.inside).toBe(0);
  camera.snapTo({ x: 0, y: 0, z: -17.5 }, Math.PI);
  expect(camera.inside).toBe(1);
  expect(camera.position.z).toBeCloseTo(-21.5, 1);
});
