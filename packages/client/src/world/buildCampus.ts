import { CAMPUS } from '@racket/shared';
import { Group, type PerspectiveCamera } from 'three';
import type { Quality } from '../engine/quality.ts';
import { buildArenas } from './arenas.ts';
import { type Chibi, type ChibiLook, type ChibiMotion, createChibi } from './chibi.ts';
import { buildDragonBridge } from './dragonBridge.ts';
import { buildFence } from './fence.ts';
import { buildFountain } from './fountain.ts';
import { buildGround } from './ground.ts';
import { buildLamps } from './lamps.ts';
import { PALETTE } from './palette.ts';
import { buildPlants } from './plants.ts';
import { buildProps } from './props.ts';
import { buildRiver } from './river.ts';
import { buildSkyline } from './skyline.ts';
import { buildStalls } from './stalls.ts';
import type { Animate } from './stage.ts';
import { buildStreets } from './streets.ts';
import { buildSunWheel } from './sunWheel.ts';
import { buildTraffic } from './traffic.ts';
import { buildZoneRings } from './zoneRings.ts';

const LOBBY_LOOKS: Record<(typeof CAMPUS.npcs)[number]['id'], ChibiLook> = {
  'minh-hoang': { shirt: 0x2aa9e0, shorts: 0x27406b, hair: 0x3b2a26, style: 'spiky', eyes: '#3f7fd6' },
  'thao-vy': { shirt: 0xff7aa8, shorts: 0xffffff, hair: 0x6b3a2e, style: 'bun', eyes: '#a4562a' },
  'huu-phuoc': { shirt: 0xffb02e, shorts: 0x3b4a63, hair: 0x26222e, style: 'bob', eyes: '#3c8f5a' },
};
const SELLER_LOOKS: Record<(typeof CAMPUS.stalls)[number]['id'], ChibiLook> = {
  fishball: { shirt: PALETTE.white, shorts: 0x4a5670, hair: 0x2c2a33, style: 'cap', eyes: '#6b4a32' },
  drinks: { shirt: 0xb48be0, shorts: 0x3a3350, hair: 0x2b2024, style: 'conical-hat', eyes: '#6b4a32' },
};
const STANDING: ChibiMotion = { speed: 0, height: 0, verticalSpeed: 0, grounded: true, turning: 0 };
/** People look up when the player comes this close. */
const NOTICE_DISTANCE = 6.5;

export interface Campus {
  readonly group: Group;
  /** Tells the river which camera looks at it. */
  watch(camera: PerspectiveCamera): void;
  /** Fetches the models that are not needed to start. Never fails; simple shapes stay instead. */
  loadModels(): Promise<void>;
  animate(time: number, dt: number, player: { readonly x: number; readonly z: number }): void;
}

export function buildCampus(quality: Quality): Campus {
  const group = new Group();
  group.name = 'campus';
  const moving: Animate[] = [];
  for (const built of [buildFountain(), buildArenas(), buildPlants(quality), buildZoneRings(), buildDragonBridge(quality), buildSunWheel(quality)]) {
    group.add(built.group);
    moving.push(built.animate);
  }
  group.add(buildGround(), buildFence(), buildStalls(), buildLamps(quality), buildStreets(quality), buildSkyline(), buildProps());

  const traffic = buildTraffic();
  group.add(traffic.group);
  moving.push(traffic.animate);

  const river = buildRiver(quality);
  group.add(river.mesh);
  moving.push(river.animate);

  const people: { chibi: Chibi; x: number; z: number; facing: number }[] = [];
  const place = (look: ChibiLook, x: number, z: number, facing: number) => {
    const chibi = createChibi(look, false);
    chibi.group.position.set(x, 0, z);
    chibi.group.rotation.y = facing;
    group.add(chibi.group);
    people.push({ chibi, x, z, facing });
  };
  // Lobby players face the way into the plaza; sellers stand behind their carts.
  for (const n of CAMPUS.npcs) place(LOBBY_LOOKS[n.id], n.x, n.z, Math.atan2(CAMPUS.spawn.x - n.x, CAMPUS.spawn.z - n.z));
  for (const s of CAMPUS.stalls) place(SELLER_LOOKS[s.id], s.x, s.z - 1.4, 0);

  return {
    group,
    watch: river.watch,
    loadModels: traffic.loadModels,
    animate(time, dt, player) {
      for (const animate of moving) animate(time, dt);
      for (const { chibi, x, z, facing } of people) {
        chibi.update(STANDING, dt);
        const dx = player.x - x;
        const dz = player.z - z;
        let turn = Math.atan2(dx, dz) - facing;
        turn = Math.atan2(Math.sin(turn), Math.cos(turn));
        chibi.lookTowards(Math.hypot(dx, dz) < NOTICE_DISTANCE && Math.abs(turn) < 1.9 ? Math.max(-1, Math.min(1, turn)) : 0, dt);
      }
    },
  };
}
