import { DEFAULT_LOOK, newSave, type Person, type Pose, readClient, readStep, type Save, type ServerMessage, packSteps } from '@racket/shared';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Store } from '../profile/store.ts';
import type { Connection, ConnectionState } from './connection.ts';
import { createOnline, type Online } from './online.ts';

const at = (x: number, z = 0): Pose => ({ x, z, y: 0, facing: 0, grounded: true });
const person = (id: number, name = 'Bé Na', pose = at(3)): Person => ({ id, name, look: DEFAULT_LOOK, pose });
const welcome = (...people: Person[]): ServerMessage => ({ t: 'welcome', id: 1, name: 'An', channel: 2, people });

let time: number;
let online: Online;
let sent: (string | Uint8Array)[];
let state: ConnectionState;
let line: { open(): void; hear(message: ServerMessage | Uint8Array): void; lose(): void; restart(): void };
let update: (part: Partial<Save>) => void;
beforeEach(() => {
  time = 0;
  sent = [];
  state = 'joining';
  let save: Save = { ...newSave(Math.random), nickname: 'An', coins: 777 };
  const listeners: ((save: Save, before: Save) => void)[] = [];
  const store: Store = {
    get save() {
      return save;
    },
    kept: true,
    update: () => {},
    settle: async () => {},
    onChange: (listener) => void listeners.push(listener),
  };
  update = (part) => {
    const before = save;
    save = { ...save, ...part };
    for (const listener of listeners) listener(save, before);
  };
  online = createOnline(
    store,
    (events) => {
      line = {
        open: events.onOpen,
        hear(message) {
          if (!(message instanceof Uint8Array) && message.t === 'welcome' && state !== 'online') {
            state = 'online';
            events.onState();
          }
          events.onMessage(message);
        },
        restart() {
          state = 'returning';
          events.onState();
        },
        lose() {
          state = 'alone';
          events.onState();
        },
      };
      const connection: Connection = {
        get state() {
          return state;
        },
        send: (data) => void sent.push(data),
        sleep: () => {},
        retry: () => {},
      };
      return connection;
    },
    () => time,
  );
});
/** Steps of the simulation, 60 a second. */
const walk = (steps: number, pose: (i: number) => Pose) => {
  for (let i = 0; i < steps; i++) {
    time += 1000 / 60;
    online.tell(pose(i));
  }
};
const steps = () => sent.filter((d): d is Uint8Array => typeof d !== 'string').map((d) => readStep(d)!);
const texts = () => sent.filter((d) => typeof d === 'string').map((d) => readClient(d));

test('only name, look and position leave the browser', () => {
  online.here(at(1));
  line.open();
  const hello = JSON.parse(sent[0] as string) as Record<string, object>;
  expect(Object.keys(hello).sort()).toEqual(['build', 'channel', 'here', 'look', 'name', 'pose', 'protocol', 't']);
  expect(Object.keys(hello.pose!).sort()).toEqual(['facing', 'grounded', 'x', 'y', 'z']);
  expect(Object.keys(hello.look!).sort()).toEqual(Object.keys(DEFAULT_LOOK).sort());
  expect(sent[0]).not.toContain('777');
  // Even if a whole player with everything about them is handed over.
  online.away();
  online.here({ ...at(1), vx: 5, secret: 1 } as Pose);
  expect(sent.at(-1)).toBe('{"t":"here","pose":{"x":1,"z":0,"y":0,"facing":0,"grounded":true}}');
});

test('people come, change and go', () => {
  const log: string[] = [];
  online.onArrive((o) => log.push(`+${o.name}`));
  online.onChange((o) => log.push(`~${o.name}`));
  online.onLeave((id) => log.push(`-${id}`));
  online.here(at(0));
  line.open();
  line.hear(welcome(person(5, 'Bi')));
  line.hear({ t: 'online', total: 9, size: 40, channels: [[1, 7], [2, 2]] });
  expect(online).toMatchObject({ state: 'online', total: 9, channel: 2, size: 40, channels: [[1, 7], [2, 2]] });
  line.hear({ t: 'join', person: person(6, 'Cu Tí') });
  line.hear({ t: 'join', person: person(6, 'Cu Tí') });
  expect(online.people.size).toBe(2);
  line.hear({ t: 'me', id: 6, name: 'Tí', look: DEFAULT_LOOK });
  line.hear({ t: 'me', id: 1, name: 'An', look: DEFAULT_LOOK }); // oneself
  line.hear({ t: 'leave', id: 5 });
  line.hear({ t: 'leave', id: 5 });
  expect(log).toEqual(['+Bi', '+Cu Tí', '-6', '+Cu Tí', '~Tí', '-5']);
  line.hear(welcome(person(7)));
  expect([...online.people.keys()]).toEqual([7]);
  line.lose();
  expect(online).toMatchObject({ state: 'alone', total: 0 });
  expect(online.people.size).toBe(0);
});

