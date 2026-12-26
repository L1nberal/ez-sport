import { createHttpServer } from './http.ts';
import { LIMITS } from './limits.ts';
import { attachSockets } from './socket.ts';

const port = Number(process.env.PORT ?? 2567);
const host = process.env.HOST ?? '0.0.0.0';
const server = createHttpServer(() => sockets.campus.online);
const sockets = attachSockets(server, {
  origins: (process.env.ALLOWED_ORIGINS ?? '').split(',').map((o) => o.trim()).filter(Boolean),
  limits: { channel: Number(process.env.CHANNEL_SIZE) || LIMITS.channel },
  trustProxy: process.env.TRUST_PROXY === '1',
});

server.listen(port, host, () => console.log(`Server listening on ${host}:${port}`));

process.on('SIGTERM', () => {
  sockets.close();
  server.close(() => process.exit(0));
});
