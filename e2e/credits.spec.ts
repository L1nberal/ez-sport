import { expect, type Page, test } from '@playwright/test';
import { ASSETS } from '../packages/client/src/assets/manifest.ts';
import { vi } from '../packages/client/src/i18n/vi.ts';
import { open, player } from './game.ts';

const dialog = (page: Page) => page.getByRole('dialog', { name: vi.credits.title });
const menuButton = (page: Page) => page.getByRole('button', { name: vi.menu.button });
const item = (page: Page) => page.getByRole('button', { name: vi.menu.credits });

test('the menu opens the credits, which name every model with its licence', async ({ page, isMobile }) => {
  await open(page);
  const press = (target: ReturnType<typeof item>) => (isMobile ? target.tap() : target.click());
  await expect(item(page)).toBeHidden();
  await press(menuButton(page));
  await press(item(page));
  await expect(dialog(page)).toBeVisible();
  await expect(item(page)).toBeHidden();
  const rows = dialog(page).getByRole('listitem');
  const expected = [...ASSETS, ...vi.credits.parts];
  await expect(rows).toHaveCount(expected.length);
  for (const [i, credit] of expected.entries()) {
    for (const text of [credit.title, credit.author, credit.licence, credit.source]) {
      await expect(rows.nth(i).getByText(text, { exact: true })).toHaveCount(1);
    }
  }
  // The end of the list can be reached, and the button never scrolls away.
  await rows.last().scrollIntoViewIfNeeded();
  await expect(rows.last()).toBeInViewport({ ratio: 0.95 });
  const close = dialog(page).getByRole('button', { name: vi.panel.close });
  await expect(close).toBeInViewport({ ratio: 1 });
  await press(close);
  await expect(dialog(page)).toBeHidden();
});

test('the credits work with the keyboard, and the player waits', async ({ page, isMobile }) => {
  test.skip(isMobile, 'no keyboard');
  await open(page);
  await menuButton(page).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(item(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialog(page)).toBeVisible();
  const before = await player(page);
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(300);
  await page.keyboard.up('KeyW');
  expect((await player(page)).z).toBeCloseTo(before.z, 1);
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toBeHidden();
  await expect(menuButton(page)).toBeFocused();
  // The menu alone also closes with Escape, and with a press beside it.
  await page.keyboard.press('Enter');
  await expect(item(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(item(page)).toBeHidden();
  await menuButton(page).click();
  await expect(item(page)).toBeVisible();
  await page.mouse.click(500, 500);
  await expect(item(page)).toBeHidden();
});
