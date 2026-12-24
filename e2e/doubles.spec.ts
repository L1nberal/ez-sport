import { expect, test } from '@playwright/test';
import { open } from './game.ts';
import { inHall, openLobby } from './rally.ts';

test('a whole doubles match: the board names the right server before every serve', async ({ page, isMobile }) => {
  test.setTimeout(80_000);
  await open(page);
  await page.evaluate(() => window.__game!.setGuided());
  await openLobby(page, isMobile);
  await page.getByRole('radio', { name: 'Đánh đôi' }).check();
  await page.getByRole('radio', { name: 'Vừa' }).check();
  await expect(page.locator('.lobby-rival')).toHaveText('Đối thủ: Máy Sáo và Máy Cua · Đồng đội: Máy Mít');
  await page.getByRole('button', { name: 'Vào trận', exact: true }).click();
  await inHall(page);
  await page.evaluate(() => window.__game!.autoplay(true));
  await expect(page.locator('.score-name')).toHaveText([await page.evaluate(() => window.__game!.nickname), 'Máy Mít', 'Máy Sáo', 'Máy Cua']);
  // Four people within the budgets of the hall.
  await expect.poll(() => page.evaluate(() => window.__game!.stats.calls)).toBeGreaterThan(0);
  const { calls, triangles } = await page.evaluate(() => window.__game!.stats);
  expect(calls).toBeLessThan(isMobile ? 110 : 200);
  expect(triangles).toBeLessThan(isMobile ? 350_000 : 800_000);

  const servers = new Set<string>();
  for (let point = 0; point < 200; point++) {
    const seen = await page.evaluate(() => {
      const { score, config, phase } = window.__game!.match!;
      const even = score.points[score.serving] % 2 === 0;
      const player = even ? score.right[score.serving] : 1 - score.right[score.serving];
      return {
        over: phase === 'over' || score.winner !== null,
        wanted: config.seats.find((s) => s.side === score.serving && s.player === player)!.name,
        shown: [...document.querySelectorAll('.score-name.is-server')].map((e) => e.textContent),
      };
    });
    if (seen.over) break;
    expect(seen.shown).toEqual([seen.wanted]);
    servers.add(seen.wanted);
    await page.evaluate(() => window.__game!.nextPoint());
  }
  expect(servers.size).toBe(4);
  await expect(page.locator('.panel-card.result')).toBeVisible();
  await expect(page.locator('.result-name').nth(1)).toHaveText('Máy Sáo và Máy Cua');
  expect(await page.evaluate(() => window.__game!.save.coins)).toBeGreaterThan(0);
});
