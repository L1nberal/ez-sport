import { type CDPSession, expect, type Page, test } from '@playwright/test';
import { CAMPUS } from '@racket/shared';
import { vi } from '../packages/client/src/i18n/vi.ts';
import { open, place, player, press, speed } from './game.ts';

const field = (page: Page) => page.getByLabel(vi.nickname.label);
const studio = (page: Page) => page.getByRole('dialog', { name: vi.studio.title });
const nickname = (page: Page) => page.evaluate(() => window.__game!.nickname);

/** Stands where F opens a panel, with the field for the name open and empty. */
async function openField(page: Page, isMobile: boolean): Promise<void> {
  await open(page);
  const stall = CAMPUS.zones.find((z) => z.id === 'fishball')!;
  await place(page, stall.x, stall.z);
  await expect(page.locator('.prompt')).toHaveClass(/is-open/);
  await press(page.getByRole('button', { name: vi.studio.open }), isMobile);
  await press(page.getByRole('tab', { name: vi.studio.tabs.nickname }), isMobile);
  await press(field(page), isMobile);
  await field(page).selectText();
  await page.keyboard.press('Backspace');
  await expect(field(page)).toHaveValue('');
}

/** What an input method does: the word under the cursor changes with each key, then it is accepted. */
async function compose(cdp: CDPSession, ...stages: string[]): Promise<void> {
  for (const text of stages) {
    await cdp.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length });
  }
  await cdp.send('Input.insertText', { text: stages.at(-1)! });
}

async function expectNothingHappened(page: Page, before: { x: number; y: number; z: number }): Promise<void> {
  const after = await player(page);
  expect(Math.hypot(after.x - before.x, after.y - before.y, after.z - before.z)).toBeLessThan(0.01);
  await expect(studio(page)).toBeVisible();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
}

test('typing a name by composition changes nothing but the name', async ({ page, isMobile }) => {
  await openField(page, isMobile);
  const cdp = await page.context().newCDPSession(page);
  const before = await player(page);
  await compose(cdp, 'N', 'Ng', 'Ngu', 'Nguy', 'Nguye', 'Nguyê', 'Nguyên', 'Nguyễn');
  await page.keyboard.press('Space');
  await compose(cdp, 'D', 'Đ', 'Đu', 'Đư', 'Đưc', 'Đức');
  await page.keyboard.press('Space');
  await page.keyboard.type('wasd f', { delay: 20 });
  await expect(field(page)).toHaveValue('Nguyễn Đức wasd f');
  await page.waitForTimeout(200);
  await expectNothingHappened(page, before);

  // One letter too many is explained, and never cut off.
  await page.keyboard.press('Enter');
  await expect(page.getByText(vi.nickname.wrong)).toBeVisible();
  await expect(studio(page)).toBeVisible();
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Backspace');
  await expect(page.getByText(vi.nickname.wrong)).toBeHidden();
  await page.keyboard.press('Enter');
  await expect(studio(page)).toBeHidden();
  expect(await nickname(page)).toBe('Nguyễn Đức wasd');
});

test('Enter while composing accepts the word and leaves the studio open', async ({ page, isMobile }) => {
  await openField(page, isMobile);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.imeSetComposition', { text: 'Hoà', selectionStart: 3, selectionEnd: 3 });
  await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 229 });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  await expect(studio(page)).toBeVisible();
  await cdp.send('Input.insertText', { text: 'Hoà' });
  await expect(field(page)).toHaveValue('Hoà');
  await page.keyboard.press('Enter');
  await expect(studio(page)).toBeHidden();
  expect(await nickname(page)).toBe('Hoà');
});

