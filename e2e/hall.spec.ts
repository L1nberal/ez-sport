import { expect, type Page, test } from '@playwright/test';
import { inHall } from './rally.ts';

async function intoMatch(page: Page, mode: string, detail: number): Promise<void> {
  await page.goto(`/?debug=1&detail=${detail}`);
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  await page.evaluate(() => {
    window.__game!.setGuided();
    window.__game!.place(0, -13, 0);
  });
  await page.locator('.prompt .action').click();
  await page.getByRole('radio', { name: mode }).check();
  await page.getByRole('radio', { name: 'Khó' }).check();
  await page.getByRole('button', { name: 'Vào trận', exact: true }).click();
  await inHall(page);
  await page.evaluate(() => window.__game!.autoplay(true));
}

for (const mode of ['Đánh đơn', 'Đánh đôi']) {
  for (const detail of [0, 4]) {
    test(`${mode} stays within the budgets at detail ${detail}`, async ({ page, isMobile }) => {
      await intoMatch(page, mode, detail);
      // The most that is seen in a few seconds of play, with the paper of a point in the air.
      await page.evaluate(() => window.__game!.nextPoint());
      let calls = 0;
      let triangles = 0;
      for (let i = 0; i < 25; i++) {
        await page.waitForTimeout(120);
        const now = await page.evaluate(() => window.__game!.stats);
        calls = Math.max(calls, now.calls);
        triangles = Math.max(triangles, now.triangles);
      }
      console.log(`${mode}, detail ${detail}: ${calls} calls, ${triangles} triangles`);
      const [mostCalls, mostTriangles] = !isMobile ? [200, 800_000] : detail === 0 ? [110, 350_000] : [80, 200_000];
      expect(calls).toBeGreaterThan(10);
      expect(calls).toBeLessThanOrEqual(mostCalls);
      expect(triangles).toBeLessThanOrEqual(mostTriangles);
    });
  }
}

test('30 seconds of doubles between bots run evenly and use no more memory', async ({ page }, info) => {
  test.setTimeout(70_000);
  await intoMatch(page, 'Đánh đôi', 0);
  await page.waitForTimeout(4000);
  const before = await page.evaluate(() => window.__game!.memory);
  await page.evaluate(() => window.__game!.clearFrames());
  await page.waitForTimeout(30_000);
  const frames = [...(await page.evaluate(() => window.__game!.frames))].sort((a, b) => a - b);
  const at = (share: number) => frames[Math.min(frames.length - 1, Math.floor(frames.length * share))]!;
  const text = `${frames.length} frames, median ${(1000 / at(0.5)).toFixed(1)} fps, 99% under ${at(0.99).toFixed(1)} ms, slowest ${at(1).toFixed(1)} ms`;
  info.annotations.push({ type: 'frame times', description: text });
  console.log(`[${info.project.name}] ${text}`);
  expect(frames.length).toBeGreaterThan(300);
  expect(at(1)).toBeLessThan(100); // 50 ms is the target on an idle machine
  // Twelve more points: something left behind at each would show.
  for (let i = 0; i < 12; i++) {
    await page.evaluate(() => window.__game!.nextPoint());
    await page.waitForTimeout(250);
  }
  const after = await page.evaluate(() => window.__game!.memory);
  expect(after.geometries).toBeLessThanOrEqual(before.geometries + 2);
  // Each of the four faces has an open and a closed picture, loaded when first seen.
  expect(after.textures).toBeLessThanOrEqual(before.textures + 8);
});
