import { PerspectiveCamera, Vector3 } from 'three';
import { expect, test } from 'vitest';
import { HALL } from '../hall/size.ts';
import { COURT_CORNERS, COURT_LENS, CourtCamera } from './courtCamera.ts';

function seen(camera: CourtCamera, aspect: number): Vector3[] {
  const lens = new PerspectiveCamera(COURT_LENS, aspect, 0.3, 120);
  lens.position.set(camera.position.x, camera.position.y, camera.position.z);
  lens.lookAt(camera.lookAt.x, camera.lookAt.y, camera.lookAt.z);
  lens.updateMatrixWorld();
  return COURT_CORNERS.map(([x, z]) => new Vector3(x, 0, z).project(lens));
}

test.each([16 / 9, 16 / 10, 19.5 / 9])('the whole court is in the picture at %f, wherever the player stands', (aspect) => {
  for (const end of [1, -1] as const) {
    for (const x of [-4, 0, 4]) {
      for (const shuttle of [0, 9]) {
        const camera = new CourtCamera();
        camera.snapTo(end);
        for (let i = 0; i < 200; i++) camera.update(x, shuttle, end, 1 / 60);
        for (const p of seen(camera, aspect)) {
          expect(Math.abs(p.x)).toBeLessThan(1);
          expect(Math.abs(p.y)).toBeLessThan(1);
        }
      }
    }
  }
});

test('on the way round it stays inside the walls', () => {
  const camera = new CourtCamera();
  camera.snapTo(1);
  let widest = 0;
  for (let i = 0; i < 100; i++) {
    camera.update(4, 0, -1, 1 / 60);
    widest = Math.max(widest, Math.abs(camera.position.x));
  }
  expect(widest).toBeGreaterThan(7);
  expect(widest).toBeLessThan(HALL.width / 2 - 1);
});

test('it walks round when ends change, and jumps there for those who want less motion', () => {
  const camera = new CourtCamera();
  camera.snapTo(1);
  camera.update(0, 0, -1, 0.1);
  expect(camera.position.z).toBeGreaterThan(5);
  for (let i = 0; i < 100; i++) camera.update(0, 0, -1, 1 / 60);
  expect(camera.position.z).toBeLessThan(-12);
  const calm = new CourtCamera(true);
  calm.snapTo(1);
  calm.push(1);
  calm.update(0, 0, -1, 1 / 60);
  expect(calm.position.z).toBeCloseTo(-14.8, 5);
});
