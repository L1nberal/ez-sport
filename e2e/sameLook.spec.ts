import { expect, type Page } from '@playwright/test';
import { DEFAULT_LOOK, type Look } from '@racket/shared';
import { vi } from '../packages/client/src/i18n/vi.ts';
import { online, test } from './online.ts';
import { inHall } from './rally.ts';

const PEOPLE: readonly { name: string; look: Look }[] = [
  { name: 'Nguyễn Thị Ẵm', look: { hair: 'conical-hat', hairColor: 'black', shirt: 'lilac', expression: 'happy' } },
  { name: 'Tèo Ngầu', look: { hair: 'spiky', hairColor: 'blonde', shirt: 'red', expression: 'cool' } },
  { name: 'Bé Na', look: { hair: 'bun', hairColor: 'rose', shirt: 'navy', expression: 'wink' } },
];
const seenBy = async (page: Page) => {
  const { people } = await online(page);
  return people.map(({ name, look }) => ({ name, look }));
};

test('a person looks the same in the studio, in the campus, in a match and to others', async ({ world }, info) => {
  test.setTimeout(120_000);
  const watcher = await world.visit();
  const page = await world.visit();
  await expect.poll(() => seenBy(watcher)).toHaveLength(1);
  await watcher.evaluate(() => window.__game!.place(0, 18, 0));
  await page.evaluate(() => window.__game!.place(0, 14, 0, true));
  for (const [i, person] of PEOPLE.entries()) {
    await page.evaluate((p) => {
      window.__game!.setLook(p.look);
      window.__game!.setNickname(p.name);
    }, person);
    // Others see it within a second.
    await expect.poll(() => seenBy(watcher), { timeout: 1500, intervals: [50] }).toEqual([person]);
    await watcher.waitForTimeout(300);
    await watcher.screenshot({ path: info.outputPath(`${i}-others.png`), scale: 'css' });
    await page.screenshot({ path: info.outputPath(`${i}-campus.png`), scale: 'css' });
    await page.locator('.status-card').click();
    await page.waitForTimeout(900);
    await page.screenshot({ path: info.outputPath(`${i}-studio.png`), scale: 'css' });
    await expect(page.locator('.studio')).toHaveClass(/is-open/);
    await page.getByRole('button', { name: vi.studio.done }).click();
  }
  // With the buttons of the studio, while the other page watches.
  await page.locator('.status-card').click();
  await page.getByRole('radio', { name: vi.studio.hair.cap }).check({ force: true });
  const now = { name: PEOPLE[2]!.name, look: { ...PEOPLE[2]!.look, hair: 'cap' as const } };
  await expect.poll(() => seenBy(watcher), { timeout: 1500, intervals: [50] }).toEqual([now]);
  await page.getByRole('button', { name: vi.studio.done }).click();

  // In a match they are gone from the campus, but still online.
  await page.evaluate(() => {
    window.__game!.setGuided();
    window.__game!.place(0, -15, 0);
  });
  await page.locator('.prompt .action').click();
  await page.getByRole('button', { name: vi.lobby.play }).click();
  await inHall(page);
  const seat = await page.evaluate(() => window.__game!.match!.config.seats[0]!);
  expect({ name: seat.name, look: seat.look }).toEqual(now);
  await page.waitForTimeout(800);
  await page.screenshot({ path: info.outputPath('match.png'), scale: 'css' });
  await expect.poll(() => seenBy(watcher)).toEqual([]);
  expect((await online(watcher)).total).toBe(2);
  expect(now.look).not.toEqual(DEFAULT_LOOK);
});
