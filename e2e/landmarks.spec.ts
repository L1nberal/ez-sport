import { expect, type Page, test } from '@playwright/test';
import { average, open, place } from './game.ts';

/** Inside the first burst, and in the long pause after the last one. */
const BURST = 9.3;
const QUIET = 32;

/** By the fence near the river, looking up at the head and the wheel. */
async function lookAtLandmarks(page: Page): Promise<void> {
  await place(page, 30, -38, -0.6);
  await page.mouse.move(420, 200);
  await page.mouse.down();
  await page.mouse.move(420, 120, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(700);
}

/** Pixels as bright and yellow as flames, with the show at the given second. */
const flames = (page: Page, second: number) =>
  page.evaluate(
    (s) =>
      new Promise<number>((resolve) => {
        window.__game!.setTime(s);
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            const small = document.createElement('canvas');
            small.width = 480;
            small.height = 270;
            const ctx = small.getContext('2d')!;
            ctx.drawImage(document.querySelector<HTMLCanvasElement>('#game')!, 0, 0, 480, 270);
            const { data } = ctx.getImageData(0, 0, 480, 270);
            let count = 0;
            for (let i = 0; i < data.length; i += 4) {
              if (data[i]! > 240 && data[i + 1]! > 130 && data[i]! - data[i + 2]! > 55) count++;
            }
            resolve(count);
          }),
        );
      }),
    second,
  );

test('the dragon breathes fire in bursts', async ({ page }) => {
  await open(page); // by day, when the dragon itself keeps one colour
  await lookAtLandmarks(page);
  const quiet = await flames(page, QUIET);
  const burst = await flames(page, BURST);
  const after = await flames(page, 11);
  console.log(`flame pixels: quiet ${quiet}, burst ${burst}, after ${after}`);
  expect(burst).toBeGreaterThan(quiet + 60);
  expect(after).toBeLessThan(burst - 60);
});

test('at night the colours change over time', async ({ page }) => {
  await open(page);
  await page.evaluate(() => window.__game!.setMood('night'));
  await page.waitForTimeout(1900);
  await lookAtLandmarks(page);
  const part = { x: 0.2, y: 0, width: 0.6, height: 0.45 };
  const colourAt = async (second: number) => {
    await page.evaluate((s) => window.__game!.setTime(s), second);
    await page.waitForTimeout(150);
    return average(page, part);
  };
  const [first, later] = [await colourAt(24), await colourAt(36)];
  expect(Math.max(...first.map((v, i) => Math.abs(v - later[i]!)))).toBeGreaterThan(4);
});

test('the coloured lights stand still for people who prefer less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await page.evaluate(() => window.__game!.setMood('night'));
  await page.waitForTimeout(1900);
  await lookAtLandmarks(page);
  const part = { x: 0.2, y: 0, width: 0.6, height: 0.45 };
  const colourAt = async (second: number) => {
    await page.evaluate((s) => window.__game!.setTime(s), second);
    await page.waitForTimeout(150);
    return average(page, part);
  };
  const [first, later] = [await colourAt(24), await colourAt(36)];
  expect(Math.max(...first.map((v, i) => Math.abs(v - later[i]!)))).toBeLessThan(4);
});
