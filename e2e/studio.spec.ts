import { expect, type Page, test } from '@playwright/test';
import { EXPRESSIONS, HAIR_STYLES, SHIRT_COLORS } from '@racket/shared';
import { vi } from '../packages/client/src/i18n/vi.ts';
import { loseGraphics, open, place, player, press } from './game.ts';

const card = (page: Page) => page.getByRole('button', { name: vi.studio.open });
const studio = (page: Page) => page.getByRole('dialog', { name: vi.studio.title });
const tab = (page: Page, id: keyof typeof vi.studio.tabs) => page.getByRole('tab', { name: vi.studio.tabs[id] });
const choice = (page: Page, name: string) => page.locator('.choice:visible', { has: page.getByRole('radio', { name, exact: true }) });
const look = (page: Page) => page.evaluate(() => window.__game!.look);

test('hair, colour, face and shirt change at once and are kept', async ({ page, isMobile }) => {
  await open(page);
  await press(card(page), isMobile);
  await expect(studio(page)).toBeVisible();
  for (const id of HAIR_STYLES) {
    await press(choice(page, vi.studio.hair[id]), isMobile);
    expect((await look(page)).hair).toBe(id);
  }
  await press(choice(page, vi.studio.hairColor.rose), isMobile);
  await press(tab(page, 'expression'), isMobile);
  for (const id of EXPRESSIONS) {
    await press(choice(page, vi.studio.expression[id]), isMobile);
    expect((await look(page)).expression).toBe(id);
  }
  await press(tab(page, 'shirt'), isMobile);
  for (const id of SHIRT_COLORS) {
    await press(choice(page, vi.studio.shirt[id]), isMobile);
    expect((await look(page)).shirt).toBe(id);
  }
  const chosen = { hair: HAIR_STYLES.at(-1), hairColor: 'rose', expression: EXPRESSIONS.at(-1), shirt: SHIRT_COLORS.at(-1) };
  expect(await look(page)).toEqual(chosen);
  await press(page.getByRole('button', { name: vi.studio.done }), isMobile);
  await expect(studio(page)).toBeHidden();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
  expect(await look(page)).toEqual(chosen);
});

test('random gives another look, or another name on the page for names', async ({ page, isMobile }) => {
  await open(page);
  await press(card(page), isMobile);
  const random = page.getByRole('button', { name: vi.studio.random });
  const first = JSON.stringify(await look(page));
  await expect
    .poll(async () => {
      await press(random, isMobile);
      return JSON.stringify(await look(page));
    })
    .not.toBe(first);
  await press(tab(page, 'nickname'), isMobile);
  const field = page.getByLabel(vi.nickname.label);
  await press(field, isMobile);
  const name = await field.inputValue();
  await expect
    .poll(async () => {
      await press(random, isMobile);
      return field.inputValue();
    })
    .not.toBe(name);
  expect(await page.evaluate(() => window.__game!.nickname)).toBe(await field.inputValue());
});

test('everything works with the keyboard alone', async ({ page, isMobile }) => {
  test.skip(isMobile, 'no keyboard');
  await open(page);
  await page.evaluate(() => window.__game!.setLook({ hair: 'bob', expression: 'happy', shirt: 'green', hairColor: 'black' }));
  await card(page).focus();
  await page.keyboard.press('Enter');
  await expect(tab(page, 'hair')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(tab(page, 'shirt')).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowRight');
  expect((await look(page)).shirt).toBe('sky');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: vi.studio.random })).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Space');
  await expect(studio(page)).toBeHidden();
  await expect(card(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await expect(studio(page)).toBeHidden();
});

