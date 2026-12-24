import { CAMPUS, type Look } from '@racket/shared';
import { Group, type Object3D, type PerspectiveCamera } from 'three';
import type { Quality } from '../engine/quality.ts';
import { vi } from '../i18n/vi.ts';
import { buildArenas } from './arenas.ts';
import { type Chibi, type ChibiMotion, createChibi } from './chibi/index.ts';
import { buildDragonBridge } from './dragonBridge.ts';
import { buildFence } from './fence.ts';
import { buildFountain } from './fountain.ts';
import { buildGround } from './ground.ts';
import { buildLamps } from './lamps.ts';
import { createNameTag, type NameTag } from './nameTag.ts';
import { buildPlants } from './plants.ts';
import { buildProps } from './props.ts';
import { buildRiver } from './river.ts';
import { buildSkyline } from './skyline.ts';
import { buildStalls } from './stalls.ts';
import { type Animate, onDetail } from './stage.ts';
import { buildStreets } from './streets.ts';
import { buildSunWheel } from './sunWheel.ts';
import { buildTraffic } from './traffic.ts';
import { buildZoneRings } from './zoneRings.ts';

const LOBBY_LOOKS: Record<(typeof CAMPUS.npcs)[number]['id'], Look> = {
  'minh-hoang': { hair: 'spiky', expression: 'determined', shirt: 'sky', hairColor: 'black' },
  'thao-vy': { hair: 'bun', expression: 'wink', shirt: 'pink', hairColor: 'brown' },
  'huu-phuoc': { hair: 'bob', expression: 'happy', shirt: 'amber', hairColor: 'black' },
};
const SELLER_LOOKS: Record<(typeof CAMPUS.stalls)[number]['id'], Look> = {
  fishball: { hair: 'cap', expression: 'happy', shirt: 'white', hairColor: 'black' },
  drinks: { hair: 'conical-hat', expression: 'happy', shirt: 'lilac', hairColor: 'black' },
};
const STANDING: ChibiMotion = { speed: 0, height: 0, verticalSpeed: 0, grounded: true, turning: 0 };
/** People look up when the player comes this close. */
const NOTICE_DISTANCE = 6.5;

export interface Person {
  readonly id: string;
  readonly chibi: Chibi;
  readonly tag: NameTag;
  readonly x: number;
  readonly z: number;
  readonly facing: number;
}

export interface Campus {
  readonly group: Group;
  /** Tells the river which camera looks at it. */
  watch(camera: PerspectiveCamera): void;
  /** Width of the picture in the river, or 0 for none. */
  setMirror(width: number): void;
  /** Fetches the models that are not needed to start. Never fails; simple shapes stay instead. */
  loadModels(): Promise<void>;
  readonly people: readonly Person[];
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

  const people: Person[] = [];
  const place = (id: string, name: string, look: Look, x: number, z: number, facing: number) => {
    const chibi = createChibi(look);
    const tag = createNameTag(name, 'npc');
    chibi.group.add(tag.sprite);
    chibi.group.position.set(x, 0, z);
    chibi.group.rotation.y = facing;
    group.add(chibi.group);
    people.push({ id, chibi, tag, x, z, facing });
  };
  // Lobby players face the way into the plaza; sellers stand behind their carts.
  for (const n of CAMPUS.npcs) place(n.id, n.name, LOBBY_LOOKS[n.id], n.x, n.z, Math.atan2(CAMPUS.spawn.x - n.x, CAMPUS.spawn.z - n.z));
  for (const s of CAMPUS.stalls) place(s.id, vi.sellers[s.id], SELLER_LOOKS[s.id], s.x, s.z - 1.4, 0);

  // When the world is plain, only the player casts a shadow.
  const casting: Object3D[] = [];
  group.traverse((o) => void (o.castShadow && casting.push(o)));
  onDetail('plain', (on) => {
    for (const o of casting) o.castShadow = !on;
    for (const { chibi } of people) chibi.setPlain(on);
  });

  return {
    group,
    setMirror: river.setMirror,
    watch: river.watch,
    loadModels: traffic.loadModels,
    people,
    animate(time, dt, player) {
      for (const animate of moving) animate(time, dt);
      for (const { chibi, x, z, facing } of people) {
        chibi.update(STANDING, dt);
        const dx = player.x - x;
        const dz = player.z - z;
        let turn = Math.atan2(dx, dz) - facing;
        turn = Math.atan2(Math.sin(turn), Math.cos(turn));
        chibi.lookTowards(Math.hypot(dx, dz) < NOTICE_DISTANCE && Math.abs(turn) < 1.9 ? Math.max(-1, Math.min(1, turn)) : 0);
      }
    },
  };
}
