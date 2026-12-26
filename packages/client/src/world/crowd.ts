import type { Look } from '@racket/shared';
import { AdditiveBlending, Color, DynamicDrawUsage, Group, InstancedMesh, Matrix4, MeshBasicMaterial, type PerspectiveCamera, RingGeometry } from 'three';
import type { Shown } from '../net/glide.ts';
import type { Online, Other } from '../net/online.ts';
import type { MapDot } from '../ui/minimap.ts';
import { SHIRTS } from './chibi/colors.ts';
import { type Chibi, createChibi } from './chibi/index.ts';
import { createNameTag, type NameTag, type ScreenBox } from './nameTag.ts';
import { movingShadows } from './softShadow.ts';

/** Never more than this many are drawn, whatever the detail. */
const MOST = 24;
/** Whoever is drawn stays until somebody else is this much nearer. */
const LOYALTY = 3;
/** Only the nearest get all their triangles and a real shadow: this share of those who are drawn. */
const FULL = { share: 1 / 4, metres: 9, slack: 1.5 };
const CASTING = { share: 1 / 3, metres: 16 };
/** Further away than this every second frame is enough for the limbs. */
const HALF_RATE = 30;
/** Nobody stands right in front of the camera. */
const IN_THE_WAY = 1.2;
const CHEST = 1.3;
const GROW = 0.4;
const SHRINK = 0.25;
/** The steps of this many people are heard. */
const HEARD = 3;
const HEARD_METRES = 14;
const FOOTFALL = 2.03;
/** This share of those who are drawn show their name, the nearest first. */
const NAMED = 0.4;
/** Pixels between tags; more, and for this many seconds, before one comes back, so that none flickers. */
const TAG_GAP = 2;
const TAG_BACK = 10;
const TAG_WAIT = 0.6;
/** A tag may move up by this many times its height before it goes away. */
const TAG_RISE = 2.3;
const RINGS = 6;
const RING_SECONDS = 0.9;

export interface CrowdView {
  readonly camera: PerspectiveCamera;
  /** Height of the picture in CSS pixels. */
  readonly screen: number;
  readonly exposure: number;
  /** Where the player is. */
  readonly x: number;
  readonly z: number;
  /** Nobody else may be this close, in metres: for the picture in the studio. */
  readonly clear: number;
  /** The player's own tag, which stays, and those of the campus, which make room for the crowd. */
  readonly tag: NameTag;
  readonly locals: readonly NameTag[];
}

export interface Crowd {
  readonly group: Group;
  /** Everybody in the channel, also those who are not drawn. */
  readonly dots: readonly MapDot[];
  /** Ids of those who are drawn now. */
  readonly drawn: readonly number[];
  update(view: CrowdView, dt: number, now: number): void;
  setLimit(people: number): void;
  /** Simple shapes and no real shadows. */
  setPlain(on: boolean): void;
  /** Everybody is gone at once, without a farewell. */
  clear(): void;
}

export interface CrowdOptions {
  readonly online: Pick<Online, 'people'>;
  /** Nobody grows or shrinks. */
  readonly still: boolean;
  /** Somebody near sets a foot on the ground. */
  readonly onStep: (x: number, z: number, loudness: number) => void;
}

interface Actor {
  readonly chibi: Chibi;
  readonly tag: NameTag;
  other: Other;
  look: Look;
  leaving: boolean;
  /** 0 is gone, 1 is there. */
  size: number;
  full: boolean;
  walked: number;
  /** Time that the limbs have to catch up. */
  owed: number;
  /** Seconds until the name may be shown again. 0: it is shown. */
  nameless: number;
}

/** One person in the channel, this frame. */
interface Spot {
  other: Other;
  shown: Shown;
  distance: number;
  /** For sorting: less for those who are drawn already. */
  weight: number;
}

/** How far `box` has to move up to be free of all `others`, or null if that is too far. */
export function riseOver(box: ScreenBox, others: readonly ScreenBox[], gap: number): number | null {
  const most = (box.top - box.bottom) * TAG_RISE;
  let up = 0;
  for (let i = 0; i < others.length; i++) {
    const other = others[i]!;
    if (!overlap({ ...box, bottom: box.bottom + up, top: box.top + up }, other, gap)) continue;
    up = other.top + gap - box.bottom + 0.01;
    if (up > most) return null;
    i = -1;
  }
  return up;
}
const overlap = (a: ScreenBox, b: ScreenBox, gap: number) => a.left < b.right + gap && b.left < a.right + gap && a.bottom < b.top + gap && b.bottom < a.top + gap;
/** A little too big before it settles. */
const spring = (t: number) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;

