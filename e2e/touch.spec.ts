import { type CDPSession, expect, type Page, test } from '@playwright/test';
import { CAMPUS } from '@racket/shared';
import { vi } from '../packages/client/src/i18n/vi.ts';
import { open, place, player, speed } from './game.ts';

test.skip(({ hasTouch }) => !hasTouch, 'needs a touch screen');

interface Finger {
  id: number;
  x: number;
  y: number;
}
const LEFT = { id: 1, x: 130, y: 280 };
const RIGHT = { id: 2, x: 600, y: 200 };

/** Sends real touches, several fingers at once. */
class Hand {
  readonly #cdp: CDPSession;
  constructor(cdp: CDPSession) {
    this.#cdp = cdp;
  }
  static async on(page: Page): Promise<Hand> {
    return new Hand(await page.context().newCDPSession(page));
  }
  async #send(type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', fingers: Finger[]): Promise<void> {
    await this.#cdp.send('Input.dispatchTouchEvent', { type, touchPoints: fingers });
  }
  down = (...fingers: Finger[]) => this.#send('touchStart', fingers);
  move = (...fingers: Finger[]) => this.#send('touchMove', fingers);
  /** Lifts every finger. To lift only some, send a move with those that stay. */
  up = () => this.#send('touchEnd', []);
  cancel = () => this.#send('touchCancel', []);
}

async function expectPageUntouched(page: Page): Promise<void> {
  expect(
    await page.evaluate(() => [window.visualViewport!.scale, window.scrollX, window.scrollY, String(window.getSelection())]),
  ).toEqual([1, 0, 0, '']);
}

test('two thumbs: run and turn the camera at the same time', async ({ page }) => {
  await open(page);
  const hand = await Hand.on(page);
  const start = await player(page);
  const yaw = await page.evaluate(() => window.__game!.yaw);
  await hand.down(LEFT);
  await hand.move({ ...LEFT, y: LEFT.y - 56 });
  await page.waitForTimeout(250);
  await hand.down({ ...LEFT, y: LEFT.y - 56 }, RIGHT);
  for (let i = 1; i <= 10; i++) {
    await hand.move({ ...LEFT, y: LEFT.y - 56 }, { ...RIGHT, x: RIGHT.x - i * 12 });
    await page.waitForTimeout(30);
  }
  expect(await speed(page)).toBeGreaterThan(8);
  expect(await page.evaluate(() => window.__game!.yaw)).toBeGreaterThan(yaw + 0.4);
  await hand.move({ ...LEFT, y: LEFT.y - 56 }); // the right finger is gone, the left keeps running
  await page.waitForTimeout(150);
  expect(await speed(page)).toBeGreaterThan(8);
  await hand.up();
  await expect.poll(() => speed(page)).toBeLessThan(0.05);
  expect((await player(page)).z).toBeLessThan(start.z - 2);
  await expectPageUntouched(page);
});

test('half way on the joystick is a walk', async ({ page }) => {
  await open(page);
  await place(page, 0, 30);
  const hand = await Hand.on(page);
  await hand.down(LEFT);
  await hand.move({ ...LEFT, y: LEFT.y - 31 });
  await page.waitForTimeout(500);
  const v = await speed(page);
  expect(v).toBeGreaterThan(3.5);
  expect(v).toBeLessThan(6);
  await hand.up();
});

test('an interrupted touch stops the player', async ({ page }) => {
  await open(page);
  const hand = await Hand.on(page);
  await hand.down(LEFT);
  await hand.move({ ...LEFT, y: LEFT.y - 56 });
  await page.waitForTimeout(300);
  expect(await speed(page)).toBeGreaterThan(5);
  await hand.cancel();
  await page.waitForTimeout(500);
  expect(await speed(page)).toBeLessThan(0.05);
});

test('jump and interact with buttons', async ({ page }) => {
  await open(page);
  const zone = CAMPUS.zones.find((z) => z.id === 'pickleball')!;
  await expect(page.locator('.touch-interact')).toBeHidden();
  const jump = (await page.getByRole('button', { name: vi.touch.jump }).boundingBox())!;
  const hand = await Hand.on(page);
  await hand.down({ id: 1, x: jump.x + 36, y: jump.y + 36 });
  await expect.poll(async () => (await player(page)).y, { intervals: [20] }).toBeGreaterThan(0.5);
  await hand.up();

  await place(page, zone.x, zone.z, Math.PI / 2);
  const interact = page.locator('.touch-interact');
  await expect(interact).toBeVisible();
  const box = (await interact.boundingBox())!;
  expect(jump.x - (box.x + box.width)).toBeGreaterThanOrEqual(12);
  await interact.tap();
  await expect(page.getByRole('dialog', { name: vi.zones.pickleball.name })).toBeVisible();
  await page.getByRole('button', { name: vi.panel.close }).tap();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expectPageUntouched(page);
});

test('a label can be tapped, and a thumb that starts on one can steer', async ({ page }) => {
  await open(page);
  await page.waitForTimeout(400);
  const label = page.getByRole('button', { name: vi.zones.fishball.runTo });
  const box = (await label.boundingBox())!;
  const at = { id: 1, x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const hand = await Hand.on(page);
  await hand.down(at);
  await hand.move({ ...at, y: at.y + 30 });
  await hand.move({ ...at, y: at.y + 56 });
  await page.waitForTimeout(250);
  expect((await player(page)).vz).toBeGreaterThan(5);
  await hand.up();
  await page.waitForTimeout(100);
  expect(await page.evaluate(() => window.__game!.running)).toBe(false);
  await label.tap();
  expect(await page.evaluate(() => window.__game!.running)).toBe(true);
});

test('quick taps and pinching leave the page alone', async ({ page }) => {
  await open(page);
  const hand = await Hand.on(page);
  for (let i = 0; i < 4; i++) {
    await hand.down(RIGHT);
    await hand.up();
    await page.waitForTimeout(50);
  }
  await hand.down({ id: 1, x: 400, y: 200 }, { id: 2, x: 440, y: 200 });
  for (let i = 1; i <= 8; i++) await hand.move({ id: 1, x: 400 - i * 20, y: 200 }, { id: 2, x: 440 + i * 20, y: 200 });
  await hand.up();
  await hand.down(RIGHT);
  for (let i = 1; i <= 8; i++) await hand.move({ ...RIGHT, y: RIGHT.y - i * 20 });
  await hand.up();
  await expectPageUntouched(page);
});

test('an upright phone is asked to turn, and turning it starts the game', async ({ page }) => {
  await open(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByText(vi.rotate)).toBeVisible();
  const before = await player(page);
  await page.keyboard.press('KeyW', { delay: 300 });
  expect((await player(page)).z).toBeCloseTo(before.z, 2);
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.getByText(vi.rotate)).toBeHidden();
  await expect.poll(() => page.locator('#game').boundingBox()).toEqual({ x: 0, y: 0, width: 844, height: 390 });
  const hand = await Hand.on(page);
  await hand.down(LEFT);
  await hand.move({ ...LEFT, y: LEFT.y - 56 });
  await expect.poll(async () => (await player(page)).z).toBeLessThan(before.z - 1);
  await hand.up();
});

test('the keyboard takes the touch controls away, and a touch brings them back', async ({ page }) => {
  await open(page);
  const jump = page.locator('.touch-jump');
  await expect(jump).toBeVisible();
  await page.keyboard.press('KeyD');
  await expect(jump).toBeHidden();
  await page.touchscreen.tap(600, 200);
  await expect(jump).toBeVisible();
});
