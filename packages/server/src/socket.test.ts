import type { Server } from 'node:http';
import { connect, type AddressInfo } from 'node:net';
import { DEFAULT_LOOK, isOffensive, packStep, type Pose, PROTOCOL_VERSION, readSteps, readServer, type ServerMessage, writeMessage } from '@racket/shared';
import { afterEach, expect, test, vi } from 'vitest';
import { WebSocket } from 'ws';
import { createHttpServer } from './http.ts';
import { attachSockets, type SocketOptions, type Sockets } from './socket.ts';

const at = (x: number, z = 0): Pose => ({ x, z, y: 0, facing: 0, grounded: true });
const greeting = { t: 'hello', protocol: PROTOCOL_VERSION, build: 'test', name: 'Bé Na', look: DEFAULT_LOOK, channel: null, here: true, pose: at(0) } as const;

let server: Server;
let sockets: Sockets;
let host = '';
const lines: WebSocket[] = [];

async function start(options: SocketOptions = {}) {
  server = createHttpServer(() => sockets.campus.online);
  sockets = attachSockets(server, options);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  host = `127.0.0.1:${(server.address() as AddressInfo).port}`;
}
afterEach(async () => {
  for (const line of lines.splice(0)) line.terminate();
  sockets.close();
  await new Promise((resolve) => server.close(resolve));
  vi.restoreAllMocks();
});

/** A player with a plain socket. */
function visit(hello: object | null = greeting, headers: Record<string, string> = {}, options: { origin?: string } = { origin: `http://${host}` }) {
  const line = new WebSocket(`ws://${host}/ws`, { ...options, headers });
  lines.push(line);
  const texts: ServerMessage[] = [];
  const moves: { id: number; pose: Pose }[] = [];
  line.on('message', (data: Buffer, isBinary) => {
    if (isBinary) moves.push(...readSteps(data)!);
    else texts.push(readServer(data.toString())!);
  });
  const closed = new Promise<number>((resolve) => line.on('close', resolve));
  const refused = new Promise<number>((resolve) => line.on('unexpected-response', (_, response) => resolve(response.statusCode!)));
  line.on('error', () => {});
  if (hello) line.on('open', () => line.send(JSON.stringify(hello)));
  const until = <T extends ServerMessage['t']>(t: T) =>
    vi.waitFor(() => {
      const found = texts.filter((m) => m.t === t).at(-1);
      if (!found) throw new Error(`No ${t} yet`);
      return found as Extract<ServerMessage, { t: T }>;
    });
  return { line, texts, moves, closed, refused, until };
}

test('two people see each other come, move, change and go', async () => {
  await start();
  const a = visit({ ...greeting, name: 'An' });
  const { id: idA } = await a.until('welcome');
  const b = visit();
  const { id: idB, people } = await b.until('welcome');
  expect(people).toMatchObject([{ id: idA, name: 'An' }]);
  expect((await a.until('join')).person.id).toBe(idB);
  a.line.send(packStep({ pose: at(0.5, 0.25), time: 1234, rest: true }));
  await vi.waitFor(() => expect(b.moves.at(-1)).toMatchObject({ id: idA, pose: { x: 0.5, z: 0.25 }, time: 1234, rest: true }));
  a.line.send(writeMessage({ t: 'me', name: 'An Vui', look: { ...DEFAULT_LOOK, hair: 'bun' } }));
  expect(await b.until('me')).toMatchObject({ id: idA, name: 'An Vui', look: { hair: 'bun' } });
  expect(await (await fetch(`http://${host}/health`)).json()).toMatchObject({ online: 2 });
  a.line.close();
  expect((await b.until('leave')).id).toBe(idA);
});

test('whoever misbehaves is dropped, and nobody else notices', async () => {
  await start({ limits: { helloMs: 300 } });
  const witness = visit();
  await witness.until('welcome');

  expect(await visit(null).closed).toBe(1006); // says nothing
  expect(await visit({ t: 'nope' }).closed).toBe(1008);
  expect(await visit({ t: 'away' }).closed).toBe(1008); // before the greeting
  const old = visit({ t: 'hello', protocol: 1 });
  expect(await old.closed).toBe(4000);
  expect(old.texts).toEqual([{ t: 'refused', why: 'outdated' }]);
  expect(witness.texts.filter((m) => m.t === 'join')).toEqual([]);

  const misdeeds: [number | null, (line: WebSocket) => void][] = [
    [1009, (line) => line.send('x'.repeat(2000))],
    [1008, (line) => line.send(new Uint8Array(12))],
    [1008, (line) => line.send(JSON.stringify(greeting))], // twice
    [4002, (line) => { for (let i = 0; i < 200; i++) line.send(packStep({ pose: at(0), time: i, rest: false })); }],
    [null, (line) => { for (let i = 0; i < 200; i++) line.ping(); }], // `ws` may cut the line first
  ];
  for (const [code, act] of misdeeds) {
    const visitor = visit();
    await visitor.until('welcome');
    act(visitor.line);
    const closed = await visitor.closed;
    if (code !== null) expect(closed).toBe(code);
  }
  await vi.waitFor(() => expect(witness.texts.filter((m) => m.t === 'leave')).toHaveLength(misdeeds.length));
  expect(witness.line.readyState).toBe(WebSocket.OPEN);
  expect(sockets.campus.online).toBe(1);
});

