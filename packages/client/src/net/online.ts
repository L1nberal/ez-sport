import { CAMPUS, type ChannelCount, type ClientMessage, type Look, packStep, type Person, type Pose, PROTOCOL_VERSION, readSteps, type ServerMessage, STEP_CLOCK, TICK, writeMessage } from '@racket/shared';
import type { Store } from '../profile/store.ts';
import { type Connection, type ConnectionOptions, type ConnectionState, GRACE_MS } from './connection.ts';
import { Glide } from './glide.ts';
import { BUILD } from './newVersion.ts';

/** One's own position is told this often while it changes. */
const TELL_MS = 100;
const METRES = 0.01;
const RADIANS = 0.01;
/** The clock of the steps may be this far from the real one. */
const CLOCK_MS = 100;
/** Name changes are answered within this time. */
const ANSWER_MS = 1500;
/** The server gives numbers up to 65535. */
const OWN_IDS = 65536;

export interface Other {
  /** Stays the same when the server starts again and gives other numbers. */
  readonly id: number;
  readonly name: string;
  readonly look: Look;
  readonly glide: Glide;
  /** Came while we were here, unlike those who were here before us. */
  readonly fresh: boolean;
}

export interface Online {
  readonly state: ConnectionState;
  /** Everybody else in the channel who is in the campus. */
  readonly people: ReadonlyMap<number, Other>;
  /** Players in all channels, with oneself. */
  readonly total: number;
  readonly channel: number | null;
  /** How many people are in each channel, and how many one holds. Empty without a server. */
  readonly channels: readonly ChannelCount[];
  readonly size: number;
  /** To another channel. Either `channel` changes, or `onFull` hears that there is no room. */
  go(channel: number): void;
  onFull(listener: () => void): void;
  /** Hears, once for each name, that others see another one instead. */
  onRenamed(listener: (name: string) => void): void;
  /** Hears when somebody comes, changes their name or look, or goes. */
  onArrive(listener: (other: Other) => void): void;
  onChange(listener: (other: Other) => void): void;
  onLeave(listener: (id: number) => void): void;
  /** Hears when the state or the numbers change. */
  onNews(listener: () => void): void;
  /** To be called with every step in the campus. Sends only what is worth it. */
  tell(pose: Pose): void;
  /** One is in the campus, or somewhere else such as in a match. */
  here(pose: Pose): void;
  away(): void;
  /** The page is out of sight, or back. */
  sleep(on: boolean): void;
}

