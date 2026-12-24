import { expect, test } from 'vitest';
import { abilityWith, buySnack, NO_SNACKS, parseSnacks, passTime } from './snacks.ts';

test('exact coins buy a snack, one coin less does not', () => {
  expect(buySnack({ coins: 150, snacks: NO_SNACKS }, 'fishball')).toEqual({ coins: 0, snacks: { fishball: 120, drinks: 0 } });
  expect(buySnack({ coins: 149, snacks: NO_SNACKS }, 'fishball')).toBe('poor');
  expect(buySnack({ coins: 120, snacks: NO_SNACKS }, 'drinks')).toEqual({ coins: 0, snacks: { fishball: 0, drinks: 120 } });
  expect(buySnack({ coins: 119, snacks: NO_SNACKS }, 'drinks')).toBe('poor');
});

test('eating again sets the time back and keeps the other snack', () => {
  expect(buySnack({ coins: 400, snacks: { fishball: 30, drinks: 50 } }, 'fishball')).toEqual({ coins: 250, snacks: { fishball: 120, drinks: 50 } });
});

test('effects add up and end', () => {
  const both = abilityWith({ fishball: 1, drinks: 1 });
  expect(both.runSpeed).toBeCloseTo(12.42, 2);
  expect(both.jumpSpeed / abilityWith(NO_SNACKS).jumpSpeed).toBeCloseTo(1.25, 6);
  const later = passTime({ fishball: 0.5, drinks: 3 }, 1);
  expect(later).toEqual({ fishball: 0, drinks: 2 });
  expect(abilityWith(later).runSpeed).toBe(9.2);
  expect(passTime(NO_SNACKS, 1)).toBe(NO_SNACKS);
});

test('damaged times are repaired', () => {
  expect(parseSnacks(undefined)).toEqual(NO_SNACKS);
  expect(parseSnacks({ fishball: 9999, drinks: -4 })).toEqual({ fishball: 120, drinks: 0 });
  expect(parseSnacks({ fishball: NaN, drinks: '80' })).toEqual(NO_SNACKS);
  expect(parseSnacks({ fishball: 12.5 })).toEqual({ fishball: 12.5, drinks: 0 });
});
