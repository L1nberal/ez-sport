import { expect, test } from 'vitest';
import { DEFAULT_LOOK } from './look.ts';
import { cleanNickname } from './nickname.ts';
import { COINS_MAX, isNewerSave, newSave, parseSave } from './save.ts';

const save = { ...newSave(Math.random), nickname: 'Nguyễn Thị Ẵm', coins: 120, mood: 'night', welcomed: true, savedAt: 5000 } as const;

test('saved data comes back unchanged', () => {
  expect(parseSave(JSON.parse(JSON.stringify(save)), Math.random)).toEqual(save);
});

test('new visitors are valid and differ', () => {
  const [a, b] = [newSave(Math.random), newSave(Math.random)];
  expect(parseSave(a, Math.random)).toEqual(a);
  expect(a.guestId).not.toBe(b.guestId);
  expect(parseSave(newSave(() => 1), Math.random)).toEqual(newSave(() => 1));
});

test('damaged fields are repaired one by one', () => {
  const repaired = parseSave({ ...save, guestId: 'me', nickname: '\u202E', look: { hair: 'wig' }, mood: 'storm', welcomed: 'yes', savedAt: NaN }, Math.random)!;
  expect(repaired).toMatchObject({ look: DEFAULT_LOOK, mood: 'day', welcomed: false, savedAt: 0, coins: 120 });
  expect(cleanNickname(repaired.nickname)).toBe(repaired.nickname);
  expect(repaired.guestId).toMatch(/^[0-9a-f-]{36}$/);
  const only = parseSave({ version: 1 }, Math.random)!;
  expect(parseSave(only, Math.random)).toEqual(only);
});

test('coins are whole and within limits', () => {
  for (const [given, kept] of [[3.9, 3], [-5, 0], [1e12, COINS_MAX], [Infinity, 0], ['7', 0], [null, 0]] as const) {
    expect(parseSave({ ...save, coins: given }, Math.random)!.coins).toBe(kept);
  }
});

test('later versions and nonsense are not read', () => {
  expect(parseSave({ ...save, version: 2 }, Math.random)).toBeNull();
  expect(isNewerSave({ ...save, version: 2 })).toBe(true);
  for (const value of [null, undefined, [], 4, 'x', {}, { version: '1' }, { version: 0 }]) {
    expect(parseSave(value, Math.random)).toBeNull();
    expect(isNewerSave(value)).toBe(false);
  }
});

test('a save from before the matches keeps everything and has not seen the guide', () => {
  const { guided: _, matchMode: _m, matchLevel: _l, snacks: _s, ...old } = save;
  expect(parseSave(old, Math.random)).toEqual({ ...save, guided: false, matchMode: 'singles', matchLevel: 'easy' });
  expect(parseSave({ ...save, matchMode: 'triples', matchLevel: 9 }, Math.random)).toMatchObject({ matchMode: 'singles', matchLevel: 'easy', coins: 120 });
});

test('a save from before the sounds is heard at the usual level', () => {
  const { volume: _v, muted: _m, ...old } = save;
  expect(parseSave(old, Math.random)).toEqual(save);
  expect(parseSave({ ...save, volume: 0, muted: true }, Math.random)).toMatchObject({ volume: 0, muted: true });
  for (const volume of [-1, 11, 2.5, NaN, '7']) expect(parseSave({ ...save, volume }, Math.random)!.volume).toBe(7);
});
