import { VOLUME_MAX } from '@racket/shared';
import type { Store } from '../profile/store.ts';
import { type Cue, type Loop, LOOPS, RATE } from './synth.ts';
import type { Made } from './worker.ts';

/** The same sound again so soon would only be louder. */
const GAP_MS = 45;
const VOICES = 24;
/** How loud each sound is beside the others. */
const LEVELS: Record<Cue | Loop, number> = {
  clear: 0.55, drop: 0.35, smash: 0.95, serve: 0.42, swing: 0.13, net: 0.4, floor: 0.4, feed: 0.35,
  step: 0.11, squeak: 0.07, jump: 0.14, land: 0.26, tap: 0.16, count: 0.3, go: 0.26, good: 0.3, coins: 0.24, munch: 0.35,
  pointMine: 0.28, pointTheirs: 0.24, gameWon: 0.32, gameLost: 0.28, matchWon: 0.36, matchLost: 0.3,
  applause: 0.4, ovation: 0.5, roar: 0.34,
  murmur: 0.1, river: 0.12, fountain: 0.1, fire: 0.4, birds: 0.07, crickets: 0.05,
};

export interface PlayOptions {
  readonly gain?: number;
  /** -1 is left, 1 is right. */
  readonly pan?: number;
  readonly pitch?: number;
}

export interface Sound {
  play(cue: Cue, options?: PlayOptions): void;
  /** What is heard all the time, each from 0 to 1. What is not named fades away. */
  around(levels: Partial<Record<Loop, number>>): void;
  /** Inside a hall everything echoes. */
  inside(on: boolean): void;
  /** The game is hidden or stands still. */
  sleep(on: boolean): void;
  /** For browser tests. */
  readonly state: { readonly running: boolean; readonly ready: number; readonly echo: boolean; readonly loops: number; readonly played: Readonly<Partial<Record<Cue, number>>> };
}

/** The echo, unlike every other sound, must have the rate of the device. */
function atRate(from: AudioBuffer, rate: number): AudioBuffer {
  if (from.sampleRate === rate) return from;
  const to = new AudioBuffer({ length: Math.ceil(from.duration * rate), numberOfChannels: from.numberOfChannels, sampleRate: rate });
  for (let c = 0; c < from.numberOfChannels; c++) {
    const [old, next] = [from.getChannelData(c), to.getChannelData(c)];
    for (let i = 0; i < next.length; i++) {
      const at = (i * from.sampleRate) / rate;
      const k = Math.floor(at);
      next[i] = (old[k] ?? 0) + ((old[k + 1] ?? 0) - (old[k] ?? 0)) * (at - k);
    }
  }
  return to;
}

