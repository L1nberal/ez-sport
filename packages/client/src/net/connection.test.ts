import { expect, test, vi } from 'vitest';
import { createConnection, type LineEvents } from './connection.ts';

const WELCOME = JSON.stringify({ t: 'welcome', id: 1, name: 'An', channel: 1, people: [] });
const ONLINE = JSON.stringify({ t: 'online', total: 1, size: 40, channels: [[1, 1]] });

/** A made-up network and clock. */
function setUp(answer: () => Promise<boolean> = async () => true) {
  let time = 0;
  let timers: { at: number; then: () => void }[] = [];
  const lines: { events: LineEvents; open: boolean; sent: unknown[] }[] = [];
  const probes: number[] = [];
  const states: string[] = [];
  const heard: unknown[] = [];
  let greeted = 0;
  const connection = createConnection({
    probe: () => {
      probes.push(time);
      return answer();
    },
    open(events) {
      const line = { events, open: true, sent: [] as unknown[] };
      lines.push(line);
      return { send: (data) => line.sent.push(data), close: () => (line.open = false) };
    },
    now: () => time,
    wait(ms, then) {
      const timer = { at: time + ms, then };
      timers.push(timer);
      return () => (timers = timers.filter((t) => t !== timer));
    },
    random: () => 0,
    onOpen: () => greeted++,
    onMessage: (message) => heard.push(message),
    onState: () => states.push(connection.state),
  });
  const settle = async () => {
    for (let i = 0; i < 10; i++) await Promise.resolve();
  };
  const pass = async (ms: number) => {
    const end = time + ms;
    await settle();
    for (;;) {
      const next = timers.filter((t) => t.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!next) break;
      time = Math.max(time, next.at);
      timers = timers.filter((t) => t !== next);
      next.then();
      await settle();
    }
    time = end;
  };
  /** Awake and welcomed. */
  const join = async () => {
    connection.sleep(false);
    await settle();
    lines.at(-1)!.events.opened();
    lines.at(-1)!.events.heard(WELCOME);
  };
  return { connection, lines, probes, states, heard, pass, join, settle, greeted: () => greeted, open: () => lines.filter((l) => l.open).length };
}

test('it begins asleep, asks first, greets, and is online with the welcome', async () => {
  const net = setUp();
  await net.pass(100_000);
  expect(net.probes).toEqual([]);
  net.connection.sleep(false);
  await net.settle();
  expect(net.connection.state).toBe('joining');
  expect(net.greeted()).toBe(0);
  net.lines[0]!.events.opened();
  expect(net.greeted()).toBe(1);
  expect(net.connection.state).toBe('joining');
  net.lines[0]!.events.heard('nonsense');
  net.lines[0]!.events.heard(WELCOME);
  net.lines[0]!.events.heard(new Uint8Array(13));
  expect(net.connection.state).toBe('online');
  expect(net.heard).toHaveLength(2);
  net.connection.send('x');
  expect(net.lines[0]!.sent).toEqual(['x']);
});

test('without a server it tries more and more rarely, and stays quiet', async () => {
  const spies = (['log', 'warn', 'error'] as const).map((kind) => vi.spyOn(console, kind));
  const net = setUp(async () => false);
  net.connection.sleep(false);
  await net.pass(95_000);
  expect(net.probes.map((ms) => ms / 1000)).toEqual([0, 1, 3, 7, 15, 23, 31, 39, 47, 77]);
  expect(net.lines).toEqual([]);
  expect(net.connection.state).toBe('alone');
  for (const spy of spies) expect(spy).not.toHaveBeenCalled();
});

test.each([
  ['fails', () => Promise.reject(new Error('no'))],
  ['never comes', () => new Promise<boolean>(() => {})],
])('an answer that %s counts as no server', async (_, answer) => {
  const net = setUp(answer);
  net.connection.sleep(false);
  await net.pass(5000);
  expect(net.connection.state).toBe('alone');
  await net.pass(60_000);
  expect(net.probes.length).toBeGreaterThan(3);
  expect(net.lines).toEqual([]);
});

test('a refusal or a line that never opens leads to another try', async () => {
  const net = setUp();
  net.connection.sleep(false);
  await net.settle();
  net.lines[0]!.events.heard(JSON.stringify({ t: 'refused', why: 'busy' }));
  net.lines[0]!.events.closed();
  expect(net.connection.state).toBe('alone');
  await net.pass(1000);
  expect(net.lines).toHaveLength(2);
  await net.pass(11_999);
  expect(net.lines).toHaveLength(2);
  await net.pass(2001);
  expect(net.lines).toHaveLength(3);
  expect(net.open()).toBe(1);
});

