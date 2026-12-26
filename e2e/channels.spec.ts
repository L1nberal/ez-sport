import { expect, type Page } from '@playwright/test';
import { vi } from '../packages/client/src/i18n/vi.ts';
import { player, press } from './game.ts';
import { at, online, test } from './online.ts';

const badge = (page: Page) => page.getByRole('button', { name: vi.online.count });
const panel = (page: Page) => page.getByRole('dialog', { name: vi.channels.title });
const row = (page: Page, channel: number) => panel(page).getByRole('listitem').filter({ hasText: `${vi.channels.name} ${channel}` });
const names = async (page: Page) => (await online(page)).people.map((p) => p.name).sort();

test.describe('channels of two', () => {
  test.use({ channelSize: 2 });

  test('the third person changes to friends once there is room', async ({ world, isMobile }, info) => {
    const an = await world.bot('An', at(2, 20));
    await world.bot('Bi', at(-2, 20));
    const page = await world.visit();
    await expect.poll(async () => (await online(page)).channel).toBe(2);
    expect(await names(page)).toEqual([]);
    await world.bot('Cu Tí', at(3, 18));
    await expect.poll(() => names(page)).toEqual(['Cu Tí']);

    await press(badge(page), isMobile);
    await expect(panel(page)).toBeVisible();
    await expect(row(page, 1)).toContainText('2/2');
    await expect(row(page, 1)).toContainText(vi.channels.full);
    await expect(row(page, 1).getByRole('button')).toHaveCount(0); // cannot be chosen
    await expect(row(page, 2)).toContainText(vi.channels.own);
    await page.waitForTimeout(400);
    await page.screenshot({ path: info.outputPath('channels.png'), scale: 'css' });

    const before = await player(page);
    await an.leave();
    await expect(row(page, 1)).toContainText('1/2');
    await press(row(page, 1).getByRole('button', { name: vi.channels.go }), isMobile);
    await expect(panel(page)).toBeHidden();
    await expect(page.getByText(`${vi.channels.moved} ${vi.channels.name} 1`)).toBeVisible();
    await expect.poll(() => names(page)).toEqual(['Bi']);
    await expect.poll(() => page.evaluate(() => window.__game!.crowd.length)).toBe(1);
    const after = await player(page);
    expect(Math.hypot(after.x - before.x, after.z - before.z)).toBeLessThan(0.01);
  });

  test('a channel that fills up at the same moment is explained, and nothing is lost', async ({ world, isMobile }) => {
    const an = await world.bot('An', at(2, 20));
    await world.bot('Bi', at(-2, 20));
    const page = await world.visit();
    await world.bot('Cu Tí', at(3, 18));
    await expect.poll(() => names(page)).toEqual(['Cu Tí']);
    await press(badge(page), isMobile);
    await an.leave();
    const go = row(page, 1).getByRole('button', { name: vi.channels.go });
    await expect(go).toBeVisible();
    // Somebody takes the place, and the button is pressed before the page can hear of it.
    await page.evaluate((text) => {
      const button = [...document.querySelectorAll<HTMLButtonElement>('.channel-go')].find((b) => b.offsetParent && b.textContent === text)!;
      const { send } = WebSocket.prototype;
      let held: (() => void) | null = null;
      WebSocket.prototype.send = function (data) {
        if (typeof data === 'string' && data.includes('"go"')) held = () => send.call(this, data);
        else send.call(this, data);
      };
      button.click();
      (window as unknown as { release: () => void }).release = () => held!();
    }, vi.channels.go);
    await world.bot('Dế Mèn', at(0, 18));
    await page.evaluate(() => (window as unknown as { release: () => void }).release());
    await expect(page.getByText(vi.channels.filled)).toBeVisible();
    await expect(row(page, 1)).toContainText(vi.channels.full);
    await expect(row(page, 2)).toContainText(vi.channels.own);
    expect(await names(page)).toEqual(['Cu Tí']);
  });

  test('with the keyboard', async ({ world, isMobile }) => {
    test.skip(isMobile, 'no keyboard');
    const an = await world.bot('An', at(2, 20));
    await world.bot('Bi', at(-2, 20));
    const page = await world.visit();
    await world.bot('Cu Tí', at(3, 18));
    await badge(page).focus();
    await page.keyboard.press('Enter');
    await expect(panel(page)).toBeVisible();
    await expect(page.getByRole('button', { name: vi.panel.close })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(panel(page)).toBeHidden();
    await expect(badge(page)).toBeFocused();
    await page.keyboard.press('Enter');
    await an.leave();
    const go = row(page, 1).getByRole('button', { name: vi.channels.go });
    await expect(go).toBeVisible();
    await page.keyboard.press('Shift+Tab');
    await expect(go).toBeFocused();
    await page.keyboard.press('Enter');
    await expect.poll(() => names(page)).toEqual(['Bi']);
    await expect(panel(page)).toBeHidden();
  });
});

test('alone, the panel explains it and finds the server again by itself', async ({ world, isMobile }, info) => {
  test.setTimeout(60_000);
  const page = await world.visit();
  await expect(badge(page)).toBeVisible();
  await world.stop();
  await press(page.getByRole('button', { name: vi.online.alone }), isMobile);
  await expect(panel(page)).toContainText(vi.channels.alone);
  await expect(panel(page).getByRole('listitem')).toHaveCount(0);
  await page.waitForTimeout(400);
  await page.screenshot({ path: info.outputPath('alone.png'), scale: 'css' });
  await world.start();
  await expect(row(page, 1)).toContainText('1/40', { timeout: 30_000 });
  await expect(panel(page)).toContainText(vi.channels.about);
});
