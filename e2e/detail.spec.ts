import { expect, test } from '@playwright/test';
import { colours, open, place } from './game.ts';

test('a slow device gets less detail by itself, and the picture stays', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/?debug=1');
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
  expect(await page.evaluate(() => window.__game!.detail)).toBe(0);
  // Every frame takes 40 ms, whatever this computer can do.
  await page.evaluate(() => {
    const work = () => {
      const end = performance.now() + 40;
      while (performance.now() < end);
      requestAnimationFrame(work);
    };
    requestAnimationFrame(work);
  });
  await expect.poll(() => page.evaluate(() => window.__game!.detail), { timeout: 30_000 }).toBeGreaterThan(0);
  expect(await colours(page)).toBeGreaterThan(40);
});

test('a change of detail is quick and keeps the picture', async ({ page }) => {
  await open(page);
  await expect(page.locator('html')).toHaveAttribute('data-models', 'done', { timeout: 20_000 });
  await place(page, 0, -36); // everything that changes is in view
  await page.waitForTimeout(500);
  await page.evaluate(() => window.__game!.clearFrames());
  let level = 0;
  for (const step of [1, -1]) {
    for (;;) {
      await page.evaluate((to) => window.__game!.setDetail(to), level + step);
      await page.waitForTimeout(450);
      const now = await page.evaluate(() => window.__game!.detail);
      if (level + step < 0 || now === level) break;
      level = now;
      expect(await colours(page)).toBeGreaterThan(40);
    }
  }
  expect(level).toBe(0);
  const slowest = Math.max(...(await page.evaluate(() => window.__game!.frames)));
  expect(slowest).toBeLessThan(100);
});

test('the level stays when the graphics are lost', async ({ page }) => {
  await open(page);
  await page.evaluate(() => window.__game!.setDetail(2));
  await page.evaluate(() => {
    const lose = document.querySelector<HTMLCanvasElement>('#game')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
    lose.loseContext();
  });
  await expect(page.locator('.recovery')).toBeVisible();
  await expect(page.locator('.recovery')).toBeHidden({ timeout: 15_000 });
  expect(await page.evaluate(() => window.__game!.detail)).toBe(2);
  expect(await colours(page)).toBeGreaterThan(40);
});

test('the lowest level stays within its budget at all times of day', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phones only');
  await page.goto('/?debug=1&detail=4');
  await expect(page.locator('html')).toHaveAttribute('data-models', 'done', { timeout: 20_000 });
  await page.evaluate(() => window.__game!.setLook({ hair: 'spiky', expression: 'happy', shirt: 'green', hairColor: 'black' }));
  for (const mood of ['day', 'sunset', 'night'] as const) {
    await page.evaluate((id) => window.__game!.setMood(id), mood);
    for (const z of [18, 0, -36]) {
      await place(page, 0, z);
      await page.waitForTimeout(400);
      const { calls, triangles } = await page.evaluate(() => window.__game!.stats);
      expect(calls, `${mood} at ${z}`).toBeLessThanOrEqual(130);
      expect(triangles, `${mood} at ${z}`).toBeLessThanOrEqual(400_000);
    }
  }
});
