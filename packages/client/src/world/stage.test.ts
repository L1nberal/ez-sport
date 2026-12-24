import type { Material, Mesh, MeshBasicMaterial, MeshStandardMaterial } from 'three';
import { expect, test } from 'vitest';
import { ball, finishMaterial, opening, seeThroughGroup, setLampLevel, Shapes } from './stage.ts';

test.each([opening, seeThroughGroup])('lights with their own shader still come on at night (%o)', (own) => {
  const group = own(new Shapes().add(ball(1), 0xffffff, {}, 'lamp').add(ball(1), 0xffffff, {}, 'glow').build('lights'));
  const [lamp, glow] = (group.children as Mesh[]).map((m) => m.material as Material);
  expect(lamp).not.toBe(finishMaterial('lamp'));
  setLampLevel(0);
  expect((lamp as MeshStandardMaterial).emissiveIntensity).toBe(0);
  const day = (glow as MeshBasicMaterial).color.r;
  setLampLevel(1);
  expect((lamp as MeshStandardMaterial).emissiveIntensity).toBeGreaterThan(2);
  expect((glow as MeshBasicMaterial).color.r).toBeGreaterThan(day);
});
