import { choose } from './look.ts';

export const NICKNAME_MIN = 2;
export const NICKNAME_MAX = 16;

const characters = new Intl.Segmenter('vi', { granularity: 'grapheme' });

/** How many characters people see: "ẵ" is one, however it was typed. */
export const nicknameLength = (text: string): number => [...characters.segment(text)].length;

/** The name as it may be shown to others, or null if nothing usable is left. */
export function cleanNickname(text: string): string | null {
  const name = text
    .normalize('NFC')
    .replace(/\s+/gu, ' ')
    .replace(/\p{Default_Ignorable_Code_Point}/gu, '') // joiners and fillers that nobody can see
    .replace(/[^\p{L}\p{M}\p{Nd} ._-]/gu, '')
    .replace(/(?<![\p{L}\p{M}\p{Nd}])\p{M}+/gu, '')
    .replace(/(\p{M}{2})\p{M}+/gu, '$1')
    .replace(/ +/g, ' ')
    .trim()
    .normalize('NFC');
  const length = nicknameLength(name);
  return length >= NICKNAME_MIN && length <= NICKNAME_MAX && /[\p{L}\p{Nd}]/u.test(name) ? name : null;
}

const ANIMALS = ['Cáo', 'Mèo', 'Gấu', 'Thỏ', 'Sóc', 'Voọc', 'Rùa', 'Cua', 'Nghé', 'Vịt', 'Hổ', 'Rồng'] as const;
const MOODS = ['Vui', 'Nhanh', 'Khéo', 'Lì', 'Láu', 'Ngầu', 'Tí Hon', 'Siêu Tốc'] as const;

/** A friendly name such as "Cáo Vui 27". */
export function randomNickname(random: () => number): string {
  const number = 10 + Math.min(89, Math.max(0, Math.floor(random() * 90)));
  return `${choose(ANIMALS, random)} ${choose(MOODS, random)} ${number}`.normalize('NFC');
}
