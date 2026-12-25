import { expect, type Page, test } from '@playwright/test';
import { CUES, LOOPS } from '../packages/client/src/audio/synth.ts';
import { open, press } from './game.ts';
import { inHall, openLobby } from './rally.ts';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const sound = (page: Page) => page.evaluate(() => window.__game!.sound);
/** Every sound, and the echo of the hall. */
const ALL = CUES.length + LOOPS.length + 1;

test('it is silent until the first press, then the campus sounds', async ({ page, isMobile }) => {
  await open(page);
  expect((await sound(page)).running).toBe(false);
  await expect.poll(async () => (await sound(page)).ready).toBe(ALL);
  await press(page.locator('.mood-button'), isMobile);
  await expect.poll(async () => (await sound(page)).running).toBe(true);
  expect(await sound(page)).toMatchObject({ echo: true, loops: LOOPS.length });
  await press(page.locator('.mood-button'), isMobile);
  await expect.poll(async () => (await sound(page)).played.tap ?? 0).toBeGreaterThan(0);
  if (isMobile) return;
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(900);
  await page.keyboard.press('Space');
  await page.waitForTimeout(900);
  await page.keyboard.up('KeyW');
  const { played } = await sound(page);
  expect(played.step).toBeGreaterThan(2);
  expect(played.jump).toBe(1);
  expect(played.land).toBe(1);
});

test('the volume is kept, and without sound the device rests', async ({ page, isMobile }) => {
  await open(page);
  await press(button(page, 'Mở trình đơn'), isMobile);
  await press(button(page, 'Âm thanh'), isMobile);
  const panel = page.getByRole('dialog', { name: 'Âm thanh' });
  await expect(panel).toBeVisible();
  await expect.poll(async () => (await sound(page)).running).toBe(true);
  await panel.getByRole('slider', { name: 'Âm lượng' }).fill('4');
  await press(panel.getByRole('button', { name: 'Tắt tiếng' }), isMobile);
  await expect(panel.getByRole('slider')).toHaveValue('0');
  await expect.poll(async () => (await sound(page)).running).toBe(false);
  await press(panel.getByRole('button', { name: 'Bật tiếng' }), isMobile);
  await expect(panel.getByRole('slider')).toHaveValue('4');
  await expect.poll(async () => (await sound(page)).running).toBe(true);
  await press(panel.getByRole('button', { name: 'Tắt tiếng' }), isMobile);
  await press(panel.getByRole('button', { name: 'Đóng' }), isMobile);
  await page.waitForTimeout(500);
  await open(page);
  expect(await page.evaluate(() => window.__game!.save)).toMatchObject({ volume: 4, muted: true });
  await press(page.locator('.mood-button'), isMobile);
  await page.waitForTimeout(400);
  expect((await sound(page)).running).toBe(false);
});

test('a match is heard, and a hidden tab is silent', async ({ page, isMobile }) => {
  await open(page);
  await page.evaluate(() => window.__game!.setGuided());
  await openLobby(page, isMobile);
  await press(button(page, 'Vào trận'), isMobile);
  await inHall(page);
  await page.evaluate(() => window.__game!.autoplay(true));
  // A rally may be long. In one go, so that it cannot end in between and a second one be played.
  await page.waitForFunction(() => window.__game!.match!.hits >= 2 && (window.__game!.nextPoint(), true), null, { timeout: 20_000 });
  const { played } = await sound(page);
  expect(played.serve).toBe(1);
  expect((played.clear ?? 0) + (played.drop ?? 0) + (played.smash ?? 0) + (played.floor ?? 0) + (played.net ?? 0)).toBeGreaterThan(0);
  expect((played.pointMine ?? 0) + (played.pointTheirs ?? 0)).toBe(1);
  expect(played.applause).toBe(1);
  await press(button(page, 'Tạm dừng'), isMobile);
  await expect(button(page, 'Tắt tiếng')).toBeInViewport({ ratio: 1 });
  await expect(button(page, 'Tiếp tục')).toBeInViewport({ ratio: 1 });
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(async () => (await sound(page)).running).toBe(false);
});
