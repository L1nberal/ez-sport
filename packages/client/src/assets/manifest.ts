/** Licences we accept for art made by others. */
export const LICENCES = ['CC0-1.0', 'CC-BY-4.0'] as const;

export interface AssetRecord {
  readonly id: string;
  /** Name in public/models. */
  readonly file: string;
  readonly title: string;
  readonly author: string;
  readonly licence: (typeof LICENCES)[number];
  /** Where it comes from, without a scheme. */
  readonly source: string;
  /** Day of the download. */
  readonly retrieved: string;
}

const CARS = { author: 'Kenney', licence: 'CC0-1.0', source: 'kenney.nl/assets/car-kit', retrieved: '2026-12-24' } as const;
const BOATS = { ...CARS, source: 'kenney.nl/assets/watercraft-kit' } as const;

/** Every 3D model made by others. The credits screen shows this list, and nothing else can be loaded. */
export const ASSETS = [
  { id: 'taxi', file: 'taxi.glb', title: 'Car Kit: Taxi', ...CARS },
  { id: 'sedan', file: 'sedan.glb', title: 'Car Kit: Sedan', ...CARS },
  { id: 'suv', file: 'suv.glb', title: 'Car Kit: SUV', ...CARS },
  { id: 'van', file: 'van.glb', title: 'Car Kit: Van', ...CARS },
  { id: 'hatchback', file: 'hatchback.glb', title: 'Car Kit: Hatchback Sports', ...CARS },
  { id: 'river-boat', file: 'river-boat.glb', title: 'Watercraft Kit: Boat House B', ...BOATS },
  { id: 'ferry', file: 'ferry.glb', title: 'Watercraft Kit: Boat Tug A', ...BOATS },
] as const satisfies readonly AssetRecord[];

export type AssetId = (typeof ASSETS)[number]['id'];
