import { newSave, type Save } from '@racket/shared';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { openStore, type Slot } from './store.ts';

const player = (nickname: string, savedAt: number): Save => ({ ...newSave(Math.random), nickname, savedAt });
function slot(value?: unknown): Slot & { value: unknown; writes: number } {
  return {
    value,
    writes: 0,
    read() {
      return this.value;
    },
    write(save) {
      this.value = save;
      this.writes++;
    },
  };
}
const broken: Slot = {
  read: () => {
    throw new Error('no storage');
  },
  write: () => Promise.reject(new Error('no storage')),
};

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

test('a first visit makes a player and keeps it in both places', async () => {
  const [a, b] = [slot(), slot()];
  const store = await openStore([a, b]);
  expect(store.kept).toBe(true);
  expect(a.value).toEqual(store.save);
  expect(b.value).toEqual(store.save);
});

test('the newer of the two wins, and repairs the other', async () => {
  for (const older of [undefined, player('Old', 100), 'damaged', { version: 1, savedAt: 'x' }]) {
    const [a, b] = [slot(older), slot(player('New', 200))];
    for (const order of [[a, b], [b, a]]) expect((await openStore(order)).save.nickname).toBe('New');
    expect(a.value).toEqual(b.value);
  }
});

test('changes are heard at once and written after a pause', async () => {
  const a = slot();
  const store = await openStore([a]);
  const heard: number[] = [];
  store.onChange((save) => heard.push(save.coins));
  const { writes } = a;
  for (const coins of [1, 2, 3]) {
    store.update({ coins });
    vi.advanceTimersByTime(200);
  }
  expect(heard).toEqual([1, 2, 3]);
  expect(a.writes).toBe(writes);
  vi.advanceTimersByTime(200);
  expect(a.writes).toBe(writes + 1);
  expect(a.value).toEqual(store.save);
});

test('a clock that was set back does not lose changes', async () => {
  const a = slot(player('An', 9e12));
  const store = await openStore([a], () => 1000);
  store.update({ coins: 5 });
  expect(store.save.savedAt).toBeGreaterThan(9e12);
});

test('one broken place is enough to go on, two are reported', async () => {
  const a = slot(player('An', 5));
  const half = await openStore([broken, a]);
  expect([half.kept, half.save.nickname]).toEqual([true, 'An']);
  const none = await openStore([broken, broken]);
  expect(none.kept).toBe(false);
  none.update({ coins: 7 });
  await vi.advanceTimersByTimeAsync(2000);
  expect(none.save.coins).toBe(7);
});

test('a place that never answers does not stop the game', async () => {
  const silent: Slot = { read: () => new Promise(() => {}), write: () => new Promise(() => {}) };
  const opening = openStore([silent, slot(player('An', 5))]);
  await vi.advanceTimersByTimeAsync(3000);
  expect((await opening).save.nickname).toBe('An');
});

test('data of a later version is left untouched', async () => {
  const later = { version: 2, nickname: 'Later', extra: [1, 2] };
  const [a, b] = [slot(later), slot(player('An', 5))];
  const store = await openStore([a, b]);
  store.update({ coins: 9 });
  await vi.advanceTimersByTimeAsync(2000);
  expect(store.kept).toBe(false);
  expect(a.value).toBe(later);
  expect([a.writes, b.writes]).toEqual([0, 0]);
});
