import { expect, test } from 'vitest';
import { createVersionWatch } from './newVersion.ts';

const MINUTE = 60_000;
function setUp(kept = new Map<string, string>(), build = 'a') {
  const at = { time: 0, newest: 'a' as string | null, asked: 0, news: 0 };
  const watch = createVersionWatch({
    build,
    ask: async () => {
      at.asked++;
      if (at.newest === null) throw new Error('No network');
      return at.newest;
    },
    now: () => at.time,
    wait: () => {},
    memory: { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => void kept.set(key, value) },
    onNews: () => at.news++,
  });
  return { at, watch, kept };
}

test('only another number is a new version', async () => {
  const { at, watch } = setUp();
  expect(await watch.check()).toBe(false);
  at.newest = null;
  expect(await watch.check(true)).toBe(false);
  at.newest = 'b';
  expect(watch.isDue).toBe(false);
  expect(await watch.check()).toBe(true);
  expect(watch.isDue).toBe(true);
  at.newest = null; // what is known stays known
  await watch.check();
  expect(watch.isDue).toBe(true);
  at.newest = 'a'; // taken back
  expect(await watch.check()).toBe(false);
  expect(watch.isDue).toBe(false);
});

test('later means half an hour, unless something does not work', async () => {
  const { at, watch } = setUp();
  at.newest = 'b';
  await watch.check();
  watch.later();
  expect(await watch.check()).toBe(false);
  at.time = 29 * MINUTE;
  expect(watch.isDue).toBe(false);
  at.time = 30 * MINUTE;
  expect(watch.isDue).toBe(true);
  watch.later();
  expect(await watch.check(true)).toBe(true);
});

test('after two reloads that change nothing it is quiet; a real change starts afresh', async () => {
  const kept = new Map<string, string>();
  for (const due of [true, true, false, false]) {
    const { at, watch } = setUp(kept);
    at.newest = 'b';
    expect(await watch.check(true)).toBe(due);
    if (due) watch.reloading();
  }
  const { at, watch } = setUp(kept, 'b');
  at.newest = 'c';
  expect(await watch.check()).toBe(true);
});

test('a foreign server is worth one question a minute, and questions at once are one', async () => {
  const { at, watch } = setUp();
  for (let i = 0; i <= 120; i++) {
    at.time = i * 1000;
    watch.foreign();
    await Promise.resolve();
  }
  expect(at.asked).toBe(3);
  await new Promise((resolve) => setTimeout(resolve));
  at.asked = 0;
  await Promise.all([watch.check(), watch.check(), watch.check()]);
  expect(at.asked).toBe(1);
});

test('without memory it still works', async () => {
  const broken = () => {
    throw new Error('Not allowed');
  };
  const watch = createVersionWatch({ build: 'a', ask: async () => 'b', now: () => 0, wait: () => {}, memory: { getItem: broken, setItem: broken }, onNews: () => {} });
  expect(await watch.check()).toBe(true);
  watch.reloading();
});