test('dragging turns the character, and the game waits until the studio closes', async ({ page, isMobile }) => {
  await open(page);
  await place(page, 0, 24);
  await press(card(page), isMobile);
  await page.waitForTimeout(900);
  const before = await player(page);
  const size = page.viewportSize()!;
  const [x, y] = [size.width * 0.25, size.height * 0.5];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 100, y, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(500);
  const after = await player(page);
  expect(Math.abs(after.facing - before.facing)).toBeGreaterThan(0.8);
  await page.keyboard.press('KeyW', { delay: 300 });
  const later = await player(page);
  expect(Math.hypot(later.x - before.x, later.z - before.z)).toBeLessThan(0.01);
  await press(page.getByRole('button', { name: vi.studio.done }), isMobile);
  await page.keyboard.down('KeyW');
  await expect.poll(async () => (await player(page)).z).toBeLessThan(later.z - 1);
  await page.keyboard.up('KeyW');
});

test('nothing is cut off or too small to touch', async ({ page, isMobile }) => {
  await open(page);
  await press(card(page), isMobile);
  const sizes = isMobile ? [[844, 390], [667, 331]] : [[1440, 900], [1024, 640], [700, 900]];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width: width!, height: height! });
    await page.waitForTimeout(250);
    for (const id of ['hair', 'expression', 'shirt', 'nickname'] as const) {
      await press(tab(page, id), isMobile);
      const problems = await page.evaluate(() => {
        const found: string[] = [];
        const panel = document.querySelector('.studio-panel')!;
        const outside = panel.getBoundingClientRect();
        if (outside.left < 0 || outside.top < 0 || outside.right > innerWidth || outside.bottom > innerHeight) found.push('panel');
        for (const e of panel.querySelectorAll<HTMLElement>('button, .choice, .choice-name, .field-label, input[type=text]')) {
          const box = e.getBoundingClientRect();
          if (box.width === 0) continue;
          if (e.scrollWidth > e.clientWidth + 1 && e.matches('button, .choice, .choice-name')) found.push(`cut: ${e.textContent}`);
          if (box.left < outside.left || box.right > outside.right) found.push(`outside: ${e.textContent}`);
          if (e.matches('button, .choice, input') && Math.min(box.width, box.height) < 43.9) found.push(`small: ${e.textContent}`);
        }
        return found;
      });
      expect(problems, `${id} at ${width}x${height}`).toEqual([]);
    }
  }
});

test('turning the phone and losing the graphics keep what was typed', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phones only');
  await open(page);
  await press(card(page), isMobile);
  await press(choice(page, vi.studio.hair['conical-hat']), isMobile);
  await press(tab(page, 'nickname'), isMobile);
  const field = page.getByLabel(vi.nickname.label);
  await press(field, isMobile);
  await field.selectText();
  await page.keyboard.type('Bé Na');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByText(vi.rotate)).toBeVisible();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.getByText(vi.rotate)).toBeHidden();
  await expect(studio(page)).toBeVisible();
  await expect(field).toHaveValue('Bé Na');
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--app-width'))).toBe('844px');

  const restore = await loseGraphics(page);
  await expect(page.locator('.recovery')).toBeVisible();
  await restore();
  await expect(page.locator('.recovery')).toBeHidden({ timeout: 15_000 });
  await expect(field).toHaveValue('Bé Na');
  await press(page.getByRole('button', { name: vi.studio.done }), isMobile);
  expect(await page.evaluate(() => window.__game!.nickname)).toBe('Bé Na');
  expect((await look(page)).hair).toBe('conical-hat');
});

test('the phone keyboard does not squeeze the game', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phones only');
  await open(page);
  await press(card(page), isMobile);
  await press(tab(page, 'nickname'), isMobile);
  await press(page.getByLabel(vi.nickname.label), isMobile);
  const height = () => page.evaluate(() => document.documentElement.style.getPropertyValue('--app-height'));
  await page.setViewportSize({ width: 844, height: 180 });
  await page.waitForTimeout(300);
  expect(await height()).toBe('390px');
  await page.setViewportSize({ width: 844, height: 390 });
  await press(page.getByRole('button', { name: vi.studio.done }), isMobile);
  await page.waitForTimeout(300);
  expect(await height()).toBe('390px');
});
