import { expect, test } from 'vitest';
import { cleanNickname, NICKNAME_MAX, randomNickname } from './nickname.ts';

test('Vietnamese names stay whole, however they were typed', () => {
  expect(cleanNickname('Nguyễn')).toBe('Nguyễn');
  expect(cleanNickname('Nguyễn'.normalize('NFD'))).toBe('Nguyễn'.normalize('NFC'));
  expect(cleanNickname('ẵ'.repeat(NICKNAME_MAX).normalize('NFD'))).toBe('ẵ'.repeat(NICKNAME_MAX));
  expect(cleanNickname('ẵ')).toBeNull(); // one character
  expect(cleanNickname('Nguyễn Thị Ẵm')).toBe('Nguyễn Thị Ẵm');
});

test('spaces are tidied', () => {
  expect(cleanNickname('  Bé \t\n Na  ')).toBe('Bé Na');
  expect(cleanNickname('   ')).toBeNull();
  expect(cleanNickname('')).toBeNull();
  expect(cleanNickname('a \u{1F600} b')).toBe('a b');
});

test('emoji, invisible and direction characters are removed', () => {
  expect(cleanNickname('Cáo\u{1F98A}Vui')).toBe('CáoVui');
  expect(cleanNickname('\u{1F468}\u200D\u{1F469}\u200D\u{1F467}')).toBeNull();
  expect(cleanNickname('B\u200Bé\u200D N\u2060a\uFEFF')).toBe('Bé Na');
  expect(cleanNickname('\u202Eabc\u202C\u2066d\u2069\u200F')).toBe('abcd');
  expect(cleanNickname('\u3164\u115F\u1160\uFFA0')).toBeNull(); // letters that cannot be seen
  expect(cleanNickname('<b>An</b>')).toBe('bAnb');
});

test('length counts what people see', () => {
  expect(cleanNickname('a'.repeat(16))).toBe('a'.repeat(16));
  expect(cleanNickname('a'.repeat(17))).toBeNull();
  expect(cleanNickname('An')).toBe('An');
});

test('letters that join into one character cannot make a name huge', () => {
  expect(cleanNickname('\u0915\u094D'.repeat(200) + '\u0915')).toBeNull();
});

test('a name needs a letter or digit, and marks cannot pile up', () => {
  expect(cleanNickname('._-')).toBeNull();
  expect(cleanNickname('\u0301\u0301\u0301')).toBeNull();
  const piled = cleanNickname(`An${'\u0335'.repeat(500)}h`)!;
  expect(piled.length).toBeLessThan(8);
});

test('random names are always valid', () => {
  const names = new Set(Array.from({ length: 500 }, () => randomNickname(Math.random)));
  for (const name of names) expect(cleanNickname(name)).toBe(name);
  expect(names.size).toBeGreaterThan(200);
  for (const edge of [0, 0.999999, 1]) expect(cleanNickname(randomNickname(() => edge))).not.toBeNull();
});
