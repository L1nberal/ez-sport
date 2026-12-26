import {
  CAMPUS,
  type ChannelCount,
  isOffensive,
  type Look,
  type Moved,
  packSteps,
  type Person,
  type Pose,
  randomNickname,
  type ServerMessage,
  SNACKS,
  type Step,
  STEP_CLOCK,
  writeMessage,
} from '@racket/shared';

/** Updates of positions, in milliseconds. */
export const TICK_MS = 100;
/** Somebody who has just had fish balls, with a reserve for uneven clocks and networks. */
const TOP_SPEED = CAMPUS.player.runSpeed * SNACKS.fishball.run * 1.25;
/** Distance that is saved up while nothing arrives, in seconds of running. */
const SAVED_SECONDS = 1;
/** A jump with trà tắc rises 3.1 m. */
const TOP_HEIGHT = 4;
const CHANGE_MS = 500;
const ONLINE_MS = 1000;
/** The number of players is told this often in any case, so that silence means a lost line. */
const HEARTBEAT_MS = 5000;
const LAST_ID = 65535;
/** Right after the start people come back from before it, and may open their old channel again. */
const RETURN_MS = 15_000;
const RETURN_CHANNELS = 20;

/** Who somebody says they are. A name is null if it cannot be one. */
export interface Visitor {
  readonly name: string | null;
  readonly look: Look;
  readonly pose: Pose;
  /** False while somewhere else, such as in a match. */
  readonly here: boolean;
}

interface Member {
  readonly id: number;
  name: string;
  look: Look;
  channel: number;
  here: boolean;
  /** Where others see this person, and where the person says to be. */
  shown: Pose;
  wanted: Step;
  /** When others were first told about `wanted`. */
  passedAt: number;
  /** Metres that may be covered at once. */
  reach: number;
  moved: boolean;
  /** Still on the way to where the person said to be a while ago. */
  late: boolean;
  /** The last change of name and look that has not been told yet. */
  change: { readonly name: string | null; readonly look: Look } | null;
  changedAt: number;
}

export interface CampusOptions {
  readonly size: number;
  /** Gives a number from 0 up to 1. */
  readonly random: () => number;
  /** Milliseconds from any start. */
  readonly now: () => number;
  /** Hands a message to one person. Text or positions. */
  readonly send: (id: number, data: string | Uint8Array) => void;
}

export interface Campus {
  readonly online: number;
  /** Lets somebody in, to the wanted channel if there is room, and gives their id. */
  enter(visitor: Visitor, wanted?: number | null): number;
  leave(id: number): void;
  move(id: number, step: Step): void;
  change(id: number, name: string | null, look: Look): void;
  /** Out of sight, for example in a match. The place in the channel is kept. */
  away(id: number): void;
  back(id: number, pose: Pose): void;
  /** To another channel. If it is full the person stays. */
  go(id: number, channel: number): void;
  /** Tells everybody what is new. To be called every `TICK_MS`. */
  tick(): void;
}

const { minX, maxX, minZ, maxZ } = CAMPUS.bounds;
const between = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
function inside(pose: Pose): Pose {
  return {
    x: between(pose.x, minX, maxX),
    z: between(pose.z, minZ, maxZ),
    y: pose.grounded ? 0 : between(pose.y, 0, TOP_HEIGHT),
    facing: between(pose.facing, -Math.PI, Math.PI),
    grounded: pose.grounded,
  };
}

