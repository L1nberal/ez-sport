import { expect, test } from '@playwright/test';

test('the client loads without errors and draws to a visible canvas', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/', { waitUntil: 'networkidle' });

  await expect(page).toHaveTitle('Racket Campus 3D — Đà Nẵng');
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
  await expect(page.locator('html')).toHaveAttribute('data-protocol', '2');

  const box = await page.locator('#game').boundingBox();
  expect(box?.width).toBeGreaterThan(0);
  expect(box?.height).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});
