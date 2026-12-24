/** Character codes store places in these lists: only ever add at the end. */
export const HAIR_STYLES = ['spiky', 'bob', 'bun', 'ponytail', 'cap', 'conical-hat'] as const;
export const EXPRESSIONS = ['happy', 'wink', 'cool', 'determined', 'sleepy'] as const;
export const SHIRT_COLORS = ['green', 'sky', 'pink', 'amber', 'red', 'lilac', 'navy', 'white'] as const;
export const HAIR_COLORS = ['black', 'brown', 'chestnut', 'blonde', 'rose'] as const;

export type HairStyle = (typeof HAIR_STYLES)[number];
export type Expression = (typeof EXPRESSIONS)[number];
export type ShirtColor = (typeof SHIRT_COLORS)[number];
export type HairColor = (typeof HAIR_COLORS)[number];

/** What a character looks like. Only names from the lists above, never colours or sizes, so nobody can send odd values. */
export interface Look {
  readonly hair: HairStyle;
  readonly expression: Expression;
  readonly shirt: ShirtColor;
  readonly hairColor: HairColor;
}

export const DEFAULT_LOOK: Look = { hair: 'spiky', expression: 'happy', shirt: 'green', hairColor: 'chestnut' };

/** Reads a look from anywhere. Whatever is unknown or missing becomes the default. Never throws. */
export function parseLook(value: unknown): Look {
  const pick = <T extends string>(field: keyof Look, allowed: readonly T[], fallback: T): T => {
    try {
      if (typeof value !== 'object' || value === null || !Object.hasOwn(value, field)) return fallback;
      const wanted = (value as Record<string, unknown>)[field];
      return allowed.find((a) => a === wanted) ?? fallback;
    } catch {
      return fallback;
    }
  };
  return {
    hair: pick('hair', HAIR_STYLES, DEFAULT_LOOK.hair),
    expression: pick('expression', EXPRESSIONS, DEFAULT_LOOK.expression),
    shirt: pick('shirt', SHIRT_COLORS, DEFAULT_LOOK.shirt),
    hairColor: pick('hairColor', HAIR_COLORS, DEFAULT_LOOK.hairColor),
  };
}

/** `random` gives numbers from 0 up to 1, like Math.random. */
export function choose<T>(list: readonly T[], random: () => number): T {
  return list[Math.min(list.length - 1, Math.max(0, Math.floor(random() * list.length)))]!;
}

export function randomLook(random: () => number): Look {
  return {
    hair: choose(HAIR_STYLES, random),
    expression: choose(EXPRESSIONS, random),
    shirt: choose(SHIRT_COLORS, random),
    hairColor: choose(HAIR_COLORS, random),
  };
}
