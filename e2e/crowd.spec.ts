import { expect, type Page } from '@playwright/test';
import { place, player } from './game.ts';
import { at, lookOf, online, test, type World } from './online.ts';

const drawn = (page: Page) => page.evaluate(() => window.__game!.crowd.length);
const stats = (page: Page) => page.evaluate(() => window.__game!.stats);
/** Walks in a circle around the fountain. */
const circle = (i: number, radius = 7 + (i % 5) * 1.8) => (s: number) => {
  const angle = i * 2.4 + (s * 5) / radius;
  return at(Math.sin(angle) * radius, Math.cos(angle) * radius, angle + Math.PI / 2);
};
const fill = (world: World, count: number, from = 0) =>
  Promise.all(Array.from({ length: count }, async (_, k) => {
    const i = from + k;
    const bot = await world.bot(`Khách ${i}`, circle(i)(0), lookOf(i));
    bot.walk(circle(i));
    return bot;
  }));

test('another person is seen where they are, with name and look, also in the air', async ({ world }) => {
  const a = await world.visit();
  const b = await world.visit();
  await expect.poll(() => drawn(b)).toBe(1);
  const mine = await a.evaluate(() => ({ name: window.__game!.nickname, look: window.__game!.look }));
  expect((await online(b)).people[0]).toMatchObject(mine);
  await place(a, 2, 34);
  await a.keyboard.down('KeyW');
  await a.waitForTimeout(900);
  await a.keyboard.press('Space');
  await expect.poll(async () => (await online(b)).people[0]!.y, { intervals: [20] }).toBeGreaterThan(1);
  await a.keyboard.up('KeyW');
  await a.waitForTimeout(1200);
  const real = await player(a);
  const seen = (await online(b)).people[0]!;
  expect(Math.hypot(seen.x - real.x, seen.z - real.z)).toBeLessThan(0.3);
  expect(seen.y).toBe(0);
});

test('a name that looks like markup is only a name', async ({ world }) => {
  const page = await world.visit();
  await world.bot('<b>Tèo</b>', at(1, 12));
  await expect.poll(() => drawn(page)).toBe(1);
  const { name } = (await online(page)).people[0]!;
  expect(await page.locator('#ui b').count()).toBe(0);
  expect(name.length).toBeGreaterThan(1);
});

test('of forty people the nearest are drawn, fewer at the lowest detail, within the budget', async ({ world }, info) => {
  const phone = info.project.name === 'phone';
  const page = await world.visit();
  await page.waitForTimeout(700);
  const empty = await stats(page);
  await fill(world, 39);
  await expect.poll(() => drawn(page), { timeout: 10_000 }).toBe(phone ? 14 : 24);
  expect((await online(page)).people).toHaveLength(39);
  await page.waitForTimeout(1500);
  const full = await stats(page);
  console.log(`[${info.project.name}] ${empty.calls} calls alone, ${full.calls} with 40; ${Math.round(empty.triangles / 1000)}k and ${Math.round(full.triangles / 1000)}k triangles`);
  expect(full.calls - empty.calls).toBeLessThanOrEqual(phone ? 60 : 110);
  await page.evaluate(() => window.__game!.setDetail(99));
  await expect.poll(() => drawn(page)).toBe(8);
});

test('people who come and go leave no memory and need no shader', async ({ world }) => {
  test.setTimeout(90_000);
  const page = await world.visit();
  await expect(page.locator('html')).toHaveAttribute('data-models', 'done');
  const round = async () => {
    for (const bot of await fill(world, 20)) await bot.leave();
    await expect.poll(() => drawn(page)).toBe(0);
    await page.waitForTimeout(600);
  };
  const programs = () => page.evaluate(() => window.__game!.programs);
  const before = await programs();
  await round();
  await round();
  const first = await page.evaluate(() => ({ ...window.__game!.memory }));
  for (let i = 0; i < 4; i++) await round();
  const last = await page.evaluate(() => ({ ...window.__game!.memory }));
  expect(await programs()).toBe(before);
  // Those who wait for the next person keep their last look, which may differ.
  expect(last.geometries - first.geometries).toBeLessThanOrEqual(6);
  expect(last.textures - first.textures).toBeLessThanOrEqual(12);
});

// Measured alone, like the other runs of 30 seconds.
test('30 seconds among forty people run evenly, also while twenty arrive', async ({ world }, info) => {
  test.setTimeout(100_000);
  const page = await world.visit();
  await fill(world, 19);
  await place(page, 0, 14);
  await page.waitForTimeout(3000);
  await page.evaluate(() => window.__game!.clearFrames());
  for (let i = 19; i < 39; i++) {
    await fill(world, 1, i);
    await page.waitForTimeout(220);
  }
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(24_000);
  await page.keyboard.up('KeyD');
  const frames = (await page.evaluate(() => [...window.__game!.frames])).sort((a, b) => a - b);
  const median = frames[frames.length >> 1]!;
  console.log(`[${info.project.name}] 40 people: ${frames.length} frames, median ${(1000 / median).toFixed(1)} fps, 99% under ${frames[Math.floor(frames.length * 0.99)]!.toFixed(1)} ms, slowest ${frames.at(-1)!.toFixed(1)} ms`);
  expect(median).toBeLessThan(17.5);
  expect(frames.at(-1)).toBeLessThan(50);
});
