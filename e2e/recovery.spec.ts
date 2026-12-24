import { expect, type Page, test } from '@playwright/test';
import { vi } from '../packages/client/src/i18n/vi.ts';
import { colours, open, place, player, speed } from './game.ts';

const DRAWN = 40;

async function expectWalking(page: Page): Promise<void> {
  const from = await player(page);
  await page.keyboard.down('KeyW');
  await expect.poll(async () => (await player(page)).z).toBeLessThan(from.z - 1);
  await page.keyboard.up('KeyW');
}

/** Takes the graphics away. Returns a way to give them back. */
async function loseGraphics(page: Page) {
  const extension = await page.evaluateHandle(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
    canvas.dataset.first = 'yes';
    const lose = canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
    lose.loseContext();
    return lose;
  });
  return () => extension.evaluate((lose) => lose.restoreContext());
}

const setHidden = (page: Page, hidden: boolean) =>
  page.evaluate((value) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => value });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);

for (const restored of [true, false]) {
  test(`lost graphics come back ${restored ? 'when the browser restores them' : 'even if the browser does not help'}`, async ({ page }) => {
    await open(page);
    await place(page, 3, 24, 0.6);
    await page.waitForTimeout(200);
    const before = await player(page);
    const restore = await loseGraphics(page);
    await expect(page.getByText(vi.recovery.working)).toBeVisible();
    if (restored) {
      await page.waitForTimeout(200);
      await restore();
    }
    await expect(page.locator('.recovery')).toBeHidden({ timeout: 15_000 });
    const after = await player(page);
    expect(Math.hypot(after.x - before.x, after.z - before.z)).toBeLessThan(0.01);
    expect(after.facing).toBeCloseTo(before.facing, 2);
    expect(await page.locator('#game').getAttribute('data-first')).toBeNull();
    expect(await colours(page)).toBeGreaterThan(DRAWN);
    await place(page, 0, 30);
    await expectWalking(page);
  });
}

test('graphics can be lost several times', async ({ page }) => {
  await open(page);
  for (let i = 0; i < 3; i++) {
    const restore = await loseGraphics(page);
    await expect(page.locator('.recovery')).toBeVisible();
    await restore();
    await expect(page.locator('.recovery')).toBeHidden({ timeout: 15_000 });
  }
  expect(await colours(page)).toBeGreaterThan(DRAWN);
});

test('when nothing helps, the player can try again', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    Object.assign(window, { giveBack: () => Object.assign(HTMLCanvasElement.prototype, { getContext: real }) });
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
      return String(args[0]).startsWith('webgl') ? null : Reflect.apply(real, this, args);
    } as typeof real;
  });
  await page.evaluate(() => {
    const game = document.querySelector('#game')!;
    game.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
  });
  await expect(page.getByText(vi.recovery.failed)).toBeVisible({ timeout: 15_000 });
  await page.evaluate(() => (window as unknown as { giveBack(): void }).giveBack());
  await page.getByRole('button', { name: vi.recovery.retry }).click();
  await expect(page.locator('.recovery')).toBeHidden({ timeout: 15_000 });
  expect(await colours(page)).toBeGreaterThan(DRAWN);
});

test('ten seconds away with W held: no jump, and no running on', async ({ page }) => {
  await open(page);
  await place(page, 0, 34);
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(400);
  await setHidden(page, true);
  const before = await player(page);
  await page.waitForTimeout(10_000);
  expect(await player(page)).toEqual(before);
  await setHidden(page, false);
  await page.waitForTimeout(500);
  const after = await player(page);
  expect(Math.hypot(after.x - before.x, after.z - before.z)).toBeLessThan(1);
  expect(await speed(page)).toBeLessThan(0.05);
  await page.keyboard.up('KeyW');
  await expectWalking(page);
});
