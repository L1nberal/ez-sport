import { BACKDROP } from '@racket/shared';

export type VehicleKind = 'taxi' | 'sedan' | 'suv' | 'van' | 'hatchback' | 'bike-helmet' | 'bike-hat' | 'bike-box' | 'river-boat' | 'ferry' | 'dragon-boat';

export interface Vehicle {
  readonly kind: VehicleKind;
  readonly lane: string;
  /** Middle of the lane, and how far this vehicle keeps to the right of it. */
  readonly z: number;
  readonly aside: number;
  /** Metres a second. Positive drives east. */
  readonly speed: number;
  readonly start: number;
  /** Slowly falls back and catches up, so the row never looks like a train. */
  readonly drift: number;
}

/** Vehicles leave at one end and come back at the other, deep in the haze. */
export const TRAFFIC_END = 130;
const LOOP = TRAFFIC_END * 2;

type Entry = readonly [kind: VehicleKind, start: number];
function lane(name: string, z: number, speed: number, entries: readonly Entry[]): Vehicle[] {
  return entries.map(([kind, start], i) => ({
    kind,
    lane: name,
    z,
    aside: kind.startsWith('bike') ? Math.sign(speed) * 0.9 : 0,
    speed,
    start,
    drift: i * 1.9,
  }));
}

const [north, south] = BACKDROP.roads;
/** Seen in the direction of travel, everyone drives on the right. */
const RIGHT = 2.3;

export const VEHICLES: readonly Vehicle[] = [
  ...lane('north-east', north.z + RIGHT, 9, [['taxi', 0], ['bike-hat', 34], ['bike-helmet', 52], ['suv', 120], ['hatchback', 182]]),
  ...lane('north-west', north.z - RIGHT, -11, [['van', 14], ['bike-box', 60], ['sedan', 110], ['bike-helmet', 196]]),
  ...lane('south-east', south.z + RIGHT, 10, [['sedan', 20], ['bike-helmet', 74], ['bike-box', 94], ['taxi', 160]]),
  ...lane('south-west', south.z - RIGHT, -8, [['hatchback', 8], ['bike-hat', 56], ['suv', 104], ['bike-helmet', 150], ['van', 206]]),
];

export const BOATS: readonly Vehicle[] = [
  ...lane('river-east', -62, 3.4, [['dragon-boat', 118], ['ferry', 236]]),
  ...lane('river-west', -72.5, -2.8, [['river-boat', 40], ['river-boat', 168]]),
];

/** Where a vehicle is at a moment. Depends on nothing but time, so everyone can see the same traffic. */
export function trafficPosition(vehicle: Vehicle, time: number): { x: number; z: number; facing: number } {
  const wander = 3.5 * Math.sin(time * 0.11 + vehicle.drift);
  const along = (((vehicle.start + vehicle.speed * time + wander) % LOOP) + LOOP) % LOOP;
  return { x: along - TRAFFIC_END, z: vehicle.z + vehicle.aside, facing: vehicle.speed > 0 ? Math.PI / 2 : -Math.PI / 2 };
}
