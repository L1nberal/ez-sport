import { expect, type Page, test } from '@playwright/test';
import { PROTOCOL_VERSION } from '@racket/shared';
import { vi } from '../packages/client/src/i18n/vi.ts';
import { open, player, press } from './game.ts';
import { inHall, openLobby } from './rally.ts';

const card = (page: Page) => page.locator('.refresh');
const build = (page: Page) => page.evaluate(() => window.__game!.build);
const coins = (page: Page) => page.evaluate(() => window.__game!.save.coins);
const newest = (page: Page, number: string) => page.route('**/version.json', (route) => route.fulfill({ json: { build: number } }));
const hallGone = (page: Page) => page.route('**/assets/hall-*.js', (route) => route.fulfill({ status: 404 }));
const goIn = async (page: Page, isMobile: boolean) => {
  await openLobby(page, isMobile);
  await press(page.getByRole('button', { name: vi.lobby.practice }), isMobile);
};

test('files gone after an update: the card, and with one press the new game with everything kept', async ({ page, isMobile }, info) => {
  test.setTimeout(60_000);
  await open(page);
  const old = await build(page);
  await hallGone(page);
  await newest(page, 'brand-new');
  await goIn(page, isMobile);
  await expect(card(page)).toBeVisible();
  await expect(card(page)).toContainText(vi.refresh.text);
  await expect(page.getByText(vi.hall.failed)).toBeHidden();
  await page.waitForTimeout(400);
  await page.screenshot({ path: info.outputPath('card.png'), scale: 'css' });

  // The host has the new files.
  await page.unroute('**/assets/hall-*.js');
  await page.route('**/assets/index-*.js', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()).replaceAll(old, 'brand-new') });
  });
  await page.evaluate(() => window.__game!.setCoins(4321)); // not written down yet
  await press(card(page).getByRole('button', { name: vi.refresh.now }), isMobile);
  await expect.poll(() => page.evaluate(() => window.__game?.build).catch(() => null), { timeout: 20_000 }).toBe('brand-new');
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
  expect(await coins(page)).toBe(4321);
  await goIn(page, isMobile);
  await inHall(page);
});

test('the hall cannot be loaded but nothing is new, or there is no network: the old message', async ({ page, isMobile }) => {
  test.setTimeout(60_000);
  await open(page);
  await hallGone(page);
  await goIn(page, isMobile);
  await expect(page.getByText(vi.hall.failed)).toBeVisible();
  await expect(card(page)).toBeHidden();
  await expect(page.locator('.toast')).not.toHaveClass(/is-open/, { timeout: 8000 });
  await page.route('**/version.json', (route) => route.abort('internetdisconnected'));
  await goIn(page, isMobile);
  await expect(page.locator('.toast')).toHaveClass(/is-open/);
  await expect(card(page)).toBeHidden();
});

test('a server of another version: alone without a card, unless the page is old', async ({ page }) => {
  let asked = 0;
  await page.route('**/health', (route) => {
    asked++;
    return route.fulfill({ json: { ok: true, protocol: PROTOCOL_VERSION + 1, online: 5 } });
  });
  await open(page);
  await expect.poll(() => asked).toBeGreaterThan(2);
  await expect(page.locator('.online')).toHaveText(vi.online.alone);
  await expect(card(page)).toBeHidden();
  await newest(page, 'brand-new');
  await open(page);
  await expect(card(page)).toBeVisible();
});

test('a new version during a match waits for the campus; "later" is later', async ({ page, isMobile }) => {
  test.setTimeout(60_000);
  let foreign = false;
  await page.route('**/health', (route) => (foreign ? route.fulfill({ json: { ok: true, protocol: PROTOCOL_VERSION + 1 } }) : route.fulfill({ status: 404 })));
  await open(page);
  await page.evaluate(() => window.__game!.setGuided());
  await openLobby(page, isMobile);
  await press(page.getByRole('button', { name: vi.lobby.play }), isMobile);
  await inHall(page);
  let told = 0;
  await page.route('**/version.json', (route) => {
    told++;
    return route.fulfill({ json: { build: 'brand-new' } });
  });
  foreign = true;
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect.poll(() => told).toBe(1);
  await page.waitForTimeout(1000);
  await expect(card(page)).toBeHidden();
  await expect(card(page)).not.toHaveClass(/is-open/);
  await press(page.getByRole('button', { name: vi.pause.button }), isMobile);
  await press(page.getByRole('button', { name: vi.pause.giveUp }), isMobile);
  await press(page.getByRole('button', { name: vi.pause.sure }), isMobile);
  await press(page.getByRole('button', { name: vi.hall.leave }), isMobile);
  await expect(card(page)).toBeVisible({ timeout: 20_000 });

  // The game goes on meanwhile.
  const { z } = await player(page);
  await page.keyboard.down('KeyS');
  await expect.poll(async () => (await player(page)).z).toBeGreaterThan(z + 1);
  await page.keyboard.up('KeyS');
  await press(card(page).getByRole('button', { name: vi.refresh.later }), isMobile);
  await expect(card(page)).toBeHidden();
  await press(page.locator('.status-card'), isMobile);
  await press(page.getByRole('button', { name: vi.studio.done }), isMobile);
  await page.waitForTimeout(500);
  await expect(card(page)).toBeHidden();
});

test('two reloads that change nothing are enough', async ({ page, isMobile }) => {
  test.setTimeout(90_000);
  await open(page);
  await hallGone(page);
  await newest(page, 'never-comes');
  for (let i = 0; i < 2; i++) {
    await goIn(page, isMobile);
    const loaded = page.waitForEvent('load');
    await press(card(page).getByRole('button', { name: vi.refresh.now }), isMobile);
    await loaded;
    await expect(page.locator('html')).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
  }
  await goIn(page, isMobile);
  await expect(page.getByText(vi.hall.failed)).toBeVisible({ timeout: 20_000 });
  await expect(card(page)).toBeHidden();
});
