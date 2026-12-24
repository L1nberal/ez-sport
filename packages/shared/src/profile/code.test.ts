import { expect, test } from 'vitest';
import { decodeSave, encodeSave } from './code.ts';
import { NICKNAME_MAX, randomNickname } from './nickname.ts';
import { COINS_MAX } from './save.ts';
import { randomLook } from './look.ts';

const me = { nickname: 'Nguyễn Thị Ẵm', look: { hair: 'conical-hat', expression: 'cool', shirt: 'lilac', hairColor: 'rose' }, coins: 1234 } as const;
/** Codes in the wild must stay readable for ever. */
const PUBLISHED = 'RC1.AATSBQIFBE5ndXnhu4VuIFRo4buLIOG6tG0';

test('a character survives the trip', () => {
  expect(decodeSave(encodeSave(me))).toEqual(me);
  for (let i = 0; i < 300; i++) {
    const some = { nickname: randomNickname(Math.random), look: randomLook(Math.random), coins: Math.floor(Math.random() * (COINS_MAX + 1)) };
    expect(decodeSave(encodeSave(some))).toEqual(some);
  }
});

test('the format does not change', () => {
  expect(encodeSave(me).startsWith(PUBLISHED)).toBe(true);
});

test('spaces and line breaks do not matter', () => {
  const code = encodeSave(me);
  expect(decodeSave(`  ${code.slice(0, 9)}\n${code.slice(9, 20)} \r\n\t${code.slice(20)}\u00A0`)).toEqual(me);
});

test('codes are short', () => {
  expect(encodeSave({ ...me, nickname: 'ẵ'.repeat(NICKNAME_MAX), coins: COINS_MAX }).length).toBeLessThanOrEqual(160);
});

test('every change of a single character is refused', () => {
  const code = encodeSave(me);
  for (let i = 0; i < code.length; i++) {
    for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_.+/= ẵ') {
      if (letter === code[i]) continue;
      expect(typeof decodeSave(code.slice(0, i) + letter + code.slice(i + 1)), `${letter} at ${i}`).toBe('string');
    }
    expect(decodeSave(code.slice(0, i))).toBe('invalid');
  }
});

test('codes of later versions are recognised', () => {
  expect(decodeSave('RC2.whatever~!')).toBe('newer');
  expect(decodeSave('RC0.AAAA')).toBe('invalid');
});

test('nonsense never throws', () => {
  const noise = Array.from({ length: 200 }, () => String.fromCharCode(...Array.from({ length: 60 }, () => Math.floor(Math.random() * 65536))));
  for (const text of ['', ' ', 'RC1.', 'RC1.A', 'x'.repeat(100_000), `RC1.${'A'.repeat(100_000)}`, ' '.repeat(100_000), ...noise, ...noise.map((n) => `RC1.${n}`)]) {
    expect(decodeSave(text)).toBe('invalid');
  }
});

test('coins and unknown looks in a well-formed code are checked too', () => {
  expect(decodeSave(encodeSave({ ...me, coins: 5e9 }))).toMatchObject({ coins: COINS_MAX });
  expect(decodeSave(encodeSave({ ...me, look: { ...me.look, hair: 'wig' as 'bun' } }))).toMatchObject({ look: { hair: 'spiky' } });
});
