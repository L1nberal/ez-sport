import { expect, type Page, test } from '@playwright/test';
import { average, open, place } from './game.ts';

/** Limits from 02-RESEARCH.md. Everything drawn in one frame counts, shadows and reflections included. */
const BUDGET = {
  desktop: { calls: 350, triangles: 1_600_000 },
  phone: { calls: 200, triangles: 900_000 },
} as const;
const VIEWS = {
  start: [0, 16.5, 0],
  'plaza, facing north': [0, 6, 0],
  'plaza, facing west': [-6, 0, Math.PI / 2],
  'north gate': [0, -38, 0],
  'south gate': [0, 38, Math.PI],
  'both landmarks': [30, -38, -0.6],
} as const;

const settle = (page: Page) => page.waitForTimeout(700);
const stats = (page: Page) => page.evaluate(() => window.__game!.stats);
/** The water as seen through the north gate, between the railing and the far bank. */
async function lookAtRiver(page: Page): Promise<void> {
  await place(page, 0, -38.5);
  await settle(page);
}

test('the campus with its city stays inside the limits', async ({ page }, info) => {
  const budget = BUDGET[info.project.name as keyof typeof BUDGET];
  await open(page);
  for (const [name, [x, z, yaw]] of Object.entries(VIEWS)) {
    await place(page, x, z, yaw);
    await settle(page);
    const { calls, triangles } = await stats(page);
    console.log(`[${info.project.name}] ${name}: ${calls} calls, ${Math.round(triangles / 1000)}k triangles`);
    expect(calls, name).toBeGreaterThan(20);
    expect(calls, name).toBeLessThanOrEqual(budget.calls);
    expect(triangles, name).toBeLessThanOrEqual(budget.triangles);
  }
});

test('the reflection costs nothing while the river is out of view', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'phones have no mirror');
  await open(page);
  const measure = async (yaw: number) => {
    await place(page, 0, 25, yaw);
    await settle(page);
    // Everything drawn into a picture of the mirror's size.
    return page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          const gl = document.querySelector<HTMLCanvasElement>('#game')!.getContext('webgl2')!;
          const viewport = gl.viewport.bind(gl);
          let mirrors = 0;
          gl.viewport = (x, y, w, h) => {
            if (w === 1024 && h === 512) mirrors++;
            viewport(x, y, w, h);
          };
          window.setTimeout(() => {
            gl.viewport = viewport;
            resolve(mirrors);
          }, 400);
        }),
    );
  };
  expect(await measure(0)).toBeGreaterThan(0);
  expect(await measure(Math.PI)).toBe(0);
});

test('the river moves', async ({ page }) => {
  await open(page);
  await lookAtRiver(page);
  const water = { x: 0.2, y: 0.15, width: 0.25, height: 0.06 };
  const picture = () => page.evaluate(
    (p) =>
      new Promise<number[]>((resolve) => {
        requestAnimationFrame(() => {
          const game = document.querySelector<HTMLCanvasElement>('#game')!;
          const small = document.createElement('canvas');
          small.width = 64;
          small.height = 16;
          const ctx = small.getContext('2d')!;
          ctx.drawImage(game, p.x * game.width, p.y * game.height, p.width * game.width, p.height * game.height, 0, 0, 64, 16);
          resolve([...ctx.getImageData(0, 0, 64, 16).data]);
        });
      }),
    water,
  );
  const first = await picture();
  await page.waitForTimeout(1200);
  const second = await picture();
  const changed = first.filter((v, i) => Math.abs(v - second[i]!) > 6).length;
  expect(changed).toBeGreaterThan(first.length * 0.02);
});

test('city and river come back after lost graphics', async ({ page }) => {
  await open(page);
  await page.evaluate(() => window.__game!.setMood('sunset'));
  await page.waitForTimeout(1900);
  await lookAtRiver(page);
  await expect(page.locator('html')).toHaveAttribute('data-models', 'done');
  // The same moment both times, so that boats and traffic are compared too.
  const sample = async () => {
    await page.evaluate(() => window.__game!.setTime(6));
    return [...(await average(page, { x: 0.2, y: 0, width: 0.4, height: 0.3 })), ...(await average(page, { x: 0.2, y: 0.3, width: 0.6, height: 0.3 }))];
  };
  const before = await sample();
  await page.evaluate(() => {
    const lose = document.querySelector<HTMLCanvasElement>('#game')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
    lose.loseContext();
    window.setTimeout(() => lose.restoreContext(), 200);
  });
  await expect(page.locator('.recovery')).toBeVisible();
  await expect(page.locator('.recovery')).toBeHidden({ timeout: 15_000 });
  await settle(page);
  (await sample()).forEach((v, i) => expect(Math.abs(v - before[i]!)).toBeLessThan(8));
});
