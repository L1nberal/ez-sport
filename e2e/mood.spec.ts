import { expect, type Page, test } from '@playwright/test';
import { MOOD_IDS } from '@racket/shared';
import { vi } from '../packages/client/src/i18n/vi.ts';
import { colours, open } from './game.ts';

/** Average colour of the picture, 0 to 255 for red, green and blue. */
const average = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number[]>((resolve) => {
        requestAnimationFrame(() => {
          const small = document.createElement('canvas');
          small.width = small.height = 16;
          const ctx = small.getContext('2d')!;
          ctx.drawImage(document.querySelector<HTMLCanvasElement>('#game')!, 0, 0, 16, 16);
          const { data } = ctx.getImageData(0, 0, 16, 16);
          const sum = [0, 0, 0];
          for (let i = 0; i < data.length; i++) if (i % 4 < 3) sum[i % 4]! += data[i]! / 256;
          resolve(sum);
        });
      }),
  );
const button = (page: Page) => page.locator('.mood-button');
const named = (id: (typeof MOOD_IDS)[number]) => vi.mood.button[id];
const FADED = 1900;

test('the button goes through day, sunset and night, and each looks different', async ({ page }) => {
  await open(page);
  const pictures: number[][] = [];
  for (const [i, id] of MOOD_IDS.entries()) {
    await expect(button(page)).toHaveAccessibleName(named(id));
    await page.waitForTimeout(i === 0 ? 300 : FADED);
    pictures.push(await average(page));
    await button(page).click();
    await expect(page.locator('.toast')).toHaveText(vi.mood.names[MOOD_IDS[(i + 1) % 3]!]);
  }
  await expect(button(page)).toHaveAccessibleName(named('day'));
  for (const [a, b] of [[0, 1], [1, 2], [2, 0]] as const) {
    const difference = Math.max(...pictures[a]!.map((v, i) => Math.abs(v - pictures[b]![i]!)));
    expect(difference).toBeGreaterThan(20);
  }
});

test('pressing quickly ends on the right mood', async ({ page }) => {
  await open(page);
  await page.evaluate(() => window.__game!.setMood('sunset'));
  await page.waitForTimeout(FADED);
  const sunset = await average(page);
  await page.evaluate(() => window.__game!.setMood('day'));
  for (let i = 0; i < 4; i++) await button(page).click({ delay: 20 });
  expect(await page.evaluate(() => window.__game!.mood)).toBe('sunset');
  await page.waitForTimeout(FADED);
  (await average(page)).forEach((v, i) => expect(Math.abs(v - sunset[i]!)).toBeLessThan(4));
});

test('night comes back as night after lost graphics', async ({ page }) => {
  await open(page);
  await page.evaluate(() => window.__game!.setMood('night'));
  await page.waitForTimeout(FADED);
  const before = await average(page);
  await page.evaluate(() => {
    const lose = document.querySelector<HTMLCanvasElement>('#game')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
    lose.loseContext();
    window.setTimeout(() => lose.restoreContext(), 200);
  });
  await expect(page.locator('.recovery')).toBeVisible();
  await expect(page.locator('.recovery')).toBeHidden({ timeout: 15_000 });
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__game!.mood)).toBe('night');
  (await average(page)).forEach((v, i) => expect(Math.abs(v - before[i]!)).toBeLessThan(6));
  expect(await colours(page)).toBeGreaterThan(30);
});

test('the button is easy to hit and out of the way', async ({ page, viewport }) => {
  await open(page);
  for (const size of viewport!.height < 500 ? [viewport!, { width: 667, height: 331 }] : [viewport!]) {
    await page.setViewportSize(size);
    await page.waitForTimeout(300);
    const box = (await button(page).boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    const map = (await page.locator('.minimap').boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(map.x - 6);
    const card = (await page.locator('.status-card').boundingBox())!;
    expect(box.x).toBeGreaterThan(card.x + card.width);
    if (size.height < 500) expect(box.y + box.height).toBeLessThan(size.height / 2);
  }
});
