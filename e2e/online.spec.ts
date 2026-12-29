import { expect, type Page } from '@playwright/test';
import { vi } from '../packages/client/src/i18n/vi.ts';
import { open, place, player, press } from './game.ts';
import { at, online, test } from './online.ts';
import { inHall, openLobby } from './rally.ts';

const badge = (page: Page) => page.locator('.online');
const shows = (page: Page, total: number) => expect(badge(page)).toHaveText(`${total}${vi.online.count}`, { timeout: 8000 });
const setHidden = (page: Page, hidden: boolean) =>
  page.evaluate((value) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => value });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
/** Where `page` sees the only other person. */
const other = async (page: Page) => (await online(page)).people[0];

test('two people see each other, walk, and one goes', async ({ world }) => {
  const a = await world.visit();
  await shows(a, 1);
  const b = await world.visit();
  await Promise.all([shows(a, 2), shows(b, 2)]);
  expect((await other(b))!.name).toBe(await a.evaluate(() => window.__game!.nickname));

  await place(a, 3, 34);
  await a.keyboard.down('KeyW');
  await a.waitForTimeout(1200);
  await a.keyboard.up('KeyW');
  await a.waitForTimeout(800);
  const real = await player(a);
  expect(real.z).toBeLessThan(28);
  await expect.poll(async () => Math.hypot((await other(b))!.x - real.x, (await other(b))!.z - real.z)).toBeLessThan(0.03);

  await a.evaluate(() => window.__game!.setNickname('Tèo'));
  await expect.poll(async () => (await other(b))?.name).toBe('Tèo');
  await a.close();
  await expect(badge(b)).toHaveText(`1${vi.online.count}`, { timeout: 3000 });
  expect((await online(b)).people).toEqual([]);
});

test('the server goes and comes back while people play on', async ({ world }) => {
  test.setTimeout(90_000);
  const a = await world.visit();
  const b = await world.visit();
  await Promise.all([shows(a, 2), shows(b, 2)]);
  await place(a, 0, 34);
  await a.keyboard.down('KeyW');
  await a.keyboard.down('KeyD');
  const errors: string[] = [];
  a.on('pageerror', (error) => errors.push(error.message));
  await world.stop();
  await expect(badge(a)).toHaveText(vi.online.alone, { timeout: 15_000 });
  await place(a, 0, 34);
  await expect.poll(async () => (await player(a)).z).toBeLessThan(33);
  await a.keyboard.up('KeyW');
  await a.keyboard.up('KeyD');
  await world.start();
  for (const page of [a, b]) {
    await expect(badge(page)).toHaveText(`2${vi.online.count}`, { timeout: 30_000 });
    expect((await online(page)).people).toHaveLength(1);
  }
  expect(errors).toEqual([]);
});

// Measured alone, like the other runs of 30 seconds.
test('losing the server costs no frame, watched for 30 seconds', async ({ world }) => {
  test.setTimeout(90_000);
  const a = await world.visit();
  await shows(a, 1);
  await place(a, 0, 34);
  await a.keyboard.down('KeyW');
  await a.keyboard.down('KeyD');
  await a.waitForTimeout(1000);
  await a.evaluate(() => window.__game!.clearFrames());
  await world.stop();
  await expect(badge(a)).toHaveText(vi.online.alone, { timeout: 15_000 });
  await a.waitForTimeout(29_000); // with several tries to come back
  const frames = await a.evaluate(() => [...window.__game!.frames]);
  expect(frames.length).toBeGreaterThan(1500);
  expect(Math.max(...frames)).toBeLessThan(50);
});

test('coming back to the page shows people where they are now', async ({ world }) => {
  const a = await world.visit();
  const b = await world.visit();
  await Promise.all([shows(a, 2), shows(b, 2)]);
  await place(a, 0, 34);
  await expect.poll(async () => (await other(b))?.z).toBeCloseTo(34);
  await setHidden(b, true);
  await a.keyboard.down('KeyW');
  await a.waitForTimeout(1500);
  await a.keyboard.up('KeyW');
  await a.waitForTimeout(3000);
  const real = await player(a);
  await setHidden(b, false);
  expect((await other(b))!.z).toBeCloseTo(real.z, 1);
  expect(await online(b)).toMatchObject({ state: 'online', total: 2 });
});

test('the badge fits beside the map and names nobody', async ({ world }, info) => {
  const a = await world.visit();
  await shows(a, 1);
  const boxes = await a.evaluate(() => {
    const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect().toJSON() as DOMRect;
    return { badge: box('.online'), map: box('.minimap'), mood: box('.mood-button'), menu: box('.menu-button') };
  });
  expect(boxes.badge.right).toBeLessThanOrEqual(boxes.map.left);
  for (const above of [boxes.mood, boxes.menu]) expect(boxes.badge.top).toBeGreaterThanOrEqual(above.bottom);
  await a.screenshot({ path: info.outputPath('badge.png') });
});

