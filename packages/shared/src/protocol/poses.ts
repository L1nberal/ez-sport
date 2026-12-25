/** Where a person is and what the body does. All that others need to draw them. */
export interface Pose {
  readonly x: number;
  readonly z: number;
  /** Height of the feet above the ground. */
  readonly y: number;
  readonly facing: number;
  readonly grounded: boolean;
}

/** On the wire: x, z (i16, cm), height (u16, cm), facing (i16, a half turn is 32767), flags (u8). */
const POSE_BYTES = 9;
const ENTRY_BYTES = 2 + POSE_BYTES;
const HEAD_BYTES = 4;
const HALF_TURN = 32767;

const limited = (value: number, low: number, high: number) => Math.min(high, Math.max(low, Math.round(value)));

function write(view: DataView, at: number, { x, z, y, facing, grounded }: Pose): void {
  view.setInt16(at, limited(x * 100, -32768, 32767), true);
  view.setInt16(at + 2, limited(z * 100, -32768, 32767), true);
  view.setUint16(at + 4, limited(y * 100, 0, 65535), true);
  view.setInt16(at + 6, limited((facing / Math.PI) * HALF_TURN, -HALF_TURN, HALF_TURN), true);
  view.setUint8(at + 8, grounded ? 1 : 0);
}

function read(view: DataView, at: number): Pose {
  return {
    x: view.getInt16(at, true) / 100,
    z: view.getInt16(at + 2, true) / 100,
    y: view.getUint16(at + 4, true) / 100,
    facing: Math.max(-1, view.getInt16(at + 6, true) / HALF_TURN) * Math.PI,
    grounded: (view.getUint8(at + 8) & 1) === 1,
  };
}

const viewOf = (bytes: Uint8Array) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

/** One's own position, for the server. */
export function packPose(pose: Pose): Uint8Array {
  const bytes = new Uint8Array(POSE_BYTES);
  write(viewOf(bytes), 0, pose);
  return bytes;
}

export const readPose = (bytes: Uint8Array): Pose | null => (bytes.length === POSE_BYTES ? read(viewOf(bytes), 0) : null);

export interface Moved {
  readonly id: number;
  readonly pose: Pose;
}

/** Everybody who moved, for the players. `tick` counts the updates of the server. */
export function packPoses(tick: number, people: readonly Moved[]): Uint8Array {
  const bytes = new Uint8Array(HEAD_BYTES + people.length * ENTRY_BYTES);
  const view = viewOf(bytes);
  view.setUint32(0, tick, true);
  people.forEach(({ id, pose }, i) => {
    const at = HEAD_BYTES + i * ENTRY_BYTES;
    view.setUint16(at, id, true);
    write(view, at + 2, pose);
  });
  return bytes;
}

export function readPoses(bytes: Uint8Array): { readonly tick: number; readonly people: readonly Moved[] } | null {
  const rest = bytes.length - HEAD_BYTES;
  if (rest < 0 || rest % ENTRY_BYTES !== 0) return null;
  const view = viewOf(bytes);
  const people: Moved[] = [];
  for (let at = HEAD_BYTES; at < bytes.length; at += ENTRY_BYTES) people.push({ id: view.getUint16(at, true), pose: read(view, at + 2) });
  return { tick: view.getUint32(0, true), people };
}
