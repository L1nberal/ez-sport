import { CUES, LOOPS, makeRoom, makeSound } from './synth.ts';

export type Made = { readonly name: string; readonly channels: readonly Float32Array<ArrayBuffer>[] };

/** Working out the sounds takes a moment, so it happens beside the game. */
const send = (made: Made) => (self as unknown as Worker).postMessage(made, made.channels.map((c) => c.buffer));
for (const name of [...CUES, ...LOOPS]) send({ name, channels: [makeSound(name)] });
send({ name: 'room', channels: makeRoom() });