/** Writes down whenever the other person comes or goes, as `page` sees it. */
const watch = (page: Page) =>
  page.evaluate(() => {
    const seen: string[] = [];
    (window as unknown as { seen: string[] }).seen = seen;
    let there = window.__game!.online.people.length > 0;
    setInterval(() => {
      const { state, people } = window.__game!.online;
      if (state !== 'online' || people.length > 0 === there) return;
      there = !there;
      seen.push(there ? 'came' : 'went');
    }, 15);
  });
const seenBy = (page: Page) => page.evaluate(() => (window as unknown as { seen: string[] }).seen);
const enterHall = async (page: Page, isMobile: boolean, button: string) => {
  await openLobby(page, isMobile);
  await press(page.getByRole('button', { name: button }), isMobile);
};
const inCampus = (page: Page) => expect(page.locator('html')).toHaveAttribute('data-place', 'campus', { timeout: 20_000 });

test('to the hall and back: gone once, and back once at the door', async ({ world, isMobile }) => {
  test.setTimeout(60_000);
  const a = await world.visit();
  const b = await world.visit();
  await Promise.all([shows(a, 2), shows(b, 2)]);
  await watch(b);
  await enterHall(a, isMobile, vi.lobby.practice);
  await inHall(a);
  await expect.poll(() => seenBy(b)).toEqual(['went']);
  expect((await online(a)).people).toEqual([]);
  await expect(badge(b)).toHaveText(`2${vi.online.count}`);
  await a.waitForTimeout(1500); // moving about in the hall is nobody's business
  await press(a.getByRole('button', { name: vi.hall.leave }), isMobile);
  await inCampus(a);
  await expect.poll(() => seenBy(b)).toEqual(['went', 'came']);
  const { x, z } = await player(a);
  expect(Math.hypot(x, z + 13)).toBeLessThan(1);
  await expect.poll(async () => Math.hypot((await other(b))!.x - x, (await other(b))!.z - z)).toBeLessThan(0.05);
  expect((await online(a)).people).toHaveLength(1);
  await b.waitForTimeout(500);
  expect(await seenBy(b)).toEqual(['went', 'came']);
});

test('the hall cannot be loaded: still in the campus, for everybody', async ({ world, isMobile }) => {
  test.setTimeout(60_000);
  const a = await world.visit();
  const b = await world.visit();
  await Promise.all([shows(a, 2), shows(b, 2)]);
  await a.route('**/assets/hall-*.js', (route) => route.abort());
  await enterHall(a, isMobile, vi.lobby.practice);
  await expect(a.getByText(vi.hall.failed)).toBeVisible({ timeout: 25_000 });
  await place(a, 5, 20);
  await expect.poll(async () => (await other(b))?.x).toBeCloseTo(5, 1);
  expect((await online(a)).people).toHaveLength(1);
});

test('the server goes and comes back during a match, which nobody notices', async ({ world, isMobile }) => {
  test.setTimeout(120_000);
  const a = await world.visit();
  const b = await world.visit();
  await Promise.all([shows(a, 2), shows(b, 2)]);
  await a.evaluate(() => window.__game!.setGuided());
  await enterHall(a, isMobile, vi.lobby.play);
  await inHall(a);
  await a.evaluate(() => window.__game!.autoplay(true));
  await expect.poll(() => online(b).then((o) => o.people.length)).toBe(0);
  await watch(b);
  const ticks = () => a.evaluate(() => window.__game!.match!.tick);
  await world.stop();
  await expect.poll(async () => (await online(a)).state, { timeout: 15_000 }).toBe('alone');
  const before = await ticks();
  await a.waitForTimeout(1000);
  expect(await ticks()).toBeGreaterThan(before + 30);
  await world.start();
  for (const page of [a, b]) await expect.poll(async () => { const { state, total } = await online(page); return `${state} ${total}`; }, { timeout: 40_000 }).toBe('online 2');
  expect(await a.locator('html').getAttribute('data-place')).toBe('hall');
  expect(await seenBy(b)).toEqual([]);
  await press(a.getByRole('button', { name: vi.pause.button }), isMobile);
  await press(a.getByRole('button', { name: vi.pause.giveUp }), isMobile);
  await press(a.getByRole('button', { name: vi.pause.sure }), isMobile);
  await press(a.getByRole('button', { name: vi.hall.leave }), isMobile);
  await inCampus(a);
  await expect.poll(() => seenBy(b)).toEqual(['came']);
  await b.waitForTimeout(500);
  expect(await seenBy(b)).toEqual(['came']);
});

