import { expect, type Page } from '@playwright/test';
import { vi } from '../packages/client/src/i18n/vi.ts';
import { open, press } from './game.ts';
import { online, test } from './online.ts';
import { inHall, openLobby } from './rally.ts';

/** Everything the browser complains about, such as something the security header forbids. */
function complaints(page: Page): string[] {
  const all: string[] = [];
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) all.push(message.text());
  });
  page.on('pageerror', (error) => all.push(error.message));
  return all;
}

test('the page only trusts its own host, and hides from search engines', async ({ request }) => {
  const headers = (await request.get('/')).headers();
  expect(headers['content-security-policy']).toContain("default-src 'none'; script-src 'self';");
  expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(headers).toMatchObject({ 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex, nofollow' });
});

test('under the security header the whole game works without a complaint', async ({ page, isMobile }) => {
  test.setTimeout(60_000);
  const heard = complaints(page);
  await open(page);
  await expect(page.locator('html')).toHaveAttribute('data-models', 'done', { timeout: 20_000 });
  await press(page.locator('.mood-button'), isMobile);
  await expect.poll(() => page.evaluate(() => window.__game!.sound.running)).toBe(true);
  expect(await page.evaluate(() => document.fonts.check('700 16px "Be Vietnam Pro"', 'Đà Nẵng'))).toBe(true);
  await press(page.locator('.status-card'), isMobile);
  await press(page.getByRole('button', { name: vi.studio.done }), isMobile);
  await openLobby(page, isMobile);
  await press(page.getByRole('button', { name: vi.lobby.practice }), isMobile);
  await inHall(page);
  await page.waitForTimeout(1000);
  expect(heard).toEqual([]);
});

test('and with others', async ({ world }) => {
  const page = await world.visit();
  const heard = complaints(page);
  await open(page);
  await expect.poll(async () => (await online(page)).state).toBe('online');
  expect(heard).toEqual([]);
});