/** Draws the nearest of the other players. Characters are used again for the next person, and at most one is built a frame. */
export function createCrowd({ online, still, onStep }: CrowdOptions): Crowd {
  const group = new Group();
  group.name = 'crowd';
  const patches = movingShadows(MOST * 2); // some may still be shrinking
  const rings = createRings();
  group.add(patches, rings.mesh);

  const actors = new Map<number, Actor>();
  const idle: Actor[] = [];
  let limit = MOST;
  let plain = false;
  let frame = 0;
  const spots: Spot[] = [];
  /** Those to be drawn. */
  const near: Spot[] = [];
  const dots: MapDot[] = [];
  /** Those who have had their ring of light. */
  const greeted = new WeakSet<object>();
  const matrix = new Matrix4();
  const motion = { speed: 0, height: 0, verticalSpeed: 0, grounded: true, turning: 0 };

  const rest = (id: number, actor: Actor) => {
    actors.delete(id);
    actor.chibi.group.visible = false;
    if (actors.size + idle.length < limit) idle.push(actor);
    else discard(actor);
  };
  const discard = ({ chibi, tag }: Actor) => {
    tag.dispose();
    chibi.dispose();
  };

  /** Everybody with their distance, those to be drawn first. */
  const look = (x: number, z: number, now: number) => {
    let count = 0;
    for (const other of online.people.values()) {
      const shown = other.glide.at(now);
      const spot = (spots[count] ??= { other, shown, distance: 0, weight: 0 });
      spot.other = other;
      spot.shown = shown;
      spot.distance = Math.hypot(shown.x - x, shown.z - z);
      const actor = actors.get(other.id);
      spot.weight = spot.distance - (actor && !actor.leaving ? LOYALTY : 0);
      const dot = (dots[count] ??= { x: 0, z: 0, color: 0 });
      dot.x = shown.x;
      dot.z = shown.z;
      dot.color = SHIRTS[other.look.shirt].shirt;
      count++;
    }
    spots.length = dots.length = count;
    spots.sort((a, b) => a.weight - b.weight);
  };

  const hire = (other: Other, { x, z }: Shown) => {
    let actor = idle.pop();
    if (actor) {
      // Mostly nothing is left to build if somebody else wears the same.
      actor.chibi.setPlain(true);
      if (actor.look !== other.look) actor.chibi.setLook(other.look);
      actor.tag.setText(other.name);
    } else {
      const chibi = createChibi(other.look, { patch: false, plain: true });
      const tag = createNameTag(other.name, 'other');
      chibi.group.add(tag.sprite);
      group.add(chibi.group);
      actor = { chibi, tag, other, look: other.look, leaving: false, size: 0, full: false, walked: 0, owed: 0, nameless: 0 };
    }
    Object.assign(actor, { other, look: other.look, leaving: false, size: still ? 1 : 0, full: false, walked: 0, owed: 0, nameless: 0 } satisfies Partial<Actor>);
    actor.chibi.group.visible = true;
    actors.set(other.id, actor);
    if (other.fresh && !still && !greeted.has(other.glide)) rings.light(x, z);
    greeted.add(other.glide);
  };

  /** Does the one most urgent thing that takes time. */
  const build = () => {
    for (let i = 0; i < near.length; i++) {
      const { other, shown, distance } = near[i]!;
      const actor = actors.get(other.id);
      if (!actor) return hire(other, shown);
      if (actor.look !== other.look) {
        actor.look = other.look;
        return actor.chibi.setLook(other.look);
      }
      const full = !plain && i < limit * FULL.share && distance < FULL.metres + (actor.full ? FULL.slack : 0);
      if (full !== actor.full) {
        actor.full = full;
        return actor.chibi.setPlain(!full);
      }
    }
  };

  const crowd: Crowd = {
    group,
    dots,
    get drawn() {
      return [...actors].filter(([, a]) => !a.leaving).map(([id]) => id);
    },
    update({ camera, screen, exposure, x, z, clear, tag: own, locals }, dt, now) {
      frame++;
      look(x, z, now);
      let wanted = 0;
      for (const spot of spots) if (spot.distance >= clear) near[wanted++] = spot;
      near.length = Math.min(wanted, limit);
      for (const actor of actors.values()) actor.leaving = true;
      for (const { other } of near) {
        const actor = actors.get(other.id);
        if (!actor) continue;
        actor.leaving = false;
        if (actor.other === other) continue;
        actor.other = other;
        actor.tag.setText(other.name);
      }
      build();

      let patch = 0;
      let turn = 0;
      for (const [id, actor] of actors) {
        const { chibi, tag, other } = actor;
        actor.size = still ? Number(!actor.leaving) : Math.min(1, Math.max(0, actor.size + (actor.leaving ? -dt / SHRINK : dt / GROW)));
        if (actor.size === 0 && actor.leaving) {
          rest(id, actor);
          continue;
        }
        const shown = other.glide.at(now); // also of somebody who has just left
        const distance = Math.hypot(shown.x - x, shown.z - z);
        const scale = Math.max(0.01, actor.leaving ? actor.size : spring(actor.size));
        const { position } = camera;
        chibi.group.visible = Math.hypot(shown.x - position.x, shown.y + CHEST - position.y, shown.z - position.z) > IN_THE_WAY;
        chibi.group.position.set(shown.x, 0, shown.z);
        chibi.group.rotation.y = shown.facing;
        chibi.group.scale.setScalar(scale);

        actor.owed += dt;
        if (distance < HALF_RATE || (frame + turn++) % 2 === 0) {
          motion.speed = shown.speed;
          motion.height = shown.y;
          motion.verticalSpeed = shown.verticalSpeed;
          motion.grounded = shown.grounded;
          motion.turning = shown.turning;
          chibi.update(motion, actor.owed);
          actor.owed = 0;
        }
        tag.update(camera, screen, chibi.top, distance, exposure);

        const high = Math.min(shown.y / 2.2, 1);
        if (high < 0.98) {
          const wide = scale * (1 - high * 0.45);
          patches.setMatrixAt(patch++, matrix.makeScale(wide, 1, wide).setPosition(shown.x, 0.05, shown.z));
        }
        if (shown.grounded) actor.walked += shown.speed * dt;
      }
      patches.count = patch;
      patches.visible = patch > 0;
      patches.instanceMatrix.needsUpdate = true;

      near.forEach(({ other, shown, distance }, i) => {
        const actor = actors.get(other.id);
        if (!actor) return;
        actor.chibi.setCasting(!plain && i < limit * CASTING.share && distance < CASTING.metres);
        if (actor.walked < FOOTFALL) return;
        actor.walked %= FOOTFALL;
        if (i < HEARD && distance < HEARD_METRES) onStep(shown.x, shown.z, (1 - distance / HEARD_METRES) ** 2);
      });
      untangle(own, locals, dt);
      rings.animate(dt);
    },
    setLimit(people) {
      limit = Math.min(MOST, people);
      while (idle.length > 0 && actors.size + idle.length > limit) discard(idle.pop()!);
    },
    setPlain(on) {
      plain = on;
    },
    clear() {
      for (const [id, actor] of [...actors]) rest(id, actor);
      spots.length = dots.length = 0;
      patches.count = 0;
    },
  };

  /** Where tags would lie on top of each other the farther one moves up, or goes. */
  const boxes: ScreenBox[] = [];
  const untangle = (own: NameTag, locals: readonly NameTag[], dt: number) => {
    boxes.length = 0;
    let named = 0;
    if (own.sprite.visible) boxes.push(own.box);
    for (const { other, distance } of near) {
      const actor = actors.get(other.id);
      if (!actor || distance > HALF_RATE) continue;
      const gap = actor.nameless > 0 ? TAG_BACK : TAG_GAP;
      const { box } = actor.tag;
      const up = named >= limit * NAMED ? null : riseOver(box, boxes, gap);
      actor.nameless = up === null ? TAG_WAIT : Math.max(0, actor.nameless - dt);
      actor.tag.yield(actor.nameless > 0, up ?? 0, dt);
      if (actor.nameless > 0 || up === null) continue;
      named++;
      boxes.push({ ...box, bottom: box.bottom + up, top: box.top + up });
    }
    // The others of the campus never move, and do not mind each other.
    for (const { box, yield: make } of locals) make(boxes.some((other) => overlap(box, other, 0)), 0, dt);
  };
  return crowd;
}