test('two tabs of one browser: two characters, one save', async ({ world }) => {
  test.setTimeout(60_000);
  const a = await world.visit();
  await shows(a, 1);
  const b = await a.context().newPage();
  await open(b);
  await Promise.all([shows(a, 2), shows(b, 2)]);
  expect((await online(a)).people).toHaveLength(1);
  const coins = (page: Page) => page.evaluate(() => window.__game!.save.coins);
  const earn = (page: Page, more: number) => page.evaluate((n) => window.__game!.setCoins(window.__game!.save.coins + n), more);
  await earn(a, 100);
  await expect.poll(() => coins(b)).toBe(100);
  await earn(b, 50);
  await expect.poll(() => coins(a)).toBe(150);
});

test('an old name that cannot be shown: others see another one, and the player hears of it once', async ({ world }) => {
  test.setTimeout(60_000);
  const a = await world.visit();
  const b = await world.visit();
  await Promise.all([shows(a, 2), shows(b, 2)]);
  await a.evaluate(() => window.__game!.setNickname('Admin'));
  await a.waitForTimeout(500);
  await open(a);
  expect(await a.evaluate(() => window.__game!.nickname)).toBe('Admin'); // the save still loads
  await expect.poll(async () => (await other(b))?.name).toBeTruthy();
  const name = (await other(b))!.name;
  expect(name).not.toBe('Admin');
  const toast = a.getByText(vi.nickname.renamed);
  await expect(toast).toContainText(name);
  await expect(toast).toHaveClass(/is-open/);
  await expect(toast).not.toHaveClass(/is-open/, { timeout: 10_000 });
});

test('an update of the server: everybody stays on the screen and is back in one channel', async ({ world }) => {
  test.setTimeout(60_000);
  const a = await world.visit();
  const b = await world.visit();
  await Promise.all([shows(a, 2), shows(b, 2)]);
  await place(a, 2, 22);
  await place(b, -2, 20);
  await expect.poll(async () => (await other(b))?.x).toBeCloseTo(2, 1);
  await expect.poll(() => b.evaluate(() => window.__game!.crowd.length)).toBe(1);
  for (const page of [a, b]) {
    await page.evaluate(() => {
      const seen = { people: new Set<number>(), ids: new Set<number>(), drawn: new Set<number>(), badge: new Set<string>(), states: new Set<string>() };
      (window as unknown as { watched: typeof seen }).watched = seen;
      setInterval(() => {
        const { online, crowd } = window.__game!;
        seen.people.add(online.people.length);
        for (const { id } of online.people) seen.ids.add(id);
        seen.drawn.add(crowd.length);
        seen.states.add(online.state);
        seen.badge.add(document.querySelector('.online')!.textContent!);
      }, 10);
    });
  }
  const from = Date.now();
  expect(await world.restart()).toBeLessThan(5000);
  for (const page of [a, b]) await expect.poll(async () => { const o = await online(page); return `${o.state} ${o.total}`; }, { timeout: 12_000, intervals: [50] }).toBe('online 2');
  expect(Date.now() - from).toBeLessThan(10_000);
  await place(a, 4, 22);
  await expect.poll(async () => (await other(b))?.x).toBeCloseTo(4, 1);
  await b.waitForTimeout(6000); // beyond the time in which people are expected back
  for (const page of [a, b]) {
    const seen = await page.evaluate(() => {
      const { people, ids, drawn, badge, states } = (window as unknown as { watched: Record<string, Set<unknown>> }).watched;
      return { people: [...people!], ids: ids!.size, drawn: [...drawn!], badge: [...badge!], states: [...states!] };
    });
    expect(seen).toMatchObject({ people: [1], ids: 1, drawn: [1] });
    expect(seen.states.sort()).toEqual(['online', 'returning']);
    expect(seen.badge).not.toContain(vi.online.alone);
  }
  expect((await online(a)).channel).toBe((await online(b)).channel);
});

test('somebody who does not come back after an update goes away', async ({ world }) => {
  test.setTimeout(60_000);
  const a = await world.visit();
  await world.bot('Tèo', at(2, 20));
  await expect.poll(async () => (await other(a))?.name).toBe('Tèo');
  await world.restart();
  await expect.poll(async () => (await online(a)).state, { timeout: 12_000 }).toBe('online');
  await expect.poll(async () => (await online(a)).people.length, { timeout: 8000 }).toBe(0);
});

test('a server that has to wake up: one plays alone meanwhile, and then with the others', async ({ page, world }) => {
  test.setTimeout(60_000);
  const friend = await world.visit();
  const host = new URL(friend.url()).origin;
  // Like a free host: whoever asks waits, and nobody is answered before the server runs.
  let awake = false;
  let asked = 0;
  await page.route('**/health', async (route) => {
    asked++;
    if (awake) await route.continue();
  });
  await page.goto(`${host}/?debug=1&detail=0`);
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
  await page.waitForTimeout(12_000);
  await expect(page.locator('.refresh')).toBeHidden();
  expect((await online(page)).total).toBe(0);
  expect(asked).toBeGreaterThan(1);
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(500);
  await page.keyboard.up('KeyW');
  awake = true;
  await shows(page, 2);
});