// Programs like UniKey send the key, then Backspace and the letters that replace it.
const METHODS = {
  Telex: ['Nguye', ['e', 1, 'ê'], 'n', ['x', 2, 'ễn'], ' D', ['d', 1, 'Đ'], 'u', ['w', 1, 'ư'], 'c', ['s', 2, 'ức'], ' wasd'],
  VNI: ['Nguyen', ['6', 2, 'ên'], ['4', 2, 'ễn'], ' D', ['9', 1, 'Đ'], 'uc', ['7', 2, 'ưc'], ['1', 2, 'ức'], ' wasd'],
} as const;
for (const [name, keys] of Object.entries(METHODS)) {
  test(`typing with ${name} by replacing letters`, async ({ page, isMobile }) => {
    await openField(page, isMobile);
    const before = await player(page);
    for (const key of keys) {
      if (typeof key === 'string') {
        await page.keyboard.type(key, { delay: 10 });
        continue;
      }
      const [, back, text] = key;
      for (let i = 0; i < back; i++) await page.keyboard.press('Backspace');
      await page.keyboard.insertText(text);
    }
    await expect(field(page)).toHaveValue('Nguyễn Đức wasd');
    await expectNothingHappened(page, before);
    await page.keyboard.press('Enter');
    expect(await nickname(page)).toBe('Nguyễn Đức wasd');
  });
}

test('a key held while the field takes over lets go', async ({ page, isMobile }) => {
  test.skip(isMobile, 'no keyboard');
  await open(page);
  await place(page, 0, 28);
  await page.keyboard.down('KeyW');
  await expect.poll(() => speed(page)).toBeGreaterThan(3);
  await page.getByRole('button', { name: vi.studio.open }).click();
  await page.getByRole('tab', { name: vi.studio.tabs.nickname }).click();
  await field(page).click();
  await expect.poll(() => speed(page)).toBeLessThan(0.01);
  const before = await player(page);
  await page.keyboard.down('KeyW'); // the key repeats, now as text
  await page.waitForTimeout(300);
  await expectNothingHappened(page, before);
  // Let go only after the studio has closed: the player must not run off.
  await page.getByRole('button', { name: vi.studio.done }).click();
  await page.waitForTimeout(300);
  const after = await player(page);
  expect(Math.hypot(after.x - before.x, after.z - before.z)).toBeLessThan(0.01);
  await page.keyboard.up('KeyW');
});

test('an unfriendly name is refused and the old one stays, but typing is never interrupted', async ({ page, isMobile }, info) => {
  await openField(page, isMobile);
  const old = await nickname(page);
  // The first word is on the list until the second letter of the next one joins it.
  await page.keyboard.type('Admin', { delay: 20 });
  await expect(page.getByText(vi.nickname.offensive)).toBeHidden();
  await expect(page.getByText(vi.nickname.help)).toBeVisible();
  await page.screenshot({ path: info.outputPath('help.png'), scale: 'css' });
  await page.keyboard.press('Enter');
  await expect(page.getByText(vi.nickname.offensive)).toBeVisible();
  await expect(studio(page)).toBeVisible();
  expect(await nickname(page)).toBe(old);
  await page.screenshot({ path: info.outputPath('refused.png'), scale: 'css' });
  await page.keyboard.type('ton', { delay: 20 });
  await expect(page.getByText(vi.nickname.offensive)).toBeHidden();
  await page.keyboard.press('Enter');
  await expect(studio(page)).toBeHidden();
  expect(await nickname(page)).toBe('Adminton');
});

test('composing through a listed word on the way to a harmless one', async ({ page, isMobile }) => {
  await openField(page, isMobile);
  const cdp = await page.context().newCDPSession(page);
  const messages = await page.evaluateHandle(() => {
    const seen: string[] = [];
    new MutationObserver(() => seen.push(document.querySelector('#nickname-help')!.textContent!)).observe(document.querySelector('#nickname-help')!, { childList: true });
    return seen;
  });
  await compose(cdp, 'c', 'cu', 'cum', 'cú', 'cúm');
  await page.keyboard.press('Space');
  await compose(cdp, 'M', 'Mo', 'Mod', 'Mọ', 'Mọt');
  expect(await messages.jsonValue()).toEqual([]);
  await page.keyboard.press('Enter');
  expect(await nickname(page)).toBe('cúm Mọt');
});
