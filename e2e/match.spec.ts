import { expect, type Page, test } from '@playwright/test';
import { open } from './game.ts';
import { autoplay, inHall, openLobby } from './rally.ts';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const match = (page: Page) => page.evaluate(() => window.__game!.match!);
const coins = (page: Page) => page.evaluate(() => window.__game!.save.coins);

/** Starts a match against `level`; the guide is skipped if it comes. */
async function start(page: Page, isMobile: boolean, level: 'Dễ' | 'Vừa' | 'Khó' = 'Dễ'): Promise<void> {
  await open(page);
  await openLobby(page, isMobile);
  await page.getByRole('radio', { name: level }).check();
  await button(page, 'Vào trận').click();
  await inHall(page);
  await button(page, 'Bỏ qua').click();
  await expect(page.locator('.scoreboard.is-open')).toBeVisible();
}
const finish = (page: Page) =>
  page.evaluate(() => {
    for (let i = 0; i < 200 && window.__game!.match!.phase !== 'over'; i++) window.__game!.nextPoint();
  });

test('a whole match: every point is on the board, then the result, coins once, and a rematch', async ({ page, isMobile, context }) => {
  test.setTimeout(90_000);
  await start(page, isMobile);
  await page.evaluate(() => window.__game!.autoplay(true));
  await expect(page.locator('.scoreboard')).toContainText('Máy Bin');
  let points = 0;
  for (;;) {
    const seen = await page.evaluate(() => {
      window.__game!.nextPoint();
      const { score, phase } = window.__game!.match!;
      return { score, phase, shown: [...document.querySelectorAll('.score-points')].map((e) => Number(e.textContent)), won: document.querySelectorAll('.score-game.is-won').length, call: document.querySelector('.call-title')!.textContent };
    });
    if (seen.phase === 'over' || seen.score.winner !== null) break;
    points++;
    expect(seen.shown).toEqual([...seen.score.points]);
    expect(seen.won).toBe(seen.score.games[0] + seen.score.games[1]);
    expect(seen.call).not.toBe('');
  }
  expect(points).toBeGreaterThan(28);
  await expect(page.locator('.panel-card.result')).toBeVisible();
  const { score } = await match(page);
  const won = score.winner === 0;
  await expect(page.locator('#result-title')).toHaveText(won ? 'Bạn thắng!' : 'Thua mất rồi');
  await expect(page.locator('.result-row').first().locator('.result-points')).toHaveText(score.history.map((g) => String(g[0])));
  expect(await coins(page)).toBe(won ? 60 : 30);

  // The other tab hears of the coins, spends some, and the next reward is added to what is left.
  const other = await context.newPage();
  await open(other);
  expect(await coins(other)).toBe(won ? 60 : 30);
  await other.evaluate(() => window.__game!.setCoins(7));
  await expect.poll(() => coins(page)).toBe(7);
  await other.close();

  await page.bringToFront();
  await button(page, 'Đấu lại').click();
  await expect(page.locator('.score-points')).toHaveText(['0', '0']);
  expect((await match(page)).score.points).toEqual([0, 0]);
  await finish(page);
  await expect(page.locator('.panel-card.result')).toBeVisible();
  const second = (await match(page)).score.winner === 0;
  expect(await coins(page)).toBe(7 + (second ? 60 : 30));
  await button(page, 'Về khuôn viên').click();
  await expect(page.locator('html')).toHaveAttribute('data-place', 'campus', { timeout: 20_000 });
  await expect(page.locator('.status-card .status-coins')).toContainText(String(7 + (second ? 60 : 30)));
});

test('nobody at the keys: the match still ends, and the last choice is remembered', async ({ page, isMobile }) => {
  await start(page, isMobile, 'Vừa');
  await finish(page);
  await expect(page.locator('#result-title')).toHaveText('Thua mất rồi');
  expect((await match(page)).score.games).toEqual([0, 2]);
  await button(page, 'Về khuôn viên').click();
  await expect(page.locator('html')).toHaveAttribute('data-place', 'campus', { timeout: 20_000 });
  await openLobby(page, isMobile);
  await expect(page.getByRole('radio', { name: 'Vừa' })).toBeChecked();
  await expect(page.locator('.lobby-rival')).toContainText('Máy Sáo');
});

test('the guide teaches every step once and does not come back', async ({ page, isMobile }) => {
  test.setTimeout(100_000);
  await open(page);
  await openLobby(page, isMobile);
  await button(page, 'Vào trận').click();
  await inHall(page);
  const title = page.locator('.guide-title');
  await expect(title).toHaveText('Di chuyển');
  await expect(page.locator(isMobile ? '.for-touch' : '.for-keys')).toBeVisible();
  // To the ring: right and back.
  await page.keyboard.down('d');
  await page.keyboard.down('s');
  await page.waitForFunction(() => window.__game!.match!.bodies[0]!.move.z > 4.8);
  await page.keyboard.up('s');
  await page.waitForFunction(() => window.__game!.match!.bodies[0]!.move.x > 1.3);
  await page.keyboard.up('d');
  await expect(title).toHaveText('Phông cầu', { timeout: 10_000 });
  await autoplay(page, ['clear', 'drop', 'smash'], isMobile);
  await expect(title).toHaveText('Bỏ nhỏ', { timeout: 25_000 });
  await expect(title).toHaveText('Đập cầu', { timeout: 25_000 });
  await expect(title).toHaveText('Giao cầu', { timeout: 25_000 });
  // Too short first: it says so and lets the player try again.
  await page.waitForFunction(() => window.__game!.match!.phase === 'serve');
  await page.keyboard.press('j', { delay: 30 });
  await expect(page.locator('.guide-note')).toContainText('Hơi nhẹ rồi', { timeout: 8000 });
  await page.waitForFunction(() => window.__game!.match!.phase === 'serve', null, { timeout: 8000 });
  await page.keyboard.press('j', { delay: 500 });
  await expect(title).toHaveText('Cách tính điểm', { timeout: 15_000 });
  await button(page, 'Vào trận!').click();
  await expect(page.locator('.scoreboard.is-open')).toBeVisible();
  await expect(page.locator('.guide.is-open')).toHaveCount(0);
  expect(await page.evaluate(() => window.__game!.save.guided)).toBe(true);
});
