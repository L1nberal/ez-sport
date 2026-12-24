import { CAMPUS } from '@racket/shared';
import { expect, test } from 'vitest';
import { MAP_METRES, mapToWorld, worldToMap } from './mapView.ts';

const { minX, maxX, minZ, maxZ } = CAMPUS.bounds;
const PLACES = {
  'north-west': { x: minX, z: minZ },
  'north-east': { x: maxX, z: minZ },
  'south-west': { x: minX, z: maxZ },
  'south-east': { x: maxX, z: maxZ },
  centre: { x: 0, z: 0 },
  spawn: CAMPUS.spawn,
};

test.each(Object.entries(PLACES))('%s survives the way to the map and back', (_, place) => {
  for (const width of [124, 188, 501.5]) {
    const point = worldToMap(place, width);
    const back = mapToWorld(point, width);
    expect(back.x).toBeCloseTo(place.x, 9);
    expect(back.z).toBeCloseTo(place.z, 9);
    expect(point.x).toBeGreaterThan(0);
    expect(point.x).toBeLessThan(width);
    expect(point.y).toBeGreaterThan(0);
    expect(point.y).toBeLessThan((width * MAP_METRES.height) / MAP_METRES.width);
  }
});

test('north is up, east is right, and both axes have the same scale', () => {
  const centre = worldToMap({ x: 0, z: 0 }, 200);
  const east = worldToMap({ x: 10, z: 0 }, 200);
  const north = worldToMap({ x: 0, z: -10 }, 200);
  expect(east.x - centre.x).toBeGreaterThan(0);
  expect(centre.y - north.y).toBeCloseTo(east.x - centre.x, 9);
});
