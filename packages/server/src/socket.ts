import { randomBytes } from 'node:crypto';
import type { IncomingMessage, Server } from 'node:http';
import type { Duplex } from 'node:stream';
import { readClient, readStep, type Refusal, writeMessage } from '@racket/shared';
import { type RawData, type WebSocket, WebSocketServer } from 'ws';
import { type Campus, createCampus, TICK_MS } from './campus.ts';
import { Addresses, Allowance, CLOSE, type Limits, LIMITS } from './limits.ts';

export interface SocketOptions {
  /** Pages of other hosts that may connect, such as "https://example.com". The own host always may. */
  readonly origins?: readonly string[];
  /** The header in which the proxy in front says where a visitor comes from. Only one that visitors cannot write themselves. */
  readonly addressHeader?: string;
  readonly limits?: Partial<Limits>;
}

export interface Sockets {
  readonly campus: Campus;
  /** Lets nobody in any more, and tells everybody to come back soon. */
  close(): void;
}

const random = () => randomBytes(4).readUInt32LE() / 2 ** 32;

function hostOf(origin: string): string | null {
  try {
    return new URL(origin).host;
  } catch {
    return null;
  }
}

function refuse(socket: Duplex, status: string): void {
  socket.once('finish', () => socket.destroy()); // do not wait for the other side to hang up
  socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
}

const bytesOf = (data: RawData): Uint8Array => (Array.isArray(data) ? Buffer.concat(data) : data instanceof ArrayBuffer ? new Uint8Array(data) : data);

/** An error of one visitor must never end the server for all. */
function guard(what: string, act: () => void, failed = () => {}): void {
  try {
    act();
  } catch (error) {
    console.error(`${what} failed`, error);
    failed();
  }
}

/** Connects browsers to the campus, at `/ws`. Whatever one visitor sends can only end their own line. */
export function attachSockets(server: Server, { origins = [], addressHeader, limits: changed = {} }: SocketOptions = {}): Sockets {
  const limits: Limits = { ...LIMITS, ...changed };
  const now = () => performance.now();
  const addresses = new Addresses(limits.linesPerAddress);
  const players = new Map<number, WebSocket>();
  const answered = new WeakSet<WebSocket>();
  const missed = new WeakMap<WebSocket, number>();

  const campus = createCampus({
    size: limits.channel,
    random,
    now,
    send(id, data) {
      const line = players.get(id) ?? arriving;
      if (!line || line.readyState !== line.OPEN) return;
      if (line.bufferedAmount > limits.deadBytes) line.terminate();
      // Newer positions will follow, but every text counts.
      else if (typeof data === 'string' || line.bufferedAmount <= limits.slowBytes) line.send(data);
    },
  });
  /** The line of somebody who is being let in and has no number yet. */
  let arriving: WebSocket | null = null;
  let closing = false;

  const sockets = new WebSocketServer({ noServer: true, maxPayload: limits.messageBytes, perMessageDeflate: false });

  const allowed = ({ headers: { origin, host } }: IncomingMessage) => origin !== undefined && (origins.includes(origin) || hostOf(origin) === host);
  const addressOf = (request: IncomingMessage) => {
    const told = addressHeader ? request.headers[addressHeader.toLowerCase()] : undefined;
    return typeof told === 'string' ? told : (request.socket.remoteAddress ?? '');
  };

  const greet = (line: WebSocket) => {
    let id: number | null = null;
    const messages = new Allowance(limits.messagesPerSecond, limits.messagesAtOnce, now());
    const patience = setTimeout(() => line.terminate(), limits.helloMs);
    const turnAway = (why: Refusal, code: number) => {
      line.send(writeMessage({ t: 'refused', why }));
      line.close(code);
    };
    const allow = () => {
      if (line.readyState !== line.OPEN) return false;
      if (messages.take(now())) return true;
      line.close(CLOSE.flood);
      return false;
    };

    const hear = (data: RawData, isBinary: boolean) => {
      const bytes = bytesOf(data);
      if (isBinary) {
        const step = readStep(bytes);
        if (!step || id === null) line.close(CLOSE.nonsense);
        else campus.move(id, step);
        return;
      }
      const message = readClient(bytes.toString());
      if (!message || (id === null) !== (message.t === 'hello' || message.t === 'foreign')) {
        line.close(CLOSE.nonsense);
        return;
      }
      switch (message.t) {
        case 'foreign':
          turnAway('outdated', CLOSE.outdated);
          break;
        case 'hello':
          clearTimeout(patience);
          if (campus.online >= limits.lines) {
            turnAway('busy', CLOSE.busy);
            break;
          }
          arriving = line;
          try {
            id = campus.enter(message, message.channel);
          } finally {
            arriving = null;
          }
          players.set(id, line);
          break;
        case 'me':
          campus.change(id!, message.name, message.look);
          break;
        case 'here':
          campus.back(id!, message.pose);
          break;
        case 'away':
          campus.away(id!);
          break;
        case 'go':
          campus.go(id!, message.channel);
          break;
      }
    };
    line.on('message', (data, isBinary) => {
      if (!allow()) return;
      guard('A message', () => hear(data, isBinary), () => line.terminate());
    });
    line.on('ping', allow);
    line.on('pong', () => answered.add(line));
    line.on('error', () => line.terminate());
    line.on('close', () => {
      clearTimeout(patience);
      if (id === null) return;
      const gone = id;
      players.delete(gone);
      guard('A farewell', () => campus.leave(gone));
    });
  };

  server.on('upgrade', (request: IncomingMessage, socket: Duplex, head: Buffer) => {
    socket.on('error', () => socket.destroy());
    if (closing) return refuse(socket, '503 Service Unavailable');
    if (request.url?.split('?')[0] !== '/ws') return refuse(socket, '404 Not Found');
    if (!allowed(request)) return refuse(socket, '403 Forbidden');
    // A few more than there are places, so that they can be told why.
    if (sockets.clients.size >= limits.lines + 20) return refuse(socket, '503 Service Unavailable');
    const address = addressOf(request);
    if (!addresses.add(address)) return refuse(socket, '429 Too Many Requests');
    socket.once('close', () => addresses.remove(address));
    guard('An arrival', () => sockets.handleUpgrade(request, socket, head, greet), () => socket.destroy());
  });

  const ticking = setInterval(() => guard('A tick', campus.tick), TICK_MS);
  const pinging = setInterval(() => {
    for (const line of sockets.clients) {
      const silent = answered.delete(line) ? 0 : (missed.get(line) ?? 0) + 1;
      missed.set(line, silent);
      // The first round has nothing to answer yet.
      if (silent > 2) line.terminate();
      else line.ping();
    }
  }, limits.pingMs);

  return {
    campus,
    close() {
      closing = true;
      clearInterval(ticking);
      clearInterval(pinging);
      for (const line of sockets.clients) {
        line.close(CLOSE.restart);
        setTimeout(() => line.terminate(), 1000).unref();
      }
      sockets.close();
    },
  };
}
