import { expect, type Page, test } from '@playwright/test';
import { colours, open, place } from './game.ts';

const settled = (page: Page) => expect(page.locator('html')).toHaveAttribute('data-models', 'done', { timeout: 20_000 });

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

test('every model is loaded, from our own address only', async ({ page }) => {
  const [errors, hosts, models] = [watchErrors(page), new Set<string>(), new Set<string>()];
  page.on('response', (r) => {
    const url = new URL(r.url());
    if (url.protocol.startsWith('http')) hosts.add(url.host);
    if (url.pathname.endsWith('.glb') && r.ok()) models.add(url.pathname);
  });
  await open(page);
  await settled(page);
  expect(models.size).toBe(7);
  expect([...hosts]).toEqual(['localhost:4173']);
  expect(errors).toEqual([]);
});

for (const [name, answer] of [
  ['blocked', 'abort'],
  ['damaged', 'glTF but not really'],
] as const) {
  test(`with ${name} models the campus still opens and plays`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.route('**/*.glb', (route) => (answer === 'abort' ? route.abort() : route.fulfill({ body: answer })));
    await open(page);
    await settled(page);
    await place(page, 0, -38.5);
    await page.evaluate(() => window.__game!.setMood('night'));
    await page.waitForTimeout(500);
    expect(await colours(page)).toBeGreaterThan(20);
    expect(errors).toEqual([]);
  });
}

test('changing the time of day while models arrive ends in the new mood', async ({ page }) => {
  const errors = watchErrors(page);
  await page.route('**/*.glb', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1200));
    await route.continue();
  });
  await open(page);
  await page.evaluate(() => window.__game!.setMood('night'));
  await settled(page);
  expect(await page.evaluate(() => window.__game!.mood)).toBe('night');
  expect(errors).toEqual([]);
});
