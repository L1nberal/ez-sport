import { createHttpServer } from './http.ts';

const port = Number(process.env.PORT ?? 2567);
const host = process.env.HOST ?? '0.0.0.0';
const server = createHttpServer();

server.listen(port, host, () => console.log(`Server listening on ${host}:${port}`));

process.on('SIGTERM', () => {
  server.close(() => process.exit(0));
});
