import { EXPRESSIONS, HAIR_COLORS, HAIR_STYLES, type Look, parseLook, SHIRT_COLORS } from './look.ts';
import { cleanNickname } from './nickname.ts';
import { cleanCoins, COINS_MAX, type Save } from './save.ts';
import { fromUtf8, utf8 } from './utf8.ts';

/**
 * A character as text, to carry it to another browser: "RC1." and then, in base64url,
 * coins (3 bytes), look (4 bytes, places in the lists), nickname, and a checksum (4 bytes).
 */
const PREFIX = 'RC1.';
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
/** No real code is longer; text that is much longer is not even looked at. */
const LONGEST = 160;
const LONGEST_PASTE = 4000;

export interface Decoded {
  readonly nickname: string;
  readonly look: Look;
  readonly coins: number;
}

function checksum(bytes: readonly number[]): number[] {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  crc = ~crc;
  return [crc >>> 24, (crc >>> 16) & 255, (crc >>> 8) & 255, crc & 255];
}

function toText(bytes: readonly number[]): string {
  let text = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const [a, b, c] = [bytes[i]!, bytes[i + 1], bytes[i + 2]];
    text += LETTERS[a >> 2]! + LETTERS[((a & 3) << 4) | ((b ?? 0) >> 4)]!;
    if (b !== undefined) text += LETTERS[((b & 15) << 2) | ((c ?? 0) >> 6)]!;
    if (c !== undefined) text += LETTERS[c & 63]!;
  }
  return text;
}
function toBytes(text: string): number[] | null {
  const bytes: number[] = [];
  let bits = 0;
  let held = 0;
  for (const letter of text) {
    const value = LETTERS.indexOf(letter);
    if (value < 0) return null;
    held = ((held << 6) | value) & 0xffff;
    bits += 6;
    if (bits < 8) continue;
    bits -= 8;
    bytes.push((held >> bits) & 255);
  }
  // Spare bits in the last letter could hide a changed letter.
  return toText(bytes) === text ? bytes : null;
}

export function encodeSave({ nickname, look, coins }: Pick<Save, 'nickname' | 'look' | 'coins'>): string {
  const whole = cleanCoins(coins);
  const { hair, expression, shirt, hairColor } = look;
  const bytes = [
    whole >> 16,
    (whole >> 8) & 255,
    whole & 255,
    HAIR_STYLES.indexOf(hair),
    EXPRESSIONS.indexOf(expression),
    SHIRT_COLORS.indexOf(shirt),
    HAIR_COLORS.indexOf(hairColor),
    ...utf8(nickname),
  ].map((b) => b & 255);
  return PREFIX + toText([...bytes, ...checksum(bytes)]);
}

/** Reads a code from anywhere, ignoring spaces and line breaks. Never throws. */
export function decodeSave(text: string): Decoded | 'invalid' | 'newer' {
  if (text.length > LONGEST_PASTE) return 'invalid';
  const code = text.replace(/\s+/g, '');
  const version = /^RC([1-9]\d{0,3})\./.exec(code)?.[1];
  if (!version) return 'invalid';
  if (version !== '1') return 'newer';
  if (code.length > LONGEST) return 'invalid';
  const all = toBytes(code.slice(PREFIX.length));
  if (!all || all.length < 12) return 'invalid';
  const bytes = all.slice(0, -4);
  if (checksum(bytes).some((b, i) => b !== all[bytes.length + i])) return 'invalid';
  const [c1, c2, c3, hair, expression, shirt, hairColor, ...name] = bytes as [number, number, number, number, number, number, number, ...number[]];
  const coins = (c1 << 16) | (c2 << 8) | c3;
  const nickname = cleanNickname(fromUtf8(name) ?? '');
  if (coins > COINS_MAX || !nickname) return 'invalid';
  return {
    nickname,
    look: parseLook({ hair: HAIR_STYLES[hair], expression: EXPRESSIONS[expression], shirt: SHIRT_COLORS[shirt], hairColor: HAIR_COLORS[hairColor] }),
    coins,
  };
}
