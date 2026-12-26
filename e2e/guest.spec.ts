import { expect, type Page, test } from '@playwright/test';
import { encodeSave } from '@racket/shared';
import { vi } from '../packages/client/src/i18n/vi.ts';
import { open, player, press } from './game.ts';

const welcome = (page: Page) => page.getByText(vi.welcome.title);
const save = (page: Page) => page.evaluate(() => window.__game!.save);
const ME = { nickname: 'Nguyễn Thị Ẵm', look: { hair: 'cap', expression: 'cool', shirt: 'navy', hairColor: 'blonde' } } as const;

async function become(page: Page): Promise<void> {
  await page.evaluate((me) => {
    const game = window.__game!;
    game.setLook(me.look);
    game.setNickname(me.nickname);
    game.setCoins(4321);
  }, ME);
}
async function openCode(page: Page, isMobile: boolean): Promise<void> {
  await press(page.getByRole('button', { name: vi.menu.button }), isMobile);
  await press(page.getByRole('button', { name: vi.menu.code, exact: true }), isMobile);
  await expect(page.getByRole('dialog', { name: vi.code.title })).toBeVisible();
}

test('the greeting comes once, and playing on closes it', async ({ page, isMobile }) => {
  await open(page);
  await expect(welcome(page)).toBeVisible();
  await expect(page.locator('.welcome')).toContainText((await save(page)).nickname);
  await press(page.getByRole('button', { name: vi.welcome.play }), isMobile);
  await expect(welcome(page)).toBeHidden();
  await page.waitForTimeout(400);
  const { nickname } = await save(page);

  // The second visit: no greeting, but once the advice about the code.
  await open(page);
  await expect(page.getByText(vi.code.remind)).toBeVisible();
  await expect(welcome(page)).toBeHidden();
  expect((await save(page)).nickname).toBe(nickname);
  await page.waitForTimeout(400);
  await open(page);
  await page.waitForTimeout(300);
  await expect(page.getByText(vi.code.remind)).toBeHidden();
});

test('the greeting leads to the studio', async ({ page, isMobile }) => {
  await open(page);
  await press(page.getByRole('button', { name: vi.welcome.change }), isMobile);
  await expect(page.getByRole('dialog', { name: vi.studio.title })).toBeVisible();
  await expect(welcome(page)).toBeHidden();
});

test('running to a place, or walking a while, closes the greeting', async ({ page }) => {
  await open(page);
  await page.keyboard.down('KeyS');
  await page.waitForTimeout(1500);
  await expect(welcome(page)).toBeVisible();
  await expect(welcome(page)).toBeHidden({ timeout: 8000 });
  await page.keyboard.up('KeyS');
  const other = await page.context().browser()!.newContext({ viewport: page.viewportSize()! });
  const fresh = await other.newPage();
  await open(fresh);
  await fresh.locator('.minimap canvas').click({ position: { x: 40, y: 60 } });
  await expect(welcome(fresh)).toBeHidden();
  await other.close();
});

test('look, name, coins and mood are back after a reload, also when one copy is lost', async ({ page, isMobile }) => {
  await open(page);
  await become(page);
  await press(page.getByRole('button', { name: vi.mood.button.day }), isMobile);
  const before = await save(page);
  expect(before.mood).not.toBe('day');
  await open(page); // at once: leaving the page writes what is still waiting
  expect(await save(page)).toMatchObject({ ...ME, coins: 4321, mood: before.mood, guestId: before.guestId });
  expect(await page.evaluate(() => window.__game!.mood)).toBe(before.mood);
  await page.waitForTimeout(500);
  await page.evaluate(() => localStorage.clear());
  await open(page);
  expect(await save(page)).toMatchObject({ ...ME, coins: 4321, guestId: before.guestId });
});

