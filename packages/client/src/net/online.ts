import { CAMPUS, type ClientMessage, type Look, packStep, type Person, type Pose, PROTOCOL_VERSION, readSteps, type ServerMessage, STEP_CLOCK, TICK, writeMessage } from '@racket/shared';
import type { Store } from '../profile/store.ts';
import type { Connection, ConnectionOptions, ConnectionState } from './connection.ts';
import { Glide } from './glide.ts';

/** One's own position is told this often while it changes. */
const TELL_MS = 100;
const METRES = 0.01;
const RADIANS = 0.01;
/** The clock of the steps may be this far from the real one. */
const CLOCK_MS = 100;

export interface Other {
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
  const arrive: ((other: Other) => void)[] = [];
  const change: ((other: Other) => void)[] = [];
  const leave: ((id: number) => void)[] = [];
  const news: (() => void)[] = [];
  let total = 0;
  let channel: number | null = null;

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

  const add = ({ id, name, look, pose }: Person, fresh: boolean) => {
    if (people.has(id)) remove(id);
    const other: Other = { id, name, look, glide: new Glide(pose), fresh };
    people.set(id, other);
    for (const listener of arrive) listener(other);
  };
  const remove = (id: number) => {
    if (people.delete(id)) for (const listener of leave) listener(id);
  };
  const clear = () => {
    for (const id of [...people.keys()]) remove(id);
  };
  const tellNews = () => {
    for (const listener of news) listener();
  };

  const hear = (message: ServerMessage) => {
    switch (message.t) {
      case 'welcome':
        clear();
        channel = message.channel;
        total = Math.max(total, message.people.length + 1);
        // In a match nobody tells us how these people move on.
        if (present) for (const person of message.people) add(person, false);
        tellNews();
        break;
      case 'join':
        add(message.person, true);
        break;
      case 'leave':
        remove(message.id);
        break;
      case 'me': {
        const other = people.get(message.id);
        if (!other) break; // oneself
        const next = { ...other, name: message.name, look: message.look };
        people.set(other.id, next);
        for (const listener of change) listener(next);
        break;
      }
      case 'online':
        total = message.total;
        tellNews();
        break;
      case 'refused':
        break;
    }
  };

  const connection = connect({
    onOpen() {
      const { nickname, look } = store.save;
      forget(mine);
      greeted = true;
      say({ t: 'hello', protocol: PROTOCOL_VERSION, build: 'dev', name: nickname, look, channel, here: present, pose: poseOf(mine) });
    },
    onMessage(message) {
      if (!(message instanceof Uint8Array)) return hear(message);
      const at = now();
      for (const step of readSteps(message) ?? []) people.get(step.id)?.glide.add(step, at);
    },
    onState() {
      if (connection.state !== 'online') {
        greeted = false;
        clear();
        total = 0;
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
