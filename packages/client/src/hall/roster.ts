import type { BotLevel, Look, MatchConfig, Mode, Save, Seat } from '@racket/shared';
import { vi } from '../i18n/vi.ts';

export interface Choice {
  readonly mode: Mode;
  readonly level: BotLevel;
}

/** Bots always look the same, so that players get to know them. In the order of their names. */
const LOOKS: Record<BotLevel, readonly [Look, Look, Look]> = {
  easy: [
    { hair: 'bob', expression: 'sleepy', shirt: 'amber', hairColor: 'brown' },
    { hair: 'bun', expression: 'happy', shirt: 'amber', hairColor: 'blonde' },
    { hair: 'cap', expression: 'happy', shirt: 'green', hairColor: 'chestnut' },
  ],
  medium: [
    { hair: 'cap', expression: 'wink', shirt: 'lilac', hairColor: 'black' },
    { hair: 'ponytail', expression: 'cool', shirt: 'lilac', hairColor: 'rose' },
    { hair: 'spiky', expression: 'wink', shirt: 'sky', hairColor: 'brown' },
  ],
  hard: [
    { hair: 'spiky', expression: 'determined', shirt: 'navy', hairColor: 'black' },
    { hair: 'bun', expression: 'determined', shirt: 'navy', hairColor: 'chestnut' },
    { hair: 'ponytail', expression: 'cool', shirt: 'red', hairColor: 'black' },
  ],
};

const newSeed = () => crypto.getRandomValues(new Int32Array(1))[0]!;
const person = ({ nickname: name, look }: Save): Seat => ({ side: 0, player: 0, name, look, control: 'human' });

export const practiceOf = (save: Save, practice: true | 'still' = true): MatchConfig => ({ mode: 'singles', practice, seed: newSeed(), seats: [person(save)] });

export function matchOf(save: Save, { mode, level }: Choice): MatchConfig {
  const bot = (side: 0 | 1, player: 0 | 1, who: 0 | 1 | 2): Seat => ({ side, player, name: vi.bots[level][who], look: LOOKS[level][who], control: level });
  const seats = mode === 'singles' ? [person(save), bot(1, 0, 0)] : [person(save), bot(0, 1, 2), bot(1, 0, 0), bot(1, 1, 1)];
  return { mode, seed: newSeed(), seats };
}
