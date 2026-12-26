import { expect } from '@playwright/test';
import { place } from './game.ts';
import { at, lookOf, online, test } from './online.ts';

test.use({ slow: true });
const SPEED = 5;

test('on a mobile network with pauses people walk on, hurry after a pause, and never leap or go back', async ({ world }, info) => {
  test.setTimeout(60_000);
  const page = await world.visit();
  await Promise.all(Array.from({ length: 20 }, async (_, i) => {
    const radius = 7 + (i % 5) * 1.8;
    const path = (s: number) => {
      const angle = i * 2.4 + (s * SPEED) / radius;
      return at(Math.sin(angle) * radius, Math.cos(angle) * radius, angle + Math.PI / 2);
    };
    (await world.bot(`Khách ${i}`, path(0), lookOf(i))).walk(path);
  }));
  await place(page, 0, 14);
  await expect.poll(async () => (await online(page)).people.length).toBe(20);
  await page.waitForTimeout(2000);
  const seen = await page.evaluate(
    () =>
      new Promise<{ steps: number; even: number; back: number; fastest: number; states: string[] }>((resolve) => {
        const last = new Map<number, { x: number; z: number }>();
        const result = { steps: 0, even: 0, back: 0, fastest: 0, states: new Set<string>() };
        const start = performance.now();
        let before = start;
        const frame = () => {
          const now = performance.now();
          const { people, state } = window.__game!.online;
          result.states.add(state);
          for (const { id, x, z } of people) {
            const old = last.get(id);
            if (old && now - before > 5) {
              const speed = (Math.hypot(x - old.x, z - old.z) / (now - before)) * 1000;
              result.steps++;
              if (Math.abs(speed - 5) < 1.25) result.even++;
              if (old.z * x - old.x * z < -0.01) result.back++;
              result.fastest = Math.max(result.fastest, speed);
            }
            last.set(id, { x, z });
          }
          before = now;
          if (now - start < 12_000) requestAnimationFrame(frame);
          else resolve({ ...result, states: [...result.states] });
        };
        requestAnimationFrame(frame);
      }),
  );
  console.log(`[${info.project.name}] ${((seen.even / seen.steps) * 100).toFixed(1)} % even, fastest ${seen.fastest.toFixed(1)} m/s`);
  expect(seen.states).toEqual(['online']);
  expect(seen.back).toBe(0);
  expect(seen.even / seen.steps).toBeGreaterThan(0.85);
  // 12 m/s are for catching up. A frame may be measured a little short.
  expect(seen.fastest).toBeLessThan((SPEED + 12) * 1.5);
});
