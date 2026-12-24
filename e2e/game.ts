import { expect, type Locator, type Page } from '@playwright/test';
import type {} from '../packages/client/src/game.ts';

export async function open(page: Page): Promise<void> {
  await page.goto('/?debug=1&detail=0');
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
  await expect(page.locator('.loading')).toHaveCount(0);
}

export const player = (page: Page) => page.evaluate(() => ({ ...window.__game!.player }));

export const place = (page: Page, x: number, z: number, yaw = 0) =>
  page.evaluate(([px, pz, a]) => window.__game!.place(px!, pz!, a!), [x, z, yaw]);

export async function speed(page: Page): Promise<number> {
  const { vx, vz } = await player(page);
  return Math.hypot(vx, vz);
}

/** How many different colours the frame on screen has. A blank picture has one. */
export const colours = (page: Page) =>
  page.evaluate(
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

/** Average colour of the picture, or of a part of it: 0 to 255 for red, green and blue. */
export const average = (page: Page, part = { x: 0, y: 0, width: 1, height: 1 }) =>
  page.evaluate(
    (p) =>
      new Promise<number[]>((resolve) => {
        requestAnimationFrame(() => {
          const game = document.querySelector<HTMLCanvasElement>('#game')!;
          const small = document.createElement('canvas');
          small.width = small.height = 16;
          const ctx = small.getContext('2d')!;
          ctx.drawImage(game, p.x * game.width, p.y * game.height, p.width * game.width, p.height * game.height, 0, 0, 16, 16);
          const { data } = ctx.getImageData(0, 0, 16, 16);
          const sum = [0, 0, 0];
          for (let i = 0; i < data.length; i++) if (i % 4 < 3) sum[i % 4]! += data[i]! / 256;
          resolve(sum);
        });
      }),
    part,
  );

/** Takes the graphics away. Returns a way to give them back. */
export async function loseGraphics(page: Page) {
  const extension = await page.evaluateHandle(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
    canvas.dataset.first = 'yes';
    const lose = canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
    lose.loseContext();
    return lose;
  });
  return () => extension.evaluate((lose) => lose.restoreContext());
}

/** A tap on phones, a click with a mouse. */
export const press = (target: Locator, isMobile: boolean) => (isMobile ? target.tap() : target.click());