test('a code brings the character to another browser, and to a second tab', async ({ page, isMobile, browser, contextOptions }) => {
  test.setTimeout(60_000); // three games at once
  await open(page);
  await become(page);
  await openCode(page, isMobile);
  const code = await page.getByLabel(vi.code.mine).inputValue();
  const mine = await save(page);
  expect(code).not.toContain(mine.guestId);

  const context = await browser.newContext({ ...contextOptions, hasTouch: isMobile, isMobile, viewport: page.viewportSize()! });
  const other = await context.newPage();
  const second = await context.newPage();
  await open(other);
  await open(second);
  await openCode(other, isMobile);
  const paste = other.getByLabel(vi.code.paste);
  await paste.fill(`${code.slice(0, -1)}!`);
  await expect(other.getByText(vi.code.invalid)).toBeVisible();
  await expect(other.getByRole('button', { name: vi.code.use })).toBeHidden();
  await paste.fill('RC9.abc');
  await expect(other.getByText(vi.code.newer)).toBeVisible();
  await paste.fill(` ${code.slice(0, 10)}\n${code.slice(10)} `);
  await expect(other.locator('.code-preview')).toContainText(ME.nickname);
  await expect(other.getByText(vi.code.replace)).toBeVisible();
  expect((await save(other)).nickname).not.toBe(ME.nickname); // only shown so far
  await press(other.getByRole('button', { name: vi.code.use }), isMobile);
  await expect(other.getByText(vi.code.used)).toBeVisible();
  const theirs = await save(other);
  expect(theirs).toMatchObject({ ...ME, coins: 4321 });
  expect(theirs.guestId).not.toBe(mine.guestId);
  await expect.poll(async () => (await save(second)).nickname).toBe(ME.nickname);
  expect(await second.evaluate(() => window.__game!.look)).toEqual(ME.look);
  await expect(second.locator('.status-card')).toContainText('4321');
  await context.close();
});

test('a code with an unfriendly name keeps look and coins, with a new name', async ({ page, isMobile }) => {
  await open(page);
  await become(page);
  await openCode(page, isMobile);
  const code = encodeSave({ ...ME, nickname: 'Admin', coins: 777 });
  await page.getByLabel(vi.code.paste).fill(code);
  await expect(page.getByText(vi.code.renamed)).toBeVisible();
  const name = (await page.locator('.code-preview strong').textContent())!;
  await press(page.getByRole('button', { name: vi.code.use }), isMobile);
  await expect.poll(async () => (await save(page)).nickname).toBe(name);
  expect(name).not.toBe('Admin');
  expect(await save(page)).toMatchObject({ look: ME.look, coins: 777 });
});

test('copying the code', async ({ page, isMobile, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page);
  await openCode(page, isMobile);
  const copy = page.getByRole('button', { name: vi.code.copy });
  await press(copy, isMobile);
  await expect(page.getByText(vi.code.copied)).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await page.getByLabel(vi.code.mine).inputValue());
  // Where that is refused, the code is selected for copying by hand.
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('refused'));
  });
  await press(copy, isMobile);
  await expect(page.getByText(vi.code.select)).toBeVisible();
  expect(await page.evaluate(() => window.getSelection()!.toString().length)).toBeGreaterThan(20);
});

test('a browser that keeps nothing says so and plays on', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('blocked');
      },
    });
    indexedDB.open = () => {
      throw new Error('blocked');
    };
  });
  await open(page);
  await expect(page.getByText(vi.code.unkept)).toBeVisible();
  const { z } = await player(page);
  await page.keyboard.down('KeyW');
  await expect.poll(async () => (await player(page)).z).toBeLessThan(z - 1);
  await page.keyboard.up('KeyW');
});

test('data of a later version of the game is left alone', async ({ page }) => {
  const later = JSON.stringify({ version: 2, nickname: 'Later' });
  await page.addInitScript((data) => localStorage.setItem('racket-campus', data), later);
  await open(page);
  await become(page);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => localStorage.getItem('racket-campus'))).toBe(later);
});

test('a new visitor on a slow connection walks within half a minute', async ({ page }) => {
  test.setTimeout(60_000);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 94_000 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  let bytes = 0;
  cdp.on('Network.dataReceived', (event) => (bytes += event.encodedDataLength || event.dataLength));
  const start = Date.now();
  await page.goto('/?debug=1', { waitUntil: 'commit' });
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true', { timeout: 40_000 });
  const loaded = bytes; // from here on one can walk; the models of the city follow
  const from = await player(page);
  await page.keyboard.down('KeyW');
  await expect.poll(async () => (await player(page)).z, { timeout: 15_000, intervals: [100] }).toBeLessThan(from.z - 1);
  const seconds = (Date.now() - start) / 1000;
  await page.keyboard.up('KeyW');
  console.log(`first metre after ${seconds.toFixed(1)} s, ready with ${(loaded / 1000).toFixed(0)} kB`);
  expect(seconds).toBeLessThan(30);
  expect(loaded).toBeLessThan(1_500_000);
});
