import { expect, type Page, test } from '@playwright/test';
import { EXPRESSIONS, HAIR_STYLES, type Look, SHIRT_COLORS } from '@racket/shared';
import { open, place } from './game.ts';

const LOOK: Look = { hair: 'spiky', expression: 'happy', shirt: 'green', hairColor: 'chestnut' };
/** Open ground in front of the plaza, with the player's face to the camera. */
async function pose(page: Page): Promise<void> {
  await page.evaluate(() => window.__game!.place(0, 24, 0, true));
  await page.waitForTimeout(400);
}

/** The player's part of the picture as small colour values, taken while the eyes are open or closed. */
const portrait = (page: Page, look: Look, closed = false) =>
  page.evaluate(
    ([wanted, shut]) =>
      new Promise<number[]>((resolve) => {
        const game = window.__game!;
        game.setLook(wanted as Look);
        let seen = 0;
        const frame = () => {
          requestAnimationFrame(frame2);
        };
        const frame2 = () => {
          if (game.blinking !== shut) seen = 0;
          else seen++;
          if (seen < 2) return frame();
          const source = document.querySelector<HTMLCanvasElement>('#game')!;
          const small = document.createElement('canvas');
          small.width = small.height = 40;
          const ctx = small.getContext('2d', { willReadFrequently: true })!;
          const size = source.height * 0.26;
          ctx.drawImage(source, source.width / 2 - size / 2, source.height * 0.38, size, size, 0, 0, 40, 40);
          resolve([...ctx.getImageData(0, 0, 40, 40).data].filter((_, i) => i % 4 < 3));
        };
        frame();
      }),
    [look, closed] as const,
  );
/** Share of values that clearly changed. */
const difference = (a: readonly number[], b: readonly number[]) => a.filter((v, i) => Math.abs(v - b[i]!) > 24).length / a.length;

for (const [field, choices, least] of [
  ['hair', HAIR_STYLES, 0.02],
  ['expression', EXPRESSIONS, 0.004],
  ['shirt', SHIRT_COLORS, 0.02],
] as const) {
  test(`every choice of ${field} looks different`, async ({ page }, info) => {
    await open(page);
    await pose(page);
    const pictures: number[][] = [];
    for (const choice of choices) pictures.push(await portrait(page, { ...LOOK, [field]: choice }));
    let smallest = 1;
    pictures.forEach((a, i) => pictures.slice(i + 1).forEach((b) => (smallest = Math.min(smallest, difference(a, b)))));
    console.log(`[${info.project.name}] ${field}: smallest difference ${(smallest * 100).toFixed(1)}%`);
    expect(smallest).toBeGreaterThan(least);
  });
}

test('the character blinks', async ({ page }) => {
  await open(page);
  await pose(page);
  const closed = await portrait(page, LOOK, true);
  const opened = await portrait(page, LOOK, false);
  expect(difference(closed, opened)).toBeGreaterThan(0.004);
});

test('everyone has a name tag, which goes away in the distance', async ({ page }) => {
  await open(page);
  await place(page, 0, 8);
  await expect.poll(() => page.evaluate(() => window.__game!.tags)).toBe(6);
  await place(page, 0, 38);
  await expect.poll(() => page.evaluate(() => window.__game!.tags)).toBeLessThan(6);
});

test('changing look and name two hundred times leaves nothing behind', async ({ page }) => {
  await open(page);
  await expect(page.locator('html')).toHaveAttribute('data-models', 'done');
  await place(page, 0, 24);
  await page.waitForTimeout(6500); // everyone has blinked once, which brings in their closed eyes
  const [before, after] = await page.evaluate(
    async ([hairs, faces, shirts, look]) => {
      const game = window.__game!;
      const drawn = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const base = async () => {
        game.setLook(look as Look);
        game.setNickname('Nguyễn Thị Ẵm');
        await drawn();
        return { ...game.memory };
      };
      const first = await base();
      for (let i = 0; i < 200; i++) {
        game.setLook({ hair: hairs[i % 6]!, expression: faces[i % 5]!, shirt: shirts[i % 8]!, hairColor: 'blonde' });
        game.setNickname(`Cáo Vui ${i}`);
        await new Promise(requestAnimationFrame);
      }
      return [first, await base()];
    },
    [HAIR_STYLES, EXPRESSIONS, SHIRT_COLORS, LOOK] as const,
  );
  // Something in the city may be drawn for the first time meanwhile; a leak would add dozens.
  expect(after!.geometries - before!.geometries).toBeLessThanOrEqual(2);
  expect(after!.textures - before!.textures).toBeLessThanOrEqual(2);
});

test('odd looks from outside become the default', async ({ page }) => {
  await open(page);
  const look = await page.evaluate(() => {
    window.__game!.setLook({ hair: '__proto__', expression: 'x', shirt: 5 } as unknown as Look);
    return window.__game!.look;
  });
  expect(look).toEqual(LOOK);
});