test('only pages of this game may connect', async () => {
  await start({ origins: ['https://game.example'] });
  expect(await visit(greeting, {}, { origin: 'https://evil.example' }).refused).toBe(403);
  expect(await visit(greeting, {}, { origin: 'null' }).refused).toBe(403);
  expect(await visit(greeting, {}, {}).refused).toBe(403);
  await visit(greeting, {}, { origin: 'https://game.example' }).until('welcome');
  await visit().until('welcome');
  const elsewhere = new WebSocket(`ws://${host}/other`, { origin: `http://${host}` });
  lines.push(elsewhere);
  elsewhere.on('error', () => {});
  expect(await new Promise((resolve) => elsewhere.on('unexpected-response', (_, r) => resolve(r.statusCode)))).toBe(404);
});

test('the server and every address have a limit', async () => {
  await start({ limits: { lines: 3, linesPerAddress: 5 } });
  const inside = [visit(), visit(), visit()];
  for (const v of inside) await v.until('welcome');
  const fourth = visit();
  expect(await fourth.closed).toBe(4001);
  expect(fourth.texts).toEqual([{ t: 'refused', why: 'busy' }]);
  const waiting = [visit(null), visit(null)];
  await Promise.all(waiting.map((v) => new Promise((resolve) => v.line.on('open', resolve))));
  // Without a trusted proxy nobody can pretend to come from elsewhere.
  expect(await visit(greeting, { 'fly-client-ip': '10.1.1.1' }).refused).toBe(429);
  inside[0]!.line.close();
  waiting[0]!.line.close();
  await vi.waitFor(() => expect(sockets.campus.online).toBe(2));
  await visit().until('welcome');
});

test('behind a trusted proxy addresses are told apart', async () => {
  await start({ addressHeader: 'Fly-Client-IP', limits: { linesPerAddress: 1 } });
  await visit(greeting, { 'fly-client-ip': '10.1.1.1' }).until('welcome');
  expect(await visit(greeting, { 'fly-client-ip': '10.1.1.1' }).refused).toBe(429);
  await visit(greeting, { 'fly-client-ip': '10.1.1.2' }).until('welcome');
});

test('a line that no longer answers is dropped', async () => {
  await start({ limits: { pingMs: 100 } });
  const lively = visit();
  await lively.until('welcome');
  const dead = visit();
  await dead.until('welcome');
  dead.line.pong = () => {}; // `ws` answers pings with this
  (dead.line as unknown as { _socket: { pause(): void } })._socket.pause();
  await vi.waitFor(() => expect(sockets.campus.online).toBe(1), { timeout: 3000 });
  expect(lively.line.readyState).toBe(WebSocket.OPEN);
});

test('bad names are replaced, and the log names nobody', async () => {
  const log = (['log', 'info', 'warn', 'error'] as const).map((kind) => vi.spyOn(console, kind).mockImplementation(() => {}));
  await start();
  const a = visit({ ...greeting, name: 'An Bí Mật' });
  await a.until('welcome');
  const b = visit({ ...greeting, name: 'f u c k' });
  const { name } = await b.until('welcome');
  expect(isOffensive(name)).toBe(false);
  expect((await a.until('join')).person.name).toBe(name);
  b.line.send('{');
  await b.closed;
  for (const spy of log) expect(spy).not.toHaveBeenCalled();
});

test('garbage instead of a request does not stop the server', async () => {
  await start();
  const { port } = server.address() as AddressInfo;
  const raw = connect(port, '127.0.0.1');
  raw.on('error', () => {});
  raw.resume();
  raw.write('GET /ws HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n\0\0\0');
  await new Promise((resolve) => raw.on('close', resolve));
  await visit().until('welcome');
});

test('closing says that the server will be back', async () => {
  await start();
  const a = visit();
  await a.until('welcome');
  sockets.close();
  expect(await a.closed).toBe(1012);
});

test('an error of one visitor ends only their own line', async () => {
  await start();
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const [a, b] = [visit(), visit()];
  const { id } = await a.until('welcome');
  await b.until('welcome');
  const { move, tick } = sockets.campus;
  vi.spyOn(sockets.campus, 'move').mockImplementation((who, step) => {
    if (who === id) throw new Error('Oh no');
    move(who, step);
  });
  a.line.send(packStep({ pose: at(1), time: 1, rest: true }));
  expect(await a.closed).toBe(1006);
  b.line.send(packStep({ pose: at(1), time: 1, rest: true }));
  await vi.waitFor(() => expect(sockets.campus.online).toBe(1));
  expect(b.line.readyState).toBe(WebSocket.OPEN);
  // Also while somebody leaves, and between messages.
  vi.spyOn(sockets.campus, 'leave').mockImplementationOnce(() => {
    throw new Error('Oh no');
  });
  const c = visit();
  await c.until('welcome');
  c.line.close();
  await c.closed;
  vi.spyOn(sockets.campus, 'tick').mockImplementationOnce(() => {
    throw new Error('Oh no');
  }).mockImplementation(tick);
  await vi.waitFor(() => expect(error).toHaveBeenCalledTimes(3));
  await visit().until('welcome');
});

test('before it stops the server says goodbye and lets nobody in', async () => {
  await start();
  const a = visit();
  await a.until('welcome');
  sockets.close();
  expect(await a.closed).toBe(1012);
  expect(await visit().refused).toBe(503);
});