test('a lost line comes back after a second if it was steady, and later if not', async () => {
  const net = setUp();
  await net.join();
  for (let i = 0; i < 3; i++) {
    await net.pass(5000);
    net.lines[0]!.events.heard(ONLINE);
  }
  net.lines[0]!.events.closed();
  expect(net.connection.state).toBe('alone');
  await net.pass(1000);
  expect(net.lines).toHaveLength(2);
  net.lines[1]!.events.heard(WELCOME);
  net.lines[1]!.events.closed(); // at once
  await net.pass(1000);
  expect(net.lines).toHaveLength(2);
  await net.pass(1000);
  expect(net.lines).toHaveLength(3);
});

test('twelve seconds of silence are a lost line', async () => {
  const net = setUp();
  await net.join();
  await net.pass(8000);
  net.lines[0]!.events.heard(ONLINE);
  await net.pass(11_999);
  expect(net.connection.state).toBe('online');
  await net.pass(1);
  expect(net.connection.state).toBe('alone');
  expect(net.open()).toBe(0);
});

test('out of sight the line is kept for half a minute, and coming back opens it', async () => {
  const net = setUp();
  await net.join();
  const talk = async (seconds: number) => {
    for (let i = 0; i < seconds; i += 5) {
      net.lines.at(-1)!.events.heard(ONLINE);
      await net.pass(5000);
    }
  };
  net.connection.sleep(true);
  await talk(25);
  net.connection.sleep(false);
  await talk(60);
  expect(net.lines).toHaveLength(1);
  expect(net.connection.state).toBe('online');
  net.connection.sleep(true);
  await talk(30);
  expect(net.connection.state).toBe('alone');
  await net.pass(600_000);
  expect(net.probes).toHaveLength(1);
  net.connection.sleep(false);
  await net.settle();
  expect(net.lines).toHaveLength(2);
});

test('there is never more than one line, and an old one is not heard', async () => {
  const net = setUp();
  await net.join();
  const old = net.lines[0]!.events;
  old.closed();
  net.connection.sleep(true);
  net.connection.sleep(false);
  net.connection.retry();
  net.connection.retry();
  old.closed();
  await net.pass(500);
  expect(net.open()).toBe(1);
  net.lines.at(-1)!.events.heard(WELCOME);
  net.connection.retry(); // online already
  const before = net.heard.length;
  old.heard(ONLINE);
  old.closed();
  expect(net.heard).toHaveLength(before);
  expect(net.connection.state).toBe('online');
  await net.pass(5000);
  expect(net.open()).toBe(1);
});

test('when the network is back it does not wait', async () => {
  let there = false;
  const net = setUp(async () => there);
  net.connection.sleep(false);
  await net.pass(40_000);
  there = true;
  net.connection.retry();
  await net.settle();
  expect(net.lines).toHaveLength(1);
});

test('a server that starts again is not a lost one', async () => {
  const net = setUp();
  await net.join();
  net.lines[0]!.events.closed(1012);
  expect(net.connection.state).toBe('returning');
  await net.pass(499);
  expect(net.lines).toHaveLength(1);
  await net.pass(1);
  expect(net.lines).toHaveLength(2);
  expect(net.connection.state).toBe('returning');
  net.lines[1]!.events.heard(WELCOME);
  expect(net.connection.state).toBe('online');
  await net.pass(6000);
  net.lines[1]!.events.heard(ONLINE);
  expect(net.states).toEqual(['joining', 'online', 'returning', 'online']);
});

test('if it stays away for six seconds one is alone, and keeps trying', async () => {
  let there = true;
  const net = setUp(async () => there);
  await net.join();
  there = false;
  net.lines[0]!.events.closed(1012);
  await net.pass(5999);
  expect(net.connection.state).toBe('returning');
  await net.pass(1);
  expect(net.connection.state).toBe('alone');
  there = true;
  await net.pass(30_000);
  expect(net.lines.length).toBeGreaterThan(1);
});

test('out of sight nobody comes back at once, and after returning to the page it goes on', async () => {
  const net = setUp();
  await net.join();
  net.connection.sleep(true);
  net.lines[0]!.events.closed(1012);
  await net.pass(20_000);
  expect(net.lines).toHaveLength(1);
  expect(net.connection.state).toBe('alone');
  net.connection.sleep(false);
  await net.settle();
  expect(net.lines).toHaveLength(2);
});
