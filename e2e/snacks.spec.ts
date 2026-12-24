import { CAMPUS } from '@racket/shared';
import { expect, type Page, test } from '@playwright/test';
import { open, place, player, press, speed } from './game.ts';
import { inHall, openLobby } from './rally.ts';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const save = (page: Page) => page.evaluate(() => window.__game!.save);
const stallOf = (id: string) => CAMPUS.zones.find((z) => z.id === id)!;

async function visit(page: Page, id: 'fishball' | 'drinks', isMobile: boolean): Promise<void> {
  const { x, z } = stallOf(id);
  await place(page, x, z);
  await press(page.locator('.prompt .action'), isMobile);
  await expect(page.locator('.panel-card.stall')).toBeVisible();
}
/** The fastest the player gets on the long way in from the south gate. */
async function topSpeed(page: Page): Promise<number> {
  await place(page, 0, 38);
  await page.keyboard.down('w');
  await page.waitForTimeout(700);
  const top = await speed(page);
  await page.keyboard.up('w');
  return top;
}

test('fish balls make the player faster until they wear off, also after a reload', async ({ page, isMobile }) => {
  await open(page);
  await page.evaluate(() => window.__game!.setCoins(200));
  await visit(page, 'fishball', isMobile);
  await button(page, 'Mua').click();
  expect((await save(page)).coins).toBe(50);
  await expect(page.locator('.snack').first()).toBeVisible();
  expect(await topSpeed(page)).toBeCloseTo(12.42, 1);
  await page.waitForTimeout(5500);
  const left = (await save(page)).snacks.fishball;
  expect(left).toBeLessThan(116);
  await page.waitForTimeout(500);
  await open(page);
  const after = await page.evaluate(() => window.__game!.snacks.fishball);
  expect(after).toBeLessThanOrEqual(left);
  expect(after).toBeGreaterThan(left - 12);
  await page.evaluate(() => window.__game!.digest(114));
  await expect.poll(() => page.evaluate(() => window.__game!.snacks.fishball), { timeout: 8000 }).toBe(0);
  await expect(page.locator('.snack').first()).toBeHidden();
  expect(await topSpeed(page)).toBeCloseTo(9.2, 1);
});

test('tea makes the player jump higher', async ({ page, isMobile }) => {
  await open(page);
  await page.evaluate(() => window.__game!.setCoins(120));
  const height = async () => {
    await place(page, 0, 30);
    return page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          let top = 0;
          window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
          const timer = setInterval(() => (top = Math.max(top, window.__game!.player.y)), 4);
          setTimeout(() => {
            window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' }));
            clearInterval(timer);
            resolve(top);
          }, 1300);
        }),
    );
  };
  const before = await height();
  await visit(page, 'drinks', isMobile);
  await button(page, 'Mua').click();
  expect((await height()) / before).toBeCloseTo(1.5625, 1);
});

test('without enough coins the stall says how many are missing and shows the way to the arena', async ({ page, isMobile }) => {
  await open(page);
  await page.evaluate(() => window.__game!.setCoins(149));
  await visit(page, 'fishball', isMobile);
  await expect(page.locator('.stall-missing')).toContainText('Còn thiếu 1 xu.');
  await expect(button(page, 'Mua')).toBeHidden();
  await button(page, 'Tới nhà thi đấu').click();
  const { x, z } = stallOf('badminton');
  await expect.poll(async () => { const p = await player(page); return Math.hypot(p.x - x, p.z - z); }, { timeout: 15_000 }).toBeLessThan(1);
});

test('in a match snacks do nothing and their time stands still', async ({ page, isMobile }) => {
  await open(page);
  await page.evaluate(() => {
    window.__game!.setGuided();
    window.__game!.setCoins(270);
  });
  await visit(page, 'fishball', isMobile);
  await button(page, 'Mua').click();
  await visit(page, 'drinks', isMobile);
  await button(page, 'Mua').click();
  expect((await save(page)).coins).toBe(0);
  await openLobby(page, isMobile);
  await button(page, 'Vào trận').click();
  await inHall(page);
  const before = await page.evaluate(() => window.__game!.snacks);
  await page.evaluate(() => window.__game!.autoplay(true));
  const top = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let most = 0;
        const timer = setInterval(() => {
          const { vx, vz } = window.__game!.match!.bodies[0]!.move;
          most = Math.max(most, Math.hypot(vx, vz));
        }, 5);
        setTimeout(() => {
          clearInterval(timer);
          resolve(most);
        }, 6000);
      }),
  );
  expect(top).toBeLessThanOrEqual(5.21);
  expect(await page.evaluate(() => window.__game!.snacks)).toEqual(before);
});