/** What the campus knows about other players. Without a server that is nobody, and nothing else changes. */
export function createOnline(
  store: Store,
  connect: (events: Pick<ConnectionOptions, 'onOpen' | 'onMessage' | 'onState'>) => Connection,
  now: () => number = () => performance.now(),
): Online {
  const people = new Map<number, Other>();
  /** From the numbers of the server to ours. */
  const known = new Map<number, number>();
  let nextId = OWN_IDS;
  /** The server is starting again. Whoever has no number yet is expected back until this runs out. */
  let patience: ReturnType<typeof setTimeout> | undefined;
  /** The next welcome is the first one after that. */
  let returning = false;
  const arrive: ((other: Other) => void)[] = [];
  const change: ((other: Other) => void)[] = [];
  const leave: ((id: number) => void)[] = [];
  const news: (() => void)[] = [];
  let total = 0;
  let channel: number | null = null;
  let channels: readonly ChannelCount[] = [];
  let size = 0;
  const full: (() => void)[] = [];
  const renamed: ((name: string) => void)[] = [];
  /** One's own number and name as others see them. */
  let id = 0;
  let seenAs = '';
  let mentioned: string | null = null;
  let answer: ReturnType<typeof setTimeout> | undefined;

  let mine: Pose = { x: CAMPUS.spawn.x, y: 0, z: CAMPUS.spawn.z, facing: 0, grounded: true };
  let present = false;
  /** Time of the steps. Even, unlike the frames in which they are done. */
  let clock = now();
  let told = mine;
  let toldAt = -Infinity;
  let rested = true;
  /** The server knows us: from the greeting until the line is lost. */
  let greeted = false;

  const say = (message: ClientMessage) => {
    if (greeted) connection.send(writeMessage(message));
  };
  const forget = (pose: Pose) => {
    told = pose;
    rested = true;
  };

  const personOf = (number: number) => people.get(known.get(number) ?? -1);
  const forgetPerson = (id: number) => {
    if (people.delete(id)) for (const listener of leave) listener(id);
  };
  /** Those who have not come back since the server started again. */
  const missing = () => {
    const back = new Set(known.values());
    return [...people.values()].filter((other) => !back.has(other.id));
  };
  const add = ({ id: number, name, look, pose }: Person, fresh: boolean) => {
    remove(number);
    if (patience !== undefined) {
      const away = (other: Other) => Math.hypot(other.glide.at(now()).x - pose.x, other.glide.at(now()).z - pose.z);
      const [same] = missing()
        .filter((other) => other.name === name && sameLook(other.look, look))
        .sort((a, b) => away(a) - away(b));
      if (same) {
        known.set(number, same.id);
        same.glide.meet(pose);
        return;
      }
    }
    const other: Other = { id: people.has(number) ? nextId++ : number, name, look, glide: new Glide(pose), fresh };
    known.set(number, other.id);
    people.set(other.id, other);
    for (const listener of arrive) listener(other);
  };
  const remove = (number: number) => {
    const id = known.get(number);
    if (id === undefined) return;
    known.delete(number);
    forgetPerson(id);
  };
  const stopWaiting = () => {
    clearTimeout(patience);
    patience = undefined;
    returning = false;
  };
  const clear = () => {
    stopWaiting();
    known.clear();
    for (const id of [...people.keys()]) forgetPerson(id);
  };
  const waitForAll = () => {
    stopWaiting();
    known.clear();
    returning = true;
    patience = setTimeout(() => {
      stopWaiting();
      for (const other of missing()) forgetPerson(other.id);
    }, GRACE_MS);
  };
  const tellNews = () => {
    for (const listener of news) listener();
  };

  /** Several quick changes get several answers, so only the last one counts. */
  const checkName = (name: string) => {
    seenAs = name;
    clearTimeout(answer);
    if (name === store.save.nickname) return;
    answer = setTimeout(() => {
      const { nickname } = store.save;
      if (!greeted || seenAs === nickname || mentioned === nickname) return;
      mentioned = nickname;
      for (const listener of renamed) listener(seenAs);
    }, ANSWER_MS);
  };

  const hear = (message: ServerMessage) => {
    switch (message.t) {
      case 'welcome':
        if (returning) returning = false;
        else clear();
        channel = message.channel;
        id = message.id;
        checkName(message.name);
        total = Math.max(total, message.people.length + 1);
        // In a match nobody tells us how these people move on.
        if (present) for (const person of message.people) add(person, false);
        tellNews();
        break;
      case 'join':
        if (present) add(message.person, true);
        break;
      case 'leave':
        remove(message.id);
        break;
      case 'me': {
        if (message.id === id) checkName(message.name);
        const other = personOf(message.id);
        if (!other) break; // oneself
        const next = { ...other, name: message.name, look: message.look };
        people.set(other.id, next);
        for (const listener of change) listener(next);
        break;
      }
      case 'online':
        ({ total, size, channels } = message);
        tellNews();
        break;
      case 'refused':
        if (message.why === 'full') for (const listener of full) listener();
        break;
    }
  };

  const connection = connect({
    onOpen() {
      const { nickname, look } = store.save;
      forget(mine);
      greeted = true;
      say({ t: 'hello', protocol: PROTOCOL_VERSION, build: BUILD, name: nickname, look, channel, here: present, pose: poseOf(mine) });
    },
    onMessage(message) {
      if (!(message instanceof Uint8Array)) return hear(message);
      const at = now();
      for (const step of readSteps(message) ?? []) personOf(step.id)?.glide.add(step, at);
    },
    onState() {
      if (connection.state !== 'online') {
        greeted = false;
        if (connection.state === 'returning') waitForAll();
        else {
          clear();
          total = 0;
          channels = [];
        }
      }
      tellNews();
    },
  });

  store.onChange((save, before) => {
    if (save.nickname !== before.nickname || save.look !== before.look) say({ t: 'me', name: save.nickname, look: save.look });
  });

  return {
    get state() {
      return connection.state;
    },
    people,
    get total() {
      return total;
    },
    get channel() {
      return channel;
    },
    get channels() {
      return channels;
    },
    get size() {
      return size;
    },
    go: (wanted) => say({ t: 'go', channel: wanted }),
    onFull: (listener) => void full.push(listener),
    onRenamed: (listener) => void renamed.push(listener),
    onArrive: (listener) => void arrive.push(listener),
    onChange: (listener) => void change.push(listener),
    onLeave: (listener) => void leave.push(listener),
    onNews: (listener) => void news.push(listener),
    tell(pose) {
      mine = pose;
      clock += TICK * 1000;
      const real = now();
      if (Math.abs(real - clock) > CLOCK_MS) clock = real;
      if (!greeted || !present || clock - toldAt < TELL_MS - 1) return;
      const rest = !differ(pose, told);
      if (rest && rested) return;
      told = pose;
      toldAt = clock;
      rested = rest;
      connection.send(packStep({ pose, time: clock % STEP_CLOCK, rest }));
    },
    here(pose) {
      mine = pose;
      if (present) return;
      present = true;
      forget(pose);
      say({ t: 'here', pose: poseOf(pose) });
    },
    away() {
      if (!present) return;
      present = false;
      clear();
      say({ t: 'away' });
    },
    sleep: (on) => connection.sleep(on),
  };
}

const sameLook = (a: Look, b: Look) => a.hair === b.hair && a.hairColor === b.hairColor && a.shirt === b.shirt && a.expression === b.expression;

/** Only this much of a player ever leaves the browser. */
const poseOf = ({ x, z, y, facing, grounded }: Pose): Pose => ({ x, z, y, facing, grounded });

function differ(a: Pose, b: Pose): boolean {
  const turn = Math.abs(a.facing - b.facing) % (2 * Math.PI);
  return (
    Math.hypot(a.x - b.x, a.z - b.z) >= METRES ||
    Math.abs(a.y - b.y) >= METRES ||
    a.grounded !== b.grounded ||
    Math.min(turn, 2 * Math.PI - turn) >= RADIANS
  );
}
