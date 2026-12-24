import { expect, type Page, test } from '@playwright/test';
import { CAMPUS } from '@racket/shared';
import type {} from '../packages/client/src/game.ts';
import { vi } from '../packages/client/src/i18n/vi.ts';
import { worldToMap } from '../packages/client/src/ui/mapView.ts';

const ANGLES = [0, 2.1, -1.4];

async function open(page: Page): Promise<void> {
  await page.goto('/?debug=1');
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
  await expect(page.locator('.loading')).toHaveCount(0);
}
const player = (page: Page) => page.evaluate(() => ({ ...window.__game!.player }));
const place = (page: Page, x: number, z: number, yaw = 0) =>
  page.evaluate(([px, pz, a]) => window.__game!.place(px!, pz!, a!), [x, z, yaw]);
const arrived = (page: Page) => expect.poll(() => page.evaluate(() => window.__game!.running), { timeout: 15_000 }).toBe(false);

async function tapMap(page: Page, x: number, z: number): Promise<void> {
  const box = (await page.locator('.minimap canvas').boundingBox())!;
  const point = worldToMap({ x, z }, box.width);
  await page.mouse.click(box.x + point.x, box.y + point.y);
  expect(await page.evaluate(() => window.__game!.running)).toBe(true);
}

/** Every text the player can see or hear now, apart from the debug numbers. */
const texts = (page: Page) =>
  page.evaluate(() => {
    const found: string[] = [document.title];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement!;
      const text = node.textContent!.trim();
      if (text && !parent.closest('#debug, script') && parent.checkVisibility({ visibilityProperty: true })) found.push(text);
    }
    for (const e of document.querySelectorAll('[aria-label]')) found.push(e.getAttribute('aria-label')!);
    return found;
  });
function known(value: unknown): string[] {
  return typeof value === 'string' ? [value] : Object.values(value as object).flatMap(known);
}
async function expectVietnamese(page: Page): Promise<void> {
  const allowed = new Set([...known(vi), 'Racket Campus 3D — Đà Nẵng']);
  expect((await texts(page)).filter((t) => !allowed.has(t))).toEqual([]);
}

test('tapping the map runs there, whatever the camera angle', async ({ page }) => {
  await open(page);
  const targets = [
    { x: 9, z: 20 },
    { x: -9, z: 16 },
    { x: 3, z: 25 },
  ];
  for (const [i, target] of targets.entries()) {
    await place(page, 0, 18, ANGLES[i]);
    await tapMap(page, target.x, target.z);
    await arrived(page);
    const p = await player(page);
    expect(Math.hypot(p.x - target.x, p.z - target.z)).toBeLessThan(1);
  }
});

test('W during a run gives control back at once', async ({ page }) => {
  await open(page);
  await place(page, 0, 30);
  await tapMap(page, 0, 12);
  await page.waitForTimeout(300);
  await page.keyboard.down('KeyS');
  await expect.poll(() => page.evaluate(() => window.__game!.running), { intervals: [20] }).toBe(false);
  await page.waitForTimeout(250);
  expect((await player(page)).vz).toBeGreaterThan(5); // away from the target
  await page.keyboard.up('KeyS');
});

for (const zone of CAMPUS.zones) {
  test(`the label of ${zone.id} leads there, and the prompt and panel explain it`, async ({ page }) => {
    const text = vi.zones[zone.id];
    await open(page);
    // 10 m in front of the zone, looking at it.
    const yaw = zone.id === 'pickleball' ? Math.PI / 2 : zone.id === 'tabletennis' ? -Math.PI / 2 : 0;
    await place(page, zone.x + Math.sin(yaw) * 8, zone.z + Math.cos(yaw) * 8, yaw);
    await page.getByRole('button', { name: text.runTo }).click();
    await arrived(page);
    const p = await player(page);
    expect(Math.hypot(p.x - zone.x, p.z - zone.z)).toBeLessThan(1);

    const prompt = page.locator('.prompt');
    await expect(prompt).toBeVisible();
    await expect(prompt).toContainText(text.status);
    await expectVietnamese(page);

    await page.keyboard.press('KeyF');
    const panel = page.getByRole('dialog', { name: text.name });
    await expect(panel).toBeVisible();
    await expect(panel).toContainText(text.about);
    await expectVietnamese(page);
    const before = await player(page);
    await page.keyboard.press('KeyW', { delay: 300 });
    const still = await player(page);
    expect(Math.hypot(still.x - before.x, still.z - before.z)).toBeLessThan(0.1);
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await page.keyboard.down('KeyS'); // backwards is free in front of every building
    await expect
      .poll(async () => {
        const now = await player(page);
        return Math.hypot(now.x - before.x, now.z - before.z);
      })
      .toBeGreaterThan(1.5);
    await page.keyboard.up('KeyS');
  });
}

test('the panel closes with its button and with a tap outside', async ({ page }) => {
  await open(page);
  await place(page, CAMPUS.zones[1]!.x, CAMPUS.zones[1]!.z);
  const panel = page.getByRole('dialog');
  const openIt = page.locator('.prompt .action');
  await openIt.click();
  await panel.getByRole('button', { name: vi.panel.close }).click();
  await expect(panel).toBeHidden();
  await openIt.click();
  await expect(panel).toBeVisible();
  await page.mouse.click(8, 8);
  await expect(panel).toBeHidden();
});

test('labels stay on the screen and off the map', async ({ page }) => {
  await open(page);
  for (const [x, z] of [[0, 16.5], [0, 8], [20, 20], [-20, -20]] as const) {
    for (let yaw = 0; yaw < 6.2; yaw += 0.7) {
      await place(page, x, z, yaw);
      await page.waitForTimeout(80);
      const problems = await page.evaluate(() => {
        const boxes = [...document.querySelectorAll('.label.is-open')].map((e) => e.getBoundingClientRect());
        const keep = [...document.querySelectorAll('.minimap, .status-card')].map((e) => e.getBoundingClientRect());
        return boxes.map((b) => ({ box: b.toJSON(), keep: keep.map((k) => k.toJSON()) })).filter(
          ({ box: b }) =>
            b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight ||
            keep.some((k) => b.left < k.right && k.left < b.right && b.top < k.bottom && k.top < b.bottom),
        );
      });
      expect(problems, `at ${x}, ${z}, yaw ${yaw.toFixed(1)}`).toEqual([]);
    }
  }
});

test('the page is in Vietnamese from the start', async ({ page }) => {
  await open(page);
  await expectVietnamese(page);
  await expect(page.locator('.status-card')).toContainText(vi.hud.guest);
});
