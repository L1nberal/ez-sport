import { type ChildProcess, spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import { type Page, test as base } from '@playwright/test';
import { preview } from 'vite';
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

export interface World {
  /** Another person with their own browser data opens the game. */
  visit(): Promise<Page>;
  start(): Promise<void>;
  stop(): Promise<void>;
}

/** Every test has a game server and a page host of its own, so that nobody else is counted. */
export const test = base.extend<{ world: World }>({
  world: async ({ browser, contextOptions }, use) => {
    const port = await freePort();
    let server: ChildProcess | null = null;
    const start = async () => {
      server = spawn(process.execPath, [SERVER], { env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' }, stdio: ['ignore', 'pipe', 'inherit'] });
      await once(server.stdout!, 'data'); // it says that it listens
    };
    const stop = async () => {
      if (!server) return;
      const gone = once(server, 'exit');
      server.kill('SIGKILL'); // like a crash
      server = null;
      await gone;
    };
    const target = `127.0.0.1:${port}`;
    const host = await preview({
      root: CLIENT,
      logLevel: 'silent',
      preview: { port: await freePort(), strictPort: true, proxy: { '/health': `http://${target}`, '/ws': { target: `ws://${target}`, ws: true } } },
    });
    const contexts: { close(): Promise<void> }[] = [];
    await start();
    try {
      await use({
        start,
        stop,
        async visit() {
          const context = await browser.newContext({ ...contextOptions, baseURL: host.resolvedUrls!.local[0]! });
          contexts.push(context);
          const page = await context.newPage();
          await open(page);
          return page;
        },
      });
    } finally {
      for (const context of contexts) await context.close();
      await stop();
      await host.close();
    }
  },
});

export const online = (page: Page) => page.evaluate(() => window.__game!.online);
