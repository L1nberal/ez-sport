/// <reference types="vite/client" />
import { PROTOCOL_VERSION } from '@racket/shared';
import type { Line, LineEvents } from './connection.ts';

/** The game server: named when the page is built, otherwise the host the page came from. */
const base = () => import.meta.env.VITE_SERVER || window.location.origin;

/** Whether a server for this version of the game answers. Anything else than its answer is a no. `onForeign` hears of a server of another version. */
export async function askServer(signal: AbortSignal, onForeign: () => void): Promise<boolean> {
  try {
    const response = await fetch(new URL('/health', base()), { signal, cache: 'no-store', credentials: 'omit' });
    const answer = (await response.json()) as { ok?: unknown; protocol?: unknown } | null;
    if (!response.ok || answer?.ok !== true) return false;
    if (answer.protocol !== PROTOCOL_VERSION) onForeign();
    return answer.protocol === PROTOCOL_VERSION;
  } catch {
    return false;
  }
}

export function openLine({ opened, heard, closed }: LineEvents): Line {
  const address = new URL('/ws', base());
  address.protocol = address.protocol === 'https:' ? 'wss:' : 'ws:';
  const socket = new WebSocket(address);
  socket.binaryType = 'arraybuffer';
  socket.onopen = opened;
  socket.onmessage = ({ data }: MessageEvent<string | ArrayBuffer>) => heard(typeof data === 'string' ? data : new Uint8Array(data));
  socket.onclose = ({ code }) => closed(code);
  return {
    send(data) {
      if (socket.readyState === WebSocket.OPEN) socket.send(data as string | Uint8Array<ArrayBuffer>);
    },
    close: () => socket.close(),
  };
}
