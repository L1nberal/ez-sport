import { type ChildProcess, spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { type AddressInfo, connect, createServer as createLine, type Server, type Socket } from 'node:net';
import { fileURLToPath } from 'node:url';
import { type Page, test as base } from '@playwright/test';
import { DEFAULT_LOOK, EXPRESSIONS, HAIR_COLORS, HAIR_STYLES, type Look, packStep, type Pose, PROTOCOL_VERSION, SHIRT_COLORS, writeMessage } from '@racket/shared';
import { preview } from 'vite';
import { WebSocket } from 'ws';
import { slowLine } from '../tools/slowLine.ts';
import { open } from './game.ts';

const CLIENT = fileURLToPath(new URL('../packages/client', import.meta.url));
const SERVER = fileURLToPath(new URL('../packages/server/dist/index.js', import.meta.url));

async function freePort(): Promise<number> {
  const server = createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

/** A mobile network in front of the server. */
async function slowDown(to: number): Promise<Server> {
  const ends = (from: Socket, into: Socket) => {
    const later = slowLine();
    from.on('data', (data) => later(() => into.write(data)));
    from.on('close', () => later(() => into.destroy()));
    from.on('error', () => from.destroy());
  };
  const server = createLine((near) => {
    const far = connect(to, '127.0.0.1');
    ends(near, far);
    ends(far, near);
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  return server;
}

/** A player without a page. */
export interface Bot {
  /** Sends its position now, and ten times a second if `path` is given: seconds since then to a place. */
  walk(path: (seconds: number) => Pose): void;
  leave(): Promise<void>;
}

export const at = (x: number, z: number, facing = 0): Pose => ({ x, z, y: 0, facing, grounded: true });
/** Quite different looks for many people. */
export const lookOf = (i: number): Look => ({
  hair: HAIR_STYLES[i % HAIR_STYLES.length]!,
  hairColor: HAIR_COLORS[(i * 3) % HAIR_COLORS.length]!,
  shirt: SHIRT_COLORS[(i * 5 + 1) % SHIRT_COLORS.length]!,
  expression: EXPRESSIONS[(i * 2) % EXPRESSIONS.length]!,
});

export interface World {
  /** Somebody comes without a page. */
  bot(name: string, pose: Pose, look?: Look): Promise<Bot>;
  /** Another person with their own browser data opens the game. */
  visit(): Promise<Page>;
  start(): Promise<void>;
  stop(): Promise<void>;
  /** As an update does: the server says goodbye and starts again. Gives how long it took to stop. */
  restart(): Promise<number>;
}

/** Every test has a game server and a page host of its own, so that nobody else is counted. */
export const test = base.extend<{ world: World; channelSize: number; slow: boolean }>({
  /** Everybody is on a mobile network. */
  slow: [false, { option: true }],
  channelSize: [40, { option: true }],
  world: async ({ browser, contextOptions, channelSize, slow }, use) => {
    const port = await freePort();
    let server: ChildProcess | null = null;
    const start = async () => {
      server = spawn(process.execPath, [SERVER], { env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', CHANNEL_SIZE: String(channelSize) }, stdio: ['ignore', 'pipe', 'inherit'] });
      await once(server.stdout!, 'data'); // it says that it listens
    };
    const stop = async () => {
      if (!server) return;
      const gone = once(server, 'exit');
      server.kill('SIGKILL'); // like a crash
      server = null;
      await gone;
    };
    const network = slow ? await slowDown(port) : null;
    const target = `127.0.0.1:${network ? (network.address() as AddressInfo).port : port}`;
    const host = await preview({
      root: CLIENT,
      logLevel: 'silent',
      preview: { port: await freePort(), strictPort: true, proxy: { '/health': `http://${target}`, '/ws': { target: `ws://${target}`, ws: true } } },
    });
    const lines: WebSocket[] = [];
    const contexts: { close(): Promise<void> }[] = [];
    await start();
    try {
      await use({
        start,
        stop,
        async restart() {
          const from = performance.now();
          const gone = once(server!, 'exit');
          server!.kill('SIGTERM');
          await gone;
          const took = performance.now() - from;
          await start();
          return took;
        },
        async bot(name, pose, look = DEFAULT_LOOK) {
          const line = new WebSocket(`ws://${target}/ws`, { origin: `http://${target}` });
          lines.push(line);
          await once(line, 'open');
          line.send(writeMessage({ t: 'hello', protocol: PROTOCOL_VERSION, build: 'bot', name, look, channel: null, here: true, pose }));
          await once(line, 'message');
          let timer: NodeJS.Timeout | undefined;
          line.on('close', () => clearInterval(timer));
          return {
            walk(path) {
              clearInterval(timer);
              const start = performance.now();
              const tell = () => {
                const ms = performance.now() - start;
                line.send(packStep({ pose: path(ms / 1000), time: ms % 65536, rest: false }));
              };
              tell();
              timer = setInterval(tell, 100);
            },
            async leave() {
              const gone = once(line, 'close');
              line.close();
              await gone;
            },
          };
        },
        async visit() {
          const context = await browser.newContext({ ...contextOptions, baseURL: host.resolvedUrls!.local[0]! });
          contexts.push(context);
          const page = await context.newPage();
          await open(page);
          return page;
        },
      });
    } finally {
      for (const line of lines) line.terminate();
      for (const context of contexts) await context.close();
      await stop();
      await host.close();
      network?.close();
    }
  },
});

export const online = (page: Page) => page.evaluate(() => window.__game!.online);
