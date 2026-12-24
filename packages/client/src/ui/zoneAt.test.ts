import { CAMPUS } from '@racket/shared';
import { expect, test } from 'vitest';
import { zoneAt } from './zoneAt.ts';

const pickleball = CAMPUS.zones.find((z) => z.id === 'pickleball')!;

test.each(CAMPUS.zones)('standing in the ring of $id', (zone) => {
  expect(zoneAt(zone.x, zone.z, null)).toBe(zone);
});

test('there is no zone at the spawn point', () => {
  expect(zoneAt(CAMPUS.spawn.x, CAMPUS.spawn.z, null)).toBeNull();
});

test('a zone is entered at its ring but left a little further out', () => {
  const edge = pickleball.z + pickleball.radius;
  expect(zoneAt(pickleball.x, edge + 0.2, null)).toBeNull();
  expect(zoneAt(pickleball.x, edge + 0.2, pickleball)).toBe(pickleball);
  expect(zoneAt(pickleball.x, edge + 0.5, pickleball)).toBeNull();
});
