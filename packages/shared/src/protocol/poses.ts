/** Where a person is and what the body does. All that others need to draw them. */
export interface Pose {
  readonly x: number;
  readonly z: number;
  /** Height of the feet above the ground. */
  readonly y: number;
  readonly facing: number;
  readonly grounded: boolean;
}

/** A pose at a moment. */
export interface Step {
  readonly pose: Pose;
  /** When, in milliseconds on the clock of whoever moves. Starts again after `STEP_CLOCK`. */
  readonly time: number;
  /** The person stands still, and says nothing until that changes. */
  readonly rest: boolean;
}

export const STEP_CLOCK = 65536;

/** On the wire: x, z (i16, cm), height (u16, cm), facing (i16, a half turn is 32767), flags (u8), time (u16, ms). */
const STEP_BYTES = 11;
const ENTRY_BYTES = 2 + STEP_BYTES;
const HALF_TURN = 32767;

const limited = (value: number, low: number, high: number) => Math.min(high, Math.max(low, Math.round(value)));

function write(view: DataView, at: number, { pose: { x, z, y, facing, grounded }, time, rest }: Step): void {
  view.setInt16(at, limited(x * 100, -32768, 32767), true);
  view.setInt16(at + 2, limited(z * 100, -32768, 32767), true);
  view.setUint16(at + 4, limited(y * 100, 0, 65535), true);
  view.setInt16(at + 6, limited((facing / Math.PI) * HALF_TURN, -HALF_TURN, HALF_TURN), true);
  view.setUint8(at + 8, (grounded ? 1 : 0) | (rest ? 2 : 0));
  view.setUint16(at + 9, Math.round(time) % STEP_CLOCK, true);
}

function read(view: DataView, at: number): Step {
  const flags = view.getUint8(at + 8);
  const pose = {
    x: view.getInt16(at, true) / 100,
    z: view.getInt16(at + 2, true) / 100,
    y: view.getUint16(at + 4, true) / 100,
    facing: Math.max(-1, view.getInt16(at + 6, true) / HALF_TURN) * Math.PI,
    grounded: (flags & 1) === 1,
  };
  return { pose, time: view.getUint16(at + 9, true), rest: (flags & 2) === 2 };
}

const viewOf = (bytes: Uint8Array) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

/** One's own position, for the server. */
export function packStep(step: Step): Uint8Array {
  const bytes = new Uint8Array(STEP_BYTES);
  write(viewOf(bytes), 0, step);
  return bytes;
}

export const readStep = (bytes: Uint8Array): Step | null => (bytes.length === STEP_BYTES ? read(viewOf(bytes), 0) : null);

export interface Moved extends Step {
  readonly id: number;
}

/** Everybody who moved, for the players. */
export function packSteps(people: readonly Moved[]): Uint8Array {
  const bytes = new Uint8Array(people.length * ENTRY_BYTES);
  const view = viewOf(bytes);
  people.forEach((moved, i) => {
    const at = i * ENTRY_BYTES;
    view.setUint16(at, moved.id, true);
    write(view, at + 2, moved);
  });
  return bytes;
}

export function readSteps(bytes: Uint8Array): readonly Moved[] | null {
  if (bytes.length === 0 || bytes.length % ENTRY_BYTES !== 0) return null;
  const view = viewOf(bytes);
  const people: Moved[] = [];
  for (let at = 0; at < bytes.length; at += ENTRY_BYTES) people.push({ id: view.getUint16(at, true), ...read(view, at + 2) });
  return people;
}
