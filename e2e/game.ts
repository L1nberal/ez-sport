import { expect, type Page } from '@playwright/test';
import type {} from '../packages/client/src/game.ts';

export async function open(page: Page): Promise<void> {
  await page.goto('/?debug=1');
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
