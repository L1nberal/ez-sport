import { expect, type Page, test } from '@playwright/test';
import { CAMPUS } from '@racket/shared';
// Brings in the type of window.__game.
import type {} from '../packages/client/src/game.ts';

async function open(page: Page): Promise<void> {
  await page.goto('/?debug=1');
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
}
const player = (page: Page) => page.evaluate(() => ({ ...window.__game!.player }));

async function dragCamera(page: Page, dx: number): Promise<void> {
  const { width, height } = page.viewportSize()!;
  await page.mouse.move(width / 2, height / 2);
  await page.mouse.down();
  await page.mouse.move(width / 2 + dx, height / 2, { steps: 12 });
  await page.mouse.up();
}

test('the picture is really drawn', async ({ page }) => {
  await open(page);
  // Reads the frame the game has just drawn, scaled down to a few pixels.
  const colours = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        requestAnimationFrame(() => {
          const small = document.createElement('canvas');
          small.width = 32;
          small.height = 18;
          const ctx = small.getContext('2d')!;
          ctx.drawImage(document.querySelector<HTMLCanvasElement>('#game')!, 0, 0, 32, 18);
          const { data } = ctx.getImageData(0, 0, 32, 18);
          const seen = new Set<string>();
          for (let i = 0; i < data.length; i += 4) {
            if (data[i + 3]! > 250) seen.add([data[i]! >> 4, data[i + 1]! >> 4, data[i + 2]! >> 4].join());
          }
          resolve(seen.size);
        });
      }),
  );
  expect(colours).toBeGreaterThan(40);
});

test('W runs north, and follows the camera after a drag', async ({ page }) => {
  await open(page);
  const start = await player(page);
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(700);
  await page.keyboard.up('KeyW');
  const north = await player(page);
  expect(north.z).toBeLessThan(start.z - 3);
  expect(Math.abs(north.x - start.x)).toBeLessThan(0.1);

  await dragCamera(page, 260);
  await page.waitForTimeout(900);
  const before = await player(page);
  const yaw = await page.evaluate(() => window.__game!.yaw);
  expect(Math.abs(yaw)).toBeGreaterThan(1);
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(400);
  await page.keyboard.up('KeyW');
  const after = await player(page);
  const moved = Math.hypot(after.x - before.x, after.z - before.z);
  expect(moved).toBeGreaterThan(1.5);
  expect((after.x - before.x) / moved).toBeCloseTo(-Math.sin(yaw), 1);
  expect((after.z - before.z) / moved).toBeCloseTo(-Math.cos(yaw), 1);
});

test('the fountain is solid, and Space jumps', async ({ page }) => {
  await open(page);
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(2500);
  const p = await player(page);
  expect(Math.hypot(p.x - CAMPUS.fountain.x, p.z - CAMPUS.fountain.z)).toBeGreaterThanOrEqual(
    CAMPUS.fountain.radius + CAMPUS.player.radius - 0.001,
  );
  await page.keyboard.up('KeyW');
  await page.keyboard.press('Space');
  await expect.poll(async () => (await player(page)).y, { intervals: [30] }).toBeGreaterThan(0.5);
});

test('losing focus stops the player', async ({ page }) => {
  await open(page);
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(300);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.waitForTimeout(400);
  const p = await player(page);
  expect(Math.hypot(p.vx, p.vz)).toBeLessThan(0.01);
});

test('30 seconds of running, with frame times recorded', async ({ page }, info) => {
  test.setTimeout(70_000);
  await open(page);
  expect((await page.evaluate(() => window.__game!.stats)).calls).toBeLessThanOrEqual(150);
  await page.waitForTimeout(500);
  await page.evaluate(() => window.__game!.clearFrames());
  await page.keyboard.down('KeyW');
  const end = Date.now() + 30_000;
  for (let turn = 0; Date.now() < end; turn++) {
    await page.waitForTimeout(1100);
    await dragCamera(page, turn % 5 === 4 ? -300 : 170);
    if (turn % 3 === 0) await page.keyboard.press('Space');
  }
  await page.keyboard.up('KeyW');
  const frames = [...(await page.evaluate(() => window.__game!.frames))].sort((a, b) => a - b);
  const at = (share: number) => frames[Math.min(frames.length - 1, Math.floor(frames.length * share))]!;
  const text = `${frames.length} frames, median ${(1000 / at(0.5)).toFixed(1)} fps, 99% under ${at(0.99).toFixed(1)} ms, slowest ${at(1).toFixed(1)} ms`;
  info.annotations.push({ type: 'frame times', description: text });
  console.log(`[${info.project.name}] ${text}`);
  // Loose on purpose: tests share the machine. The real target is checked on an idle desktop.
  expect(frames.length).toBeGreaterThan(300);
});
