import { expect, type Page, test } from '@playwright/test';
import { loseGraphics, open } from './game.ts';
import { inHall, openLobby } from './rally.ts';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const paused = (page: Page) => page.locator('.panel-card.pause');

async function inRally(page: Page, isMobile: boolean): Promise<void> {
  await open(page);
  await page.evaluate(() => window.__game!.setGuided());
  await openLobby(page, isMobile);
  await button(page, 'Vào trận').click();
  await inHall(page);
  await page.evaluate(() => window.__game!.autoplay(true));
  await page.waitForFunction(() => window.__game!.match!.phase === 'rally' && window.__game!.match!.hits >= 2, null, { timeout: 25_000 });
}
/** What must not change during a break. */
const frozen = (page: Page) =>
  page.evaluate(() => {
    const { tick, score, shuttle, hits, last, phase, seed } = window.__game!.match!;
    return { tick, score, shuttle, hits, last, phase, seed };
  });

async function goesOn(page: Page): Promise<void> {
  const before = await frozen(page);
  await button(page, 'Tiếp tục').click();
  await expect(page.locator('.call.is-open')).toContainText('3');
  expect(await frozen(page)).toEqual(before);
  await page.waitForTimeout(900);
  expect(await frozen(page)).toEqual(before);
  await expect.poll(async () => (await frozen(page)).tick, { timeout: 6000 }).toBeGreaterThan(before.tick);
}

test('Esc and P stop the match, and it goes on after a countdown', async ({ page, isMobile }) => {
  await inRally(page, isMobile);
  if (isMobile) await button(page, 'Tạm dừng').tap();
  else await page.keyboard.press('Escape');
  await expect(paused(page)).toBeVisible();
  const before = await frozen(page);
  await page.waitForTimeout(500);
  expect(await frozen(page)).toEqual(before);
  await goesOn(page);
  await page.keyboard.press('p');
  await expect(paused(page)).toBeVisible();
});

test('hiding the tab during a rally changes nothing', async ({ page, isMobile }) => {
  await inRally(page, isMobile);
  const hide = (hidden: boolean) =>
    page.evaluate((on) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => on });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  await hide(true);
  const before = await frozen(page);
  await page.waitForTimeout(700);
  await hide(false);
  await expect(paused(page)).toBeVisible();
  expect(await frozen(page)).toEqual(before);
  await goesOn(page);
});

test('turning the phone during a rally changes nothing', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'only phones are turned');
  await inRally(page, isMobile);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.rotate')).toBeVisible();
  const before = await frozen(page);
  await expect(paused(page)).toBeHidden();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(paused(page)).toBeVisible();
  expect(await frozen(page)).toEqual(before);
  await goesOn(page);
});

test('losing the graphics during a rally changes nothing', async ({ page, isMobile }) => {
  test.setTimeout(60_000);
  await inRally(page, isMobile);
  const restore = await loseGraphics(page);
  await expect(page.locator('.recovery.is-open')).toBeVisible();
  const before = await frozen(page);
  await restore();
  await expect(paused(page)).toBeVisible({ timeout: 30_000 });
  expect(await frozen(page)).toEqual(before);
  await goesOn(page);
});

test('giving up asks first and earns nothing', async ({ page, isMobile }) => {
  await inRally(page, isMobile);
  await button(page, 'Tạm dừng').click();
  await button(page, 'Bỏ cuộc').click();
  await button(page, 'Đấu tiếp').click();
  await button(page, 'Bỏ cuộc').click();
  await button(page, 'Bỏ cuộc luôn').click();
  await expect(page.locator('.panel-card.result')).toBeVisible();
  await expect(page.locator('#result-title')).toHaveText('Thua mất rồi');
  await expect(page.locator('.result-note')).toHaveText('Bạn đã bỏ cuộc.');
  expect(await page.evaluate(() => window.__game!.save.coins)).toBe(0);
  await button(page, 'Đấu lại').click();
  await expect(page.locator('.score-points')).toHaveText(['0', '0']);
});

test('the guide can be read again during a match, which waits', async ({ page, isMobile }) => {
  await inRally(page, isMobile);
  await button(page, 'Tạm dừng').click();
  const before = await frozen(page);
  await button(page, 'Hướng dẫn').click();
  await expect(page.locator('.guide.is-open')).toBeVisible();
  await page.waitForTimeout(600);
  await button(page, 'Bỏ qua').click();
  await expect(paused(page)).toBeVisible();
  expect(await frozen(page)).toEqual(before);
});
