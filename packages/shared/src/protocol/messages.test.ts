import { expect, test } from 'vitest';
import { DEFAULT_LOOK } from '../profile/look.ts';
import { type ClientMessage, readClient, readServer, type ServerMessage, writeMessage } from './messages.ts';
import { PROTOCOL_VERSION } from './version.ts';

const pose = { x: 1, z: 2, y: 0, facing: 0.5, grounded: true };
const person = { id: 3, name: 'Cáo Vui 27', look: DEFAULT_LOOK, pose };
const hello: ClientMessage = { t: 'hello', protocol: PROTOCOL_VERSION, build: 'abc', name: 'Bé Na', look: DEFAULT_LOOK, channel: null, here: true, pose };

const fromClient: ClientMessage[] = [hello, { ...hello, channel: 2, here: false }, { t: 'me', name: 'Bé Na', look: DEFAULT_LOOK }, { t: 'here', pose }, { t: 'away' }, { t: 'go', channel: 2 }];
const fromServer: ServerMessage[] = [
  { t: 'welcome', id: 1, name: 'Bé Na', channel: 1, people: [person] },
  { t: 'join', person },
  { t: 'leave', id: 3 },
  { t: 'me', id: 3, name: 'Bé Na', look: DEFAULT_LOOK },
  { t: 'online', total: 41, size: 40, channels: [[1, 40], [2, 1]] },
  { t: 'refused', why: 'busy' },
];

test('every message arrives as it was sent', () => {
  for (const message of fromClient) expect(readClient(writeMessage(message))).toEqual(message);
  for (const message of fromServer) expect(readServer(writeMessage(message))).toEqual(message);
});

test('a missing or wrong field spoils the message, except name and look', () => {
  const spoiled = [undefined, null, 'x', -1, 1.5, [], {}, 1e99];
  const check = (message: object, read: (text: string) => unknown) => {
    for (const key of Object.keys(message)) {
      for (const value of spoiled) {
        const result = read(JSON.stringify({ ...message, [key]: value })) as Record<string, unknown> | null;
        // Whatever is accepted has the right kind of everything.
        if (result && 'id' in result) expect(result.id).toBeGreaterThan(0);
        if (result && 'channel' in result && result.channel !== null) expect(Number.isInteger(result.channel)).toBe(true);
        if (key === 'pose' || key === 'people' || key === 'channels' || key === 'person') {
          if (!(Array.isArray(value) && value.length === 0 && key !== 'pose' && key !== 'person')) expect(result).toBeNull();
        }
      }
    }
  };
  for (const message of fromClient) check(message, readClient);
  for (const message of fromServer) check(message, readServer);
  for (const key of ['x', 'z', 'y', 'facing', 'grounded']) {
    expect(readClient(JSON.stringify({ t: 'here', pose: { ...pose, [key]: null } }))).toBeNull();
  }
  expect(readClient(JSON.stringify({ t: 'me', name: '<>', look: 5 }))).toEqual({ t: 'me', name: null, look: DEFAULT_LOOK });
  expect(readClient(JSON.stringify({ t: 'me', name: 'Bé  Na\u200B', look: DEFAULT_LOOK }))).toMatchObject({ name: 'Bé Na' });
});

test('nothing but known fields gets through', () => {
  expect(readClient(JSON.stringify({ ...hello, guestId: 'secret', coins: 5 }))).toEqual(hello);
});

test('another protocol is recognised whatever else it says', () => {
  expect(readClient(JSON.stringify({ t: 'hello', protocol: PROTOCOL_VERSION + 1 }))).toEqual({ t: 'foreign' });
  expect(readClient(JSON.stringify({ t: 'hello' }))).toBeNull();
});

test('nonsense is refused without an error', () => {
  for (const text of ['', '{', 'null', '[]', '5', '"hello"', '{"t":"nope"}', '{"t":"__proto__"}', '{}']) {
    expect(readClient(text)).toBeNull();
    expect(readServer(text)).toBeNull();
  }
  const characters = '{}[]":,tehlo0159.-nul\\ẵ';
  for (let i = 0; i < 10_000; i++) {
    const text = Array.from({ length: Math.random() * 40 }, () => characters[Math.floor(Math.random() * characters.length)]).join('');
    expect(readClient(text)).toBeNull();
    expect(readServer(text)).toBeNull();
  }
});
