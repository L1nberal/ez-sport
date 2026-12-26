import { readServer, type ServerMessage } from '@racket/shared';

/** Pauses between tries, in seconds. The last one is kept. */
const PAUSES = [1, 2, 4, 8, 16, 30] as const;
/** Up to this share is added, so that not everybody comes back at once. */
const SPREAD = 0.3;
/** After this long online the pauses start from the shortest again. */
const STEADY_MS = 10_000;
const PROBE_MS = 5000;
/** The server says something at least every 5 s. */
const SILENCE_MS = 12_000;
/** A page may be out of sight this long before the line is closed. */
const HIDDEN_MS = 30_000;

export interface Line {
  send(data: string | Uint8Array): void;
  close(): void;
}
export interface LineEvents {
  opened(): void;
  heard(data: string | Uint8Array): void;
  closed(): void;
}

export interface ConnectionOptions {
  /** Whether there is a server to talk to. */
  readonly probe: (signal: AbortSignal) => Promise<boolean>;
  readonly open: (events: LineEvents) => Line;
  /** Milliseconds from any start. */
  readonly now: () => number;
  /** Calls later, and gives a way to prevent that. */
  readonly wait: (ms: number, then: () => void) => () => void;
  readonly random: () => number;
  /** The line is open: time to greet. */
  readonly onOpen: () => void;
  readonly onMessage: (message: ServerMessage | Uint8Array) => void;
  readonly onState: () => void;
}

export type ConnectionState = 'alone' | 'joining' | 'online';

export interface Connection {
  readonly state: ConnectionState;
  send(data: string | Uint8Array): void;
  /** The page is out of sight, or back. It begins asleep. */
  sleep(on: boolean): void;
  /** The network is back: try at once. */
  retry(): void;
}

/** One line to the server that heals itself. Without a server it stays `alone` and says nothing. */
export function createConnection({ probe, open, now, wait, random, onOpen, onMessage, onState }: ConnectionOptions): Connection {
  let state: ConnectionState = 'alone';
  let asleep = true;
  let tries = 0;
  let line: Line | null = null;
  let heardAt = 0;
  let welcomedAt = 0;
  /** Counts attempts. Whatever belongs to an older one is ignored. */
  let current = 0;
  const nothing = () => {};
  let cancelRetry = nothing;
  let cancelSilence = nothing;
  let cancelSleep = nothing;
  let abort = nothing;

  const become = (next: ConnectionState) => {
    if (next === state) return;
    state = next;
    onState();
  };

  /** Ends whatever is going on. */
  const drop = () => {
    current++;
    cancelRetry();
    cancelSilence();
    abort();
    cancelRetry = cancelSilence = abort = nothing;
    const old = line;
    line = null;
    old?.close();
    if (state === 'online' && now() - welcomedAt >= STEADY_MS) tries = 0;
    become('alone');
  };
  const lost = () => {
    drop();
    if (asleep) return;
    const pause = PAUSES[Math.min(tries, PAUSES.length - 1)]!;
    tries++;
    cancelRetry = wait(pause * 1000 * (1 + random() * SPREAD), () => void attempt());
  };
  const listen = () => {
    cancelSilence = wait(heardAt + SILENCE_MS - now(), () => (now() - heardAt >= SILENCE_MS ? lost() : listen()));
  };

  const attempt = async () => {
    drop();
    const mine = current;
    become('joining');
    const asking = new AbortController();
    const cancelPatience = wait(PROBE_MS, () => {
      if (mine === current) lost();
    });
    abort = () => {
      cancelPatience();
      asking.abort();
    };
    const found = await probe(asking.signal).catch(() => false);
    if (mine !== current) return;
    cancelPatience();
    abort = nothing;
    if (!found) return lost();
    heardAt = now();
    listen(); // also limits how long opening may take
    try {
      line = open({
        opened: () => {
          if (mine === current) onOpen();
        },
        heard(data) {
          if (mine !== current) return;
          heardAt = now();
          const message = typeof data === 'string' ? readServer(data) : data;
          if (!message) return;
          if (!(message instanceof Uint8Array) && message.t === 'welcome' && state !== 'online') {
            welcomedAt = now();
            become('online');
          }
          onMessage(message);
        },
        closed: () => {
          if (mine === current) lost();
        },
      });
    } catch {
      lost();
    }
  };

  return {
    get state() {
      return state;
    },
    send: (data) => line?.send(data),
    sleep(on) {
      if (on === asleep) return;
      asleep = on;
      cancelSleep();
      cancelSleep = nothing;
      if (on) {
        cancelRetry();
        cancelSleep = wait(HIDDEN_MS, drop);
      } else if (state === 'alone' || (line && now() - heardAt >= SILENCE_MS)) {
        void attempt();
      }
    },
    retry() {
      if (asleep || state === 'online') return;
      tries = 0;
      void attempt();
    },
  };
}