test('positions reach the right person, and strangers are ignored', () => {
  online.here(at(0));
  line.open();
  line.hear(welcome(person(5), person(6)));
  line.hear(packSteps([{ id: 6, pose: at(3.5), time: 10, rest: true }, { id: 99, pose: at(9), time: 10, rest: true }]));
  line.hear(new Uint8Array(5));
  time = 2000;
  expect(online.people.get(6)!.glide.at(time).x).toBe(3.5);
  expect(online.people.get(5)!.glide.at(time).x).toBe(3);
});

test('a position is told ten times a second, only when it changes, and once more at the end', () => {
  online.here(at(0));
  walk(60, () => at(0)); // nobody listens yet
  line.open();
  line.hear(welcome());
  walk(60, () => at(0));
  expect(steps()).toEqual([]);
  walk(60, (i) => at((i + 1) * 0.15));
  walk(60, () => at(9));
  const told = steps();
  expect(told).toHaveLength(12);
  expect(told.map((s) => s.rest)).toEqual([...Array<boolean>(11).fill(false), true]);
  expect(told.at(-1)!.pose.x).toBe(9);
  told.slice(1).forEach((s, i) => expect(s.time - told[i]!.time).toBeCloseTo(100, -1));
  walk(3, () => ({ ...at(9), facing: 3.1 }));
  expect(steps()).toHaveLength(13); // at once
});

test('uneven frames do not make uneven times', () => {
  online.here(at(0));
  line.open();
  line.hear(welcome());
  // Frames of 50 ms with three steps each.
  for (let i = 0; i < 40; i++) {
    time += 50;
    for (let k = 0; k < 3; k++) online.tell(at((i * 3 + k) * 0.15));
  }
  const told = steps();
  told.slice(1).forEach((s, i) => {
    expect((s.pose.x - told[i]!.pose.x) / (s.time - told[i]!.time)).toBeCloseTo(0.009, 3);
  });
});

test('in a match nobody is there, and nothing is told', () => {
  online.here(at(0));
  line.open();
  line.hear(welcome(person(5)));
  online.away();
  expect(online.people.size).toBe(0);
  line.lose();
  state = 'joining';
  line.open();
  line.hear(welcome(person(5)));
  line.hear({ t: 'join', person: person(6) }); // was on its way
  expect(online.people.size).toBe(0);
  walk(30, (i) => at(i));
  expect(steps()).toEqual([]);
  online.here(at(4));
  online.here(at(4));
  expect(texts()).toMatchObject([{ t: 'hello', here: true }, { t: 'away' }, { t: 'hello', here: false, channel: 2 }, { t: 'here', pose: { x: 4 } }]);
});

test('a new name or look is told, coins are not; also between the greeting and the welcome', () => {
  update({ nickname: 'Too early' });
  line.open();
  update({ nickname: 'Bi' });
  line.hear(welcome());
  update({ coins: 5 });
  update({ look: { ...DEFAULT_LOOK, shirt: 'pink' } });
  expect(texts()).toMatchObject([{ t: 'hello', name: 'Too early' }, { t: 'me', name: 'Bi' }, { t: 'me', look: { shirt: 'pink' } }]);
});

test('another channel: its people replace the others; a full one changes nothing', () => {
  let full = 0;
  online.onFull(() => full++);
  online.here(at(0));
  line.open();
  line.hear(welcome(person(5)));
  online.go(1);
  line.hear({ t: 'refused', why: 'full' });
  expect(full).toBe(1);
  expect(online.channel).toBe(2);
  expect([...online.people.keys()]).toEqual([5]);
  online.go(3);
  line.hear({ ...welcome(person(8)), channel: 3 } as ServerMessage);
  expect(online.channel).toBe(3);
  expect([...online.people.keys()]).toEqual([8]);
  // A new line asks for the same one.
  line.lose();
  expect(online.channels).toEqual([]);
  line.open();
  expect(texts()).toMatchObject([{ t: 'hello', channel: null }, { t: 'go', channel: 1 }, { t: 'go', channel: 3 }, { t: 'hello', channel: 3 }]);
});