/** Rings of light on the ground that spread and fade. One draw call, and none while there is nothing to see. */
function createRings() {
  const mesh = new InstancedMesh(
    new RingGeometry(0.8, 1, 40).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ transparent: true, blending: AdditiveBlending, depthWrite: false }),
    RINGS,
  );
  mesh.name = 'arrivals';
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  mesh.visible = false;
  const all = Array.from({ length: RINGS }, () => ({ x: 0, z: 0, age: RING_SECONDS }));
  const light = new Color(0x7fe9c0);
  const color = new Color();
  const matrix = new Matrix4();
  all.forEach((_, i) => {
    mesh.setMatrixAt(i, matrix.makeScale(0, 0, 0));
    mesh.setColorAt(i, color.setScalar(0));
  });
  let next = 0;
  return {
    mesh,
    light(x: number, z: number) {
      Object.assign(all[next]!, { x, z, age: 0 });
      next = (next + 1) % RINGS;
      mesh.visible = true;
    },
    animate(dt: number) {
      if (!mesh.visible) return;
      let alive = false;
      all.forEach((ring, i) => {
        ring.age += dt;
        const t = Math.min(1, ring.age / RING_SECONDS);
        if (t < 1) alive = true;
        const wide = t < 1 ? 0.3 + 1.5 * (1 - (1 - t) ** 3) : 0;
        mesh.setMatrixAt(i, matrix.makeScale(wide, 1, wide).setPosition(ring.x, 0.06, ring.z));
        mesh.setColorAt(i, color.copy(light).multiplyScalar((1 - t) ** 1.5));
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
      mesh.visible = alive;
    },
  };
}