/** Plays the sounds. Browsers allow that only after the first press, so until then it is silent. */
export function createSound(store: Store): Sound {
  const buffers = new Map<string, AudioBuffer>();
  const played: Partial<Record<Cue, number>> = {};
  const lastAt = new Map<Cue, number>();
  const wanted = new Map<Loop, number>();
  const loops = new Map<Loop, GainNode>();
  let context: AudioContext | null = null;
  let master: GainNode;
  let dry: AudioNode;
  let echo: ConvolverNode;
  let wet: GainNode;
  let voices = 0;
  let asleep = false;
  /** Something was pressed. Before that browsers refuse to play. */
  let pressed = false;
  let hall = false;

  const loudness = () => (store.save.muted ? 0 : (store.save.volume / VOLUME_MAX) ** 1.6);
  const setRoom = () => {
    const buffer = buffers.get('room');
    if (context && buffer && !echo.buffer) echo.buffer = atRate(buffer, context.sampleRate);
  };
  const startLoops = () => {
    if (!context) return;
    for (const name of LOOPS) {
      const buffer = buffers.get(name);
      if (!buffer || loops.has(name)) continue;
      const gain = new GainNode(context, { gain: 0 });
      const source = new AudioBufferSourceNode(context, { buffer, loop: true });
      source.connect(gain).connect(dry);
      source.start();
      loops.set(name, gain);
      gain.gain.setTargetAtTime((wanted.get(name) ?? 0) * LEVELS[name], context.currentTime, 0.6);
    }
  };

  try {
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }: MessageEvent<Made>) => {
      const buffer = new AudioBuffer({ length: data.channels[0]!.length, numberOfChannels: data.channels.length, sampleRate: RATE });
      data.channels.forEach((samples, i) => buffer.copyToChannel(samples, i));
      buffers.set(data.name, buffer);
      if (data.name !== 'room') return startLoops();
      setRoom();
      worker.terminate(); // the room is the last one
    };
    worker.onerror = () => console.warn('No sounds: the worker failed');
  } catch (error) {
    console.warn('No sounds', error);
  }

  const build = () => {
    context = new AudioContext({ latencyHint: 'interactive' });
    master = new GainNode(context, { gain: loudness() });
    // Many sounds at once must not crackle.
    const limit = new DynamicsCompressorNode(context, { threshold: -10, knee: 8, ratio: 10, attack: 0.002, release: 0.14 });
    dry = new GainNode(context);
    echo = new ConvolverNode(context);
    wet = new GainNode(context, { gain: hall ? 0.32 : 0 });
    dry.connect(master);
    echo.connect(wet).connect(master);
    master.connect(limit).connect(context.destination);
    setRoom();
    startLoops();
  };
  const sync = () => {
    if (!context) return;
    const on = pressed && !asleep && loudness() > 0;
    master.gain.setTargetAtTime(loudness(), context.currentTime, 0.03);
    // Without sound the device may rest. A phone call can stop it as well, and then it waits for the next press.
    // Asked every time: `state` still shows the past while an earlier request is under way.
    (on ? context.resume() : context.suspend()).catch(() => {});
  };
  const wake = () => {
    pressed = true;
    if (context?.state !== 'running') sync();
  };
  // Takes over 100 ms, so it happens behind the loading screen and not at the first press.
  try {
    build();
    sync();
  } catch (error) {
    console.warn('No sounds', error);
  }
  for (const type of ['pointerdown', 'pointerup', 'keydown', 'click']) window.addEventListener(type, wake, { capture: true, passive: true });
  store.onChange((save, before) => {
    if (save.volume === before.volume && save.muted === before.muted) return;
    sync();
  });

  const sound: Sound = {
    play(cue, { gain = 1, pan = 0, pitch = 1 } = {}) {
      const buffer = buffers.get(cue);
      const now = performance.now();
      if (!context || context.state !== 'running' || !buffer || voices >= VOICES || now - (lastAt.get(cue) ?? -GAP_MS) < GAP_MS) return;
      lastAt.set(cue, now);
      played[cue] = (played[cue] ?? 0) + 1;
      const source = new AudioBufferSourceNode(context, { buffer, playbackRate: pitch });
      const volume = new GainNode(context, { gain: gain * LEVELS[cue] });
      const place = new StereoPannerNode(context, { pan: Math.max(-1, Math.min(1, pan)) });
      source.connect(volume).connect(place);
      place.connect(dry);
      if (hall) place.connect(echo);
      voices++;
      source.onended = () => {
        voices--;
        place.disconnect();
      };
      source.start();
    },
    around(levels) {
      for (const name of LOOPS) {
        const to = levels[name] ?? 0;
        const from = wanted.get(name) ?? 0;
        if (to === from || (Math.abs(to - from) < 0.02 && to !== 0)) continue;
        wanted.set(name, to);
        if (context) loops.get(name)?.gain.setTargetAtTime(to * LEVELS[name], context.currentTime, name === 'fire' ? 0.12 : 0.6);
      }
    },
    inside(on) {
      hall = on;
      if (context) wet.gain.setTargetAtTime(on ? 0.32 : 0, context.currentTime, 0.1);
    },
    sleep(on) {
      asleep = on;
      sync();
    },
    get state() {
      return { running: context?.state === 'running', ready: buffers.size, echo: context !== null && echo.buffer !== null, loops: loops.size, played: { ...played } };
    },
  };
  // Every button answers.
  window.addEventListener(
    'click',
    (event) => {
      if (event.target instanceof Element && event.target.closest('button, input[type=radio]')) sound.play('tap');
    },
    { capture: true },
  );
  return sound;
}