test('a name that others do not see is mentioned once', () => {
  vi.useFakeTimers();
  const names: string[] = [];
  online.onRenamed((name) => names.push(name));
  line.open();
  line.hear(welcome());
  vi.advanceTimersByTime(3000);
  expect(names).toEqual([]);
  // An answer to an older change is not the last word.
  update({ nickname: 'Bi' });
  update({ nickname: 'Cu' });
  line.hear({ t: 'me', id: 1, name: 'Bi', look: DEFAULT_LOOK });
  vi.advanceTimersByTime(600);
  line.hear({ t: 'me', id: 1, name: 'Cu', look: DEFAULT_LOOK });
  vi.advanceTimersByTime(3000);
  expect(names).toEqual([]);
  update({ nickname: 'Xấu' });
  line.hear({ t: 'me', id: 1, name: 'Cu', look: DEFAULT_LOOK });
  vi.advanceTimersByTime(3000);
  line.lose();
  line.open();
  line.hear({ ...welcome(), name: 'Mèo Vui 12' } as ServerMessage);
  vi.advanceTimersByTime(3000);
  expect(names).toEqual(['Cu']);
});
afterEach(() => {
  vi.useRealTimers();
});

test('the server starts again: people stay, get their new numbers, and whoever does not return goes', () => {
  vi.useFakeTimers();
  const log: string[] = [];
  online.onArrive((o) => log.push(`+${o.name}`));
  online.onLeave((id) => log.push(`-${id}`));
  online.here(at(0));
  line.open();
  line.hear(welcome(person(5, 'Bi'), person(6, 'Cu Tí'), person(7, 'Du')));
  line.hear({ t: 'online', total: 4, size: 40, channels: [[1, 0], [2, 4]] });
  log.length = 0;
  line.restart();
  expect(online).toMatchObject({ state: 'returning', total: 4 });
  expect(online.people.size).toBe(3);
  const [bi, cu] = [online.people.get(5)!, online.people.get(6)!];

  line.open();
  // Now "Cu Tí" has the number that "Bi" had.
  line.hear(welcome(person(5, 'Cu Tí', at(4))));
  line.hear({ t: 'join', person: person(6, 'Bi') });
  line.hear({ t: 'join', person: person(7, 'Mới') });
  expect(log).toEqual(['+Mới']);
  expect(online.people.get(5)).toBe(bi);
  expect(online.people.get(6)).toBe(cu);
  expect(new Set([...online.people.keys()]).size).toBe(4);
  line.hear(packSteps([{ id: 5, pose: at(4.5), time: 10, rest: true }]));
  time += 2000;
  online.people.get(6)!.glide.at(time);
  time += 1000;
  expect(online.people.get(6)!.glide.at(time).x).toBeCloseTo(4.5);
  line.hear({ t: 'me', id: 5, name: 'Cu Tèo', look: DEFAULT_LOOK });
  expect(online.people.get(6)!.name).toBe('Cu Tèo');

  vi.advanceTimersByTime(6000);
  expect(log).toEqual(['+Mới', '-7']); // "Du"
  line.hear({ t: 'leave', id: 5 });
  expect(log.at(-1)).toBe('-6');
  expect([...online.people.values()].map((o) => o.name).sort()).toEqual(['Bi', 'Mới']);
  line.hear(welcome(person(9))); // another channel
  expect([...online.people.keys()]).toEqual([9]);
});

test('two people alike are told apart by where they were', () => {
  vi.useFakeTimers();
  online.here(at(0));
  line.open();
  line.hear(welcome(person(5, 'Bi', at(-20)), person(6, 'Bi', at(20))));
  line.restart();
  line.open();
  line.hear(welcome(person(1, 'Bi', at(19)), person(2, 'Bi', at(-20))));
  line.hear(packSteps([{ id: 1, pose: at(18), time: 10, rest: true }]));
  expect(online.people.size).toBe(2);
  time += 3000;
  online.people.get(6)!.glide.at(time);
  time += 1000;
  expect(online.people.get(6)!.glide.at(time).x).toBeCloseTo(18);
  expect(online.people.get(5)!.glide.at(time).x).toBeCloseTo(-20);
});

test('the server does not come back: then one is alone', () => {
  vi.useFakeTimers();
  online.here(at(0));
  line.open();
  line.hear(welcome(person(5)));
  line.restart();
  line.lose();
  expect(online).toMatchObject({ state: 'alone', total: 0 });
  expect(online.people.size).toBe(0);
  vi.advanceTimersByTime(10_000);
});
