/**
 * Fills the campus with simulated people and measures the server:
 * `npm run crowd -- 100 60 [address] [--slow] [--visitors=1000]` for 100 people during 60 seconds.
 * Without an address it starts the built server on this computer. Another address may only be one's own server.
 * `--slow` puts everybody on a mobile network. `--visitors` lets people go and others come, that many in all.
 */
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import type { Socket } from 'node:net';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { parseArgs } from 'node:util';
import {
  AutoRun, CAMPUS, createPlayer, NavGrid, packStep, type PlayerState, PROTOCOL_VERSION, randomLook, randomNickname, readServer, readSteps, stepPlayer, STEP_CLOCK, TICK, writeMessage,
} from '@racket/shared';
import { WebSocket } from 'ws';
import { slowLine } from './slowLine.ts';

const TELL_MS = 100;
/** One address may have 40 lines. A server elsewhere sees all of us as one. */
const MOST_ELSEWHERE = 35;
/** Another one each time, so that several can run at once. */
const PORT = 25_000 + (process.pid % 1000);
const WARM_UP_MS = 4000;

const { values, positionals } = parseArgs({ allowPositionals: true, options: { slow: { type: 'boolean' }, visitors: { type: 'string' } } });
const [people = 100, seconds = 60] = positionals.slice(0, 2).map(Number);
const elsewhere = positionals[2];
const visitors = Number(values.visitors ?? people);
if (!(people > 0 && seconds > 0 && visitors >= people)) throw new Error('Usage: npm run crowd -- people seconds [address] [--slow] [--visitors=n]');
const address = new URL(elsewhere ?? `http://127.0.0.1:${PORT}`);
/** On this computer everybody can have an address of their own, if the server runs with ADDRESS_HEADER=x-visitor. */
const near = address.hostname === '127.0.0.1';
if (!near && people > MOST_ELSEWHERE) throw new Error(`At most ${MOST_ELSEWHERE} people from one address`);

const server = elsewhere
  ? null
  : spawn(process.execPath, ['packages/server/dist/index.js'], {
      // Everybody has an address of their own, as behind the proxy of the host.
      env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1', ADDRESS_HEADER: 'x-visitor' },
      stdio: ['ignore', 'pipe', 'inherit'],
    });
if (server) await once(server.stdout!, 'data');

/** Seconds of the processor and megabytes that the server has used. */
function usage(): { cpu: number; mb: number } {
  const [time, kb] = execFileSync('ps', ['-o', 'cputime=,rss=', '-p', String(server!.pid)], { encoding: 'utf8' }).trim().split(/\s+/);
  return { cpu: time!.split(':').reduce((sum, part) => sum * 60 + Number(part), 0), mb: Number(kb) / 1024 };
}

const nav = new NavGrid(CAMPUS, CAMPUS.player.radius);
const places = [...CAMPUS.zones, ...CAMPUS.npcs.map(({ x, z }) => ({ x: x * 1.3, z: z * 1.3 })), CAMPUS.spawn, { x: 0, z: 30 }, { x: 0, z: -32 }];
const pick = <T>(all: readonly T[]) => all[Math.floor(Math.random() * all.length)]!;

/** When each position was sent, by the number of the person and the time on it. */
const sentAt = new Map<number, Map<number, number>>();
const seen = { delays: [] as number[], gaps: [] as number[], entries: 0, updates: 0, bytes: 0 };
let measuring = false;
let arrived = 0;
let lost = 0;
let ending = false;

