import { createServer, type Server } from 'node:http';
import { PROTOCOL_VERSION } from '@racket/shared';

/** `online` tells how many people are playing. */
export function createHttpServer(online: () => number = () => 0): Server {
  return createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/health') {
      // The page may live on another host, and nothing here is secret.
      res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-store' });
      res.end(JSON.stringify({ ok: true, protocol: PROTOCOL_VERSION, online: online() }));
      return;
    }
    res.writeHead(404).end();
  });
}
