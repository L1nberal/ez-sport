import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { createHttpServer } from './http.ts';

const server = createHttpServer();
let base = '';

beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise((resolve) => server.close(resolve)));

test('GET /health reports the protocol version', async () => {
  const res = await fetch(`${base}/health`);
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ ok: true, protocol: 2, online: 0 });
});

test('anything else is a bare 404', async () => {
  for (const [path, method] of [['/nope', 'GET'], ['/health', 'POST']] as const) {
    const res = await fetch(base + path, { method });
    expect(res.status).toBe(404);
    expect(await res.text()).toBe('');
  }
});
