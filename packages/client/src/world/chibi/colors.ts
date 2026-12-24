import type { HairColor, ShirtColor } from '@racket/shared';
import { PALETTE } from '../palette.ts';

/** Shorts and the colour of the shoes' soles follow from the shirt. */
export const SHIRTS: Readonly<Record<ShirtColor, { readonly shirt: number; readonly trim: number; readonly shorts: number }>> = {
  green: { shirt: PALETTE.badminton, trim: 0xffffff, shorts: 0x2c3e63 },
  sky: { shirt: 0x2aa9e0, trim: 0xffffff, shorts: 0x27406b },
  pink: { shirt: 0xff7aa8, trim: 0xffffff, shorts: 0xf7eef2 },
  amber: { shirt: 0xffb02e, trim: 0xffffff, shorts: 0x3b4a63 },
  red: { shirt: 0xe8413c, trim: 0xffd84d, shorts: 0x2f3442 },
  lilac: { shirt: 0xb48be0, trim: 0xffffff, shorts: 0x3a3350 },
  navy: { shirt: 0x34508f, trim: 0xffb02e, shorts: 0xe9dcc0 },
  white: { shirt: 0xf6f8fa, trim: 0xf2476a, shorts: 0x4a5670 },
};

/** Eye colour follows from hair colour. */
export const HAIRS: Readonly<Record<HairColor, { readonly hair: number; readonly eyes: string }>> = {
  black: { hair: 0x2c2833, eyes: '#4a78c8' },
  brown: { hair: 0x5f3829, eyes: '#a4562a' },
  chestnut: { hair: 0x8f4a2c, eyes: '#22a884' },
  blonde: { hair: 0xe6ac4a, eyes: '#3c8f5a' },
  rose: { hair: 0xe07a98, eyes: '#8a5cc4' },
};
