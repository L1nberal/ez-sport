import { expect, type Page, test } from '@playwright/test';
import { colours, open, player } from './game.ts';
import { autoplay, inHall, openLobby, seen } from './rally.ts';

async function practise(page: Page, isMobile: boolean): Promise<void> {
  await open(page);
  await openLobby(page, isMobile);
  await page.getByRole('button', { name: 'Sân tập' }).click();
  await inHall(page);
}

test('every shot can be played on the practice court', async ({ page, isMobile }) => {
  test.setTimeout(80_000);
  await practise(page, isMobile);
  expect(await colours(page)).toBeGreaterThan(20);
  await autoplay(page, ['clear', 'drop', 'smash'], isMobile);
  await expect.poll(async () => new Set((await seen(page)).hits).has('smash') && (await seen(page)).hits.length > 5, { timeout: 60_000 }).toBe(true);
  const { hits } = await seen(page);
  for (const kind of ['clear', 'drop', 'smash']) expect(hits).toContain(kind);
});

test('jumping makes a smash of a clear', async ({ page, isMobile }) => {
  test.setTimeout(80_000);
  await practise(page, isMobile);
  await autoplay(page, ['clear'], isMobile, true);
  await expect.poll(async () => (await seen(page)).hits.includes('smash') && (await seen(page)).jumps > 0, { timeout: 60_000 }).toBe(true);
});

test('a button held down swings once', async ({ page, isMobile }) => {
  await practise(page, isMobile);
  await page.evaluate(() => {
    const counted = { swings: 0 };
    (window as unknown as { counted: typeof counted }).counted = counted;
    let before = false;
    window.setInterval(() => {
      const now = window.__game!.match!.bodies[0]!.swing !== null;
      if (now && !before) counted.swings++;
      before = now;
    }, 5);
  });
  await expect.poll(() => page.evaluate(() => window.__game!.match!.last !== null)).toBe(true);
  if (isMobile) await page.locator('.shot-clear').dispatchEvent('pointerdown', { pointerId: 9, pointerType: 'touch' });
  else await page.keyboard.down('j');
  await page.waitForTimeout(6000);
  expect(await page.evaluate(() => (window as unknown as { counted: { swings: number } }).counted.swings)).toBe(1);
});

test('mouse: left clears, right drops, Shift and left smashes, and no menu opens', async ({ page, isMobile }) => {
  test.skip(isMobile, 'no mouse');
  await practise(page, isMobile);
  await page.evaluate(() => window.addEventListener('contextmenu', (e) => (document.title = e.defaultPrevented ? 'no menu' : 'menu')));
  await page.mouse.move(700, 500);
  const swing = async (button: 'left' | 'right', kind: string) => {
    await expect.poll(() => page.evaluate(() => {
      const { last, bodies } = window.__game!.match!;
      return last !== null && bodies[0]!.rest === 0 && bodies[0]!.swing === null;
    })).toBe(true);
    await page.mouse.down({ button });
    await expect.poll(() => page.evaluate(() => window.__game!.match!.bodies[0]!.swing?.button ?? null), { intervals: [10] }).toBe(kind);
  };
  await swing('left', 'clear');
  await page.mouse.up();
  await swing('right', 'drop');
  await page.mouse.up({ button: 'right' });
  await expect.poll(() => page.title()).toBe('no menu');
  await page.keyboard.down('Shift');
  await swing('left', 'smash');
});

test('leaving brings the player back to the door, and coming again costs no memory', async ({ page, isMobile }) => {
  test.setTimeout(90_000);
  await practise(page, isMobile);
  const go = async (there: boolean) => {
    if (there) {
      await page.locator('.prompt .action').click();
      await page.getByRole('button', { name: 'Sân tập' }).click();
      await inHall(page);
    } else {
      if (isMobile) await page.getByRole('button', { name: 'Về khuôn viên' }).click();
      else await page.keyboard.press('Escape');
      await expect(page.locator('html')).toHaveAttribute('data-place', 'campus', { timeout: 20_000 });
    }
    await expect(page.locator('.curtain.is-open')).toHaveCount(0);
    await page.waitForTimeout(500);
  };
  await go(false);
  const p = await player(page);
  expect(Math.hypot(p.x, p.z + 13)).toBeLessThan(0.5);
  await expect(page.locator('.status-card')).toBeVisible();
  expect(await page.evaluate(() => window.__game!.match)).toBeNull();
  await go(true);
  await go(false);
  const first = await page.evaluate(() => window.__game!.memory);
  for (let i = 0; i < 4; i++) {
    await go(true);
    await go(false);
  }
  const after = await page.evaluate(() => window.__game!.memory);
  expect(after.geometries).toBeLessThanOrEqual(first.geometries);
  expect(after.textures).toBeLessThanOrEqual(first.textures);
});

test('entering is quick and nothing stutters afterwards', async ({ page, isMobile }) => {
  await open(page);
  await openLobby(page, isMobile);
  const start = Date.now();
  await page.getByRole('button', { name: 'Sân tập' }).click();
  await inHall(page);
  const took = Date.now() - start;
  await page.evaluate(() => window.__game!.clearFrames());
  await page.waitForTimeout(2500);
  const slowest = await page.evaluate(() => Math.max(...window.__game!.frames));
  console.log(`in the hall after ${took} ms, slowest frame ${slowest.toFixed(0)} ms`);
  expect(took).toBeLessThan(6000);
  expect(slowest).toBeLessThan(100);
});
