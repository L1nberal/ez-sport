import { expect, type Page } from '@playwright/test';
import { vi } from '../packages/client/src/i18n/vi.ts';
import { place, player } from './game.ts';
import { online, test } from './online.ts';

const badge = (page: Page) => page.locator('.online');
const shows = (page: Page, total: number) => expect(badge(page)).toHaveText(`${total}${vi.online.count}`, { timeout: 8000 });
const setHidden = (page: Page, hidden: boolean) =>
  page.evaluate((value) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => value });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
/** Where `page` sees the only other person. */
const other = async (page: Page) => (await online(page)).people[0];

test('two people see each other, walk, and one goes', async ({ world }) => {
  const a = await world.visit();
  await shows(a, 1);
  const b = await world.visit();
  await Promise.all([shows(a, 2), shows(b, 2)]);
  expect((await other(b))!.name).toBe(await a.evaluate(() => window.__game!.nickname));

  await place(a, 3, 34);
  await a.keyboard.down('KeyW');
  await a.waitForTimeout(1200);
  await a.keyboard.up('KeyW');
  await a.waitForTimeout(800);
  const real = await player(a);
  expect(real.z).toBeLessThan(28);
  await expect.poll(async () => Math.hypot((await other(b))!.x - real.x, (await other(b))!.z - real.z)).toBeLessThan(0.03);

  await a.evaluate(() => window.__game!.setNickname('Tèo'));
  await expect.poll(async () => (await other(b))?.name).toBe('Tèo');
  await a.close();
  await expect(badge(b)).toHaveText(`1${vi.online.count}`, { timeout: 3000 });
  expect((await online(b)).people).toEqual([]);
});

test('the server goes and comes back while people play on', async ({ world }) => {
  test.setTimeout(90_000);
  const a = await world.visit();
  const b = await world.visit();
  await Promise.all([shows(a, 2), shows(b, 2)]);
  await place(a, 0, 34);
  await a.keyboard.down('KeyW');
  await a.keyboard.down('KeyD');
  const errors: string[] = [];
  a.on('pageerror', (error) => errors.push(error.message));
  await world.stop();
  await expect(badge(a)).toHaveText(vi.online.alone, { timeout: 15_000 });
  await place(a, 0, 34);
  await expect.poll(async () => (await player(a)).z).toBeLessThan(33);
  await a.keyboard.up('KeyW');
  await a.keyboard.up('KeyD');
  await world.start();
  for (const page of [a, b]) {
    await expect(badge(page)).toHaveText(`2${vi.online.count}`, { timeout: 30_000 });
    expect((await online(page)).people).toHaveLength(1);
  }
  expect(errors).toEqual([]);
});

// Measured alone, like the other runs of 30 seconds.
test('losing the server costs no frame, watched for 30 seconds', async ({ world }) => {
  test.setTimeout(90_000);
  const a = await world.visit();
  await shows(a, 1);
  await place(a, 0, 34);
  await a.keyboard.down('KeyW');
  await a.keyboard.down('KeyD');
  await a.waitForTimeout(1000);
  await a.evaluate(() => window.__game!.clearFrames());
  await world.stop();
  await expect(badge(a)).toHaveText(vi.online.alone, { timeout: 15_000 });
  await a.waitForTimeout(29_000); // with several tries to come back
  const frames = await a.evaluate(() => [...window.__game!.frames]);
  expect(frames.length).toBeGreaterThan(1500);
  expect(Math.max(...frames)).toBeLessThan(50);
});

test('coming back to the page shows people where they are now', async ({ world }) => {
  const a = await world.visit();
  const b = await world.visit();
  await Promise.all([shows(a, 2), shows(b, 2)]);
  await place(a, 0, 34);
  await expect.poll(async () => (await other(b))?.z).toBeCloseTo(34);
  await setHidden(b, true);
  await a.keyboard.down('KeyW');
  await a.waitForTimeout(1500);
  await a.keyboard.up('KeyW');
  await a.waitForTimeout(3000);
  const real = await player(a);
  await setHidden(b, false);
  expect((await other(b))!.z).toBeCloseTo(real.z, 1);
  expect(await online(b)).toMatchObject({ state: 'online', total: 2 });
});

test('the badge fits beside the map and names nobody', async ({ world }, info) => {
  const a = await world.visit();
  await shows(a, 1);
  const boxes = await a.evaluate(() => {
    const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect().toJSON() as DOMRect;
    return { badge: box('.online'), map: box('.minimap'), mood: box('.mood-button'), menu: box('.menu-button') };
  });
  expect(boxes.badge.right).toBeLessThanOrEqual(boxes.map.left);
  for (const above of [boxes.mood, boxes.menu]) expect(boxes.badge.top).toBeGreaterThanOrEqual(above.bottom);
  await a.screenshot({ path: info.outputPath('badge.png') });
});