/** The people in the campus and their channels. Knows nothing about networks. */
export function createCampus({ size, random, now, send }: CampusOptions): Campus {
  const members = new Map<number, Member>();
  /** By number, counted from 1. The first one is always there. */
  const channels = new Map<number, Set<Member>>([[1, new Set()]]);
  let lastId = 0;
  const born = now();
  let last = born;
  let news = false;
  let toldAt = -Infinity;

  const tell = (member: Member, message: ServerMessage) => send(member.id, writeMessage(message));
  /** To everybody in the channel who is in the campus. */
  const tellOthers = (member: Member, message: ServerMessage) => {
    const text = writeMessage(message);
    for (const other of channels.get(member.channel) ?? []) if (other !== member && other.here) send(other.id, text);
  };
  const described = ({ id, name, look, shown }: Member): Person => ({ id, name, look, pose: shown });
  const online = (): string => {
    const counts = [...channels].map(([number, people]): ChannelCount => [number, people.size]).sort((a, b) => a[0] - b[0]);
    return writeMessage({ t: 'online', total: members.size, size, channels: counts });
  };

  const nextId = () => {
    do lastId = lastId >= LAST_ID ? 1 : lastId + 1;
    while (members.has(lastId));
    return lastId;
  };
  const hasRoom = (channel: number) => (channels.get(channel)?.size ?? size) < size;
  /** The fullest one with room, so that people meet; or a new one. */
  const pick = (): number => {
    let best: number | null = null;
    for (const [number, people] of channels) {
      if (people.size < size && (best === null || people.size > channels.get(best)!.size)) best = number;
    }
    if (best !== null) return best;
    let number = 1;
    while (channels.has(number)) number++;
    channels.set(number, new Set());
    return number;
  };
  const settle = (member: Member, channel: number) => {
    member.channel = channel;
    channels.get(channel)!.add(member);
    news = true;
  };
  const unsettle = (member: Member) => {
    if (member.here) tellOthers(member, { t: 'leave', id: member.id });
    const people = channels.get(member.channel)!;
    people.delete(member);
    if (people.size === 0 && member.channel !== 1) channels.delete(member.channel);
    news = true;
  };
  /** Shows a person to the others, and the others to the person. */
  const appear = (member: Member) => {
    const people = [...channels.get(member.channel)!].filter((other) => other !== member && other.here).map(described);
    tell(member, { t: 'welcome', id: member.id, name: member.name, channel: member.channel, people });
    if (member.here) tellOthers(member, { t: 'join', person: described(member) });
  };
  const put = (member: Member, pose: Pose) => {
    member.shown = inside(pose);
    member.wanted = { pose: member.shown, time: 0, rest: true };
    member.reach = 0;
    member.moved = false;
  };
  const usable = (name: string | null): name is string => name !== null && !isOffensive(name);

  const applyChange = (member: Member, at: number) => {
    if (!member.change || at - member.changedAt < CHANGE_MS) return;
    const { name, look } = member.change;
    member.change = null;
    member.changedAt = at;
    if (usable(name)) member.name = name;
    member.look = look;
    const message = { t: 'me', id: member.id, name: member.name, look } as const;
    tell(member, message);
    if (member.here) tellOthers(member, message);
  };

  /** Goes towards where the person says to be, but not faster than anybody can run. */
  const follow = (member: Member, seconds: number) => {
    member.reach = Math.min(TOP_SPEED * SAVED_SECONDS, member.reach + TOP_SPEED * seconds);
    const { shown } = member;
    const wanted = member.wanted.pose;
    if (shown === wanted) return;
    const dx = wanted.x - shown.x;
    const dz = wanted.z - shown.z;
    const distance = Math.hypot(dx, dz);
    if (distance <= member.reach) {
      member.shown = wanted;
      member.reach -= distance;
    } else {
      const share = member.reach / distance;
      member.shown = { ...wanted, x: shown.x + dx * share, z: shown.z + dz * share };
      member.reach = 0;
    }
    member.moved = true;
  };

  /** Time goes on for somebody who is held back, so that others see an even run. */
  const stepOf = (member: Member, at: number): Moved => {
    const { id, shown, wanted } = member;
    if (!member.late) member.passedAt = at;
    const time = (wanted.time + at - member.passedAt) % STEP_CLOCK;
    member.late = shown !== wanted.pose;
    return { id, pose: shown, time, rest: wanted.rest && !member.late };
  };

  return {
    get online() {
      return members.size;
    },
    enter({ name, look, pose, here }, wanted = null) {
      const member: Member = {
        id: nextId(),
        name: usable(name) ? name : randomNickname(random),
        look,
        channel: 0,
        here,
        shown: pose,
        wanted: { pose, time: 0, rest: true },
        passedAt: 0,
        reach: 0,
        moved: false,
        late: false,
        change: null,
        changedAt: -Infinity,
      };
      put(member, pose);
      members.set(member.id, member);
      if (wanted !== null && wanted <= RETURN_CHANNELS && !channels.has(wanted) && now() - born < RETURN_MS) channels.set(wanted, new Set());
      settle(member, wanted !== null && hasRoom(wanted) ? wanted : pick());
      appear(member);
      send(member.id, online());
      return member.id;
    },
    leave(id) {
      const member = members.get(id);
      if (!member) return;
      members.delete(id);
      unsettle(member);
    },
    move(id, step) {
      const member = members.get(id);
      if (!member?.here) return;
      member.wanted = { ...step, pose: inside(step.pose) };
      member.late = false;
    },
    change(id, name, look) {
      const member = members.get(id);
      if (member) member.change = { name, look };
    },
    away(id) {
      const member = members.get(id);
      if (!member?.here) return;
      member.here = false;
      tellOthers(member, { t: 'leave', id });
    },
    back(id, pose) {
      const member = members.get(id);
      if (!member || member.here) return;
      put(member, pose);
      member.here = true;
      appear(member);
    },
    go(id, channel) {
      const member = members.get(id);
      if (!member || member.channel === channel) return;
      if (!hasRoom(channel)) {
        tell(member, { t: 'refused', why: 'full' });
        send(id, online());
        return;
      }
      unsettle(member);
      settle(member, channel);
      appear(member);
      send(id, online());
    },
    tick() {
      const at = now();
      const seconds = Math.max(0, at - last) / 1000;
      last = at;
      for (const member of members.values()) {
        applyChange(member, at);
        if (member.here) follow(member, seconds);
      }
      for (const people of channels.values()) {
        const moved: Moved[] = [];
        for (const member of people) {
          if (member.moved && member.here) moved.push(stepOf(member, at));
          member.moved = false;
        }
        if (moved.length === 0) continue;
        const bytes = packSteps(moved);
        for (const { id, here } of people) {
          // Nobody needs to hear only about themselves.
          if (here && !(moved.length === 1 && moved[0]!.id === id)) send(id, bytes);
        }
      }
      if (at - toldAt >= (news ? ONLINE_MS : HEARTBEAT_MS)) {
        news = false;
        toldAt = at;
        const text = online();
        for (const id of members.keys()) send(id, text);
      }
    },
  };
}
