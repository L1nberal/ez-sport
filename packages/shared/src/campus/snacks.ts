import type { Save } from '../profile/save.ts';
import { type Ability, CAMPUS_ABILITY } from '../sim/movement/movement.ts';

export type SnackId = 'fishball' | 'drinks';
export const SNACK_IDS: readonly SnackId[] = ['fishball', 'drinks'];
/** Seconds of its effect that are left, for each snack. */
export type Snacks = Readonly<Record<SnackId, number>>;

export const SNACK_SECONDS = 120;
export const NO_SNACKS: Snacks = { fishball: 0, drinks: 0 };
/** Price in coins, and how many times faster the player runs or leaves the ground. */
export const SNACKS: Readonly<Record<SnackId, { readonly price: number; readonly run: number; readonly jump: number }>> = {
  fishball: { price: 150, run: 1.35, jump: 1 },
  drinks: { price: 120, run: 1, jump: 1.25 },
};

/** What changes in the save. Eating again sets the time back to the full two minutes. */
export function buySnack(save: Pick<Save, 'coins' | 'snacks'>, id: SnackId): Pick<Save, 'coins' | 'snacks'> | 'poor' {
  const { price } = SNACKS[id];
  if (save.coins < price) return 'poor';
  return { coins: save.coins - price, snacks: { ...save.snacks, [id]: SNACK_SECONDS } };
}

/** The same object if nothing is left to run out. */
export function passTime(snacks: Snacks, seconds: number): Snacks {
  if (snacks.fishball === 0 && snacks.drinks === 0) return snacks;
  return { fishball: Math.max(0, snacks.fishball - seconds), drinks: Math.max(0, snacks.drinks - seconds) };
}

/** On the campus only: a match is the same for everybody. */
export function abilityWith(snacks: Snacks): Ability {
  let { runSpeed, jumpSpeed } = CAMPUS_ABILITY;
  for (const id of SNACK_IDS) {
    if (snacks[id] <= 0) continue;
    runSpeed *= SNACKS[id].run;
    jumpSpeed *= SNACKS[id].jump;
  }
  return { runSpeed, jumpSpeed };
}

/** Repairs saved times. */
export function parseSnacks(value: unknown): Snacks {
  const given = typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
  const time = (id: SnackId) => {
    const seconds = given[id];
    return typeof seconds === 'number' && Number.isFinite(seconds) ? Math.min(SNACK_SECONDS, Math.max(0, seconds)) : 0;
  };
  return { fishball: time('fishball'), drinks: time('drinks') };
}