/** One person from coming to going. */
async function visit(number: number, stayMs: number): Promise<void> {
  const line = new WebSocket(new URL('/ws', address.href.replace(/^http/, 'ws')), {
    origin: address.origin,
    headers: !near ? {} : { 'x-visitor': `10.0.${number >> 8}.${number & 255}` },
  });
  line.on('error', (error) => console.error(`Person ${number}: ${error.message}`));
  let socket: Socket | undefined;
  line.once('upgrade', (response) => (socket = response.socket));
  const out = values.slow ? slowLine() : (act: () => void) => act();
  const back = values.slow ? slowLine() : (act: () => void) => act();
  const send = (data: string | Uint8Array) => out(() => line.readyState === line.OPEN && line.send(data));

  let id = 0;
  const mine = new Map<number, number>();
  let lastUpdate = 0;
  let read = 0;
  line.on('message', (data: Buffer, isBinary) =>
    back(() => {
      const now = performance.now();
      if (!isBinary) {
        const message = readServer(data.toString());
        if (message?.t === 'welcome') {
          id = message.id;
          sentAt.set(id, mine);
        }
        return;
      }
      if (!measuring) return void (lastUpdate = now);
      const moved = readSteps(data) ?? [];
      seen.updates++;
      seen.entries += moved.length;
      if (lastUpdate > 0) seen.gaps.push(now - lastUpdate);
      lastUpdate = now;
      for (const step of moved) {
        const sent = step.id === id ? undefined : sentAt.get(step.id)?.get(step.time);
        if (sent !== undefined) seen.delays.push(now - sent);
      }
    }),
  );
  const closed = once(line, 'close');
  try {
    await once(line, 'open');
  } catch {
    lost++;
    return;
  }
  arrived++;

  let player: PlayerState = createPlayer(CAMPUS.spawn.x + Math.random() * 4 - 2, CAMPUS.spawn.z + Math.random() * 4);
  const run = new AutoRun(nav);
  let restUntil = 0;
  let time = performance.now();
  const from = time;
  let rested = false;
  const poseOf = ({ x, z, y, facing, grounded }: PlayerState) => ({ x, z, y, facing, grounded });
  send(writeMessage({ t: 'hello', protocol: PROTOCOL_VERSION, build: 'crowd', name: randomNickname(Math.random), look: randomLook(Math.random), channel: null, here: true, pose: poseOf(player) }));

  const act = () => {
    const now = performance.now();
    if (socket) {
      if (measuring) seen.bytes += socket.bytesRead - read;
      read = socket.bytesRead;
    }
    if (!run.active && now > restUntil) run.start(pick(places), player);
    const before = player;
    let jump = Math.random() < 0.02;
    for (; time < now; time += TICK * 1000) {
      const { moveX, moveZ, status } = run.update(player, { moveX: 0, moveZ: 0, jump: false }, TICK);
      if (status === 'arrived' || status === 'blocked') restUntil = now + Math.random() * 5000;
      player = stepPlayer(player, { moveX, moveZ, jump }, CAMPUS, TICK);
      jump = false;
    }
    const still = player.x === before.x && player.z === before.z && player.y === before.y;
    if (still && rested) return;
    rested = still;
    const short = Math.round(now) % STEP_CLOCK;
    mine.set(short, now);
    if (mine.size > 40) mine.delete(mine.keys().next().value!);
    send(packStep({ pose: poseOf(player), time: short, rest: still }));
  };
  const timer = setInterval(() => {
    act();
    if (ending || performance.now() - from > stayMs) line.close();
  }, TELL_MS);
  const [code] = await closed;
  clearInterval(timer);
  sentAt.delete(id);
  if (!ending && performance.now() - from <= stayMs) {
    lost++;
    console.error(`Person ${number} lost the line: ${code}`);
  }
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
/** One place in the campus: as soon as somebody goes the next one comes. */
let next = people;
const stay = visitors > people ? ((seconds * 1000 + WARM_UP_MS) * people) / visitors : Infinity;
const place = async (number: number) => {
  await wait(Math.random() * Math.min(WARM_UP_MS / 2, stay));
  for (let who = number; !ending; who = next++) await visit(who, stay * (0.7 + Math.random() * 0.6));
};
console.log(`${people} people for ${seconds} s at ${address.origin}${values.slow ? ', on mobile networks' : ''}`);
const all = Promise.all(Array.from({ length: people }, (_, i) => place(i)));
await wait(WARM_UP_MS);

const lag = monitorEventLoopDelay({ resolution: 10 });
lag.enable();
measuring = true;
const start = performance.now();
const first = server ? usage() : null;
const PARTS = 4;
for (let i = 1; i <= PARTS; i++) {
  await wait((seconds * 1000) / PARTS);
  if (server) console.log(`  after ${arrived} visitors: ${usage().mb.toFixed(0)} MB`);
}
measuring = false;
const spent = (performance.now() - start) / 1000;
const last = server ? usage() : null;
lag.disable();
ending = true;
await all;

const at = (sorted: readonly number[], share: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? NaN;
const spread = (values: number[]) => {
  values.sort((a, b) => a - b);
  return `median ${at(values, 0.5).toFixed(0)} ms, 99 % within ${at(values, 0.99).toFixed(0)} ms, longest ${at(values, 1).toFixed(0)} ms`;
};
const perPerson = (sum: number) => sum / spent / people;
console.log(`From sending to seeing: ${spread(seen.delays)} (${seen.delays.length} positions)`);
console.log(`Between two updates:    ${spread(seen.gaps)}`);
console.log(
  `To each person:         ${(perPerson(seen.bytes) / 1000).toFixed(2)} kB/s in ${perPerson(seen.updates).toFixed(1)} updates/s with ${(seen.entries / seen.updates).toFixed(1)} people each; calculated ${((perPerson(seen.entries) * 13) / 1000).toFixed(2)} kB/s`,
);
if (first && last) console.log(`Server:                 ${(((last.cpu - first.cpu) / spent) * 100).toFixed(1)} % of one core, ${last.mb.toFixed(0)} MB`);
console.log(`Lines lost: ${lost}. This tool was late by ${(lag.percentile(99) / 1e6 - 10).toFixed(0)} ms at worst in 99 % of cases.`);
if (server) {
  await wait(1000);
  console.log(`Everybody gone:         ${usage().mb.toFixed(0)} MB`);
  const gone = once(server, 'exit');
  server.kill('SIGTERM');
  await gone;
}
