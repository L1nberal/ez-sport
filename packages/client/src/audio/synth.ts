/** Every sound of the game, worked out from sine waves and noise. No recordings. Runs in a worker. */
export const RATE = 32_000;

type Random = () => number;
type Wave = (t: number) => number;

const TAU = Math.PI * 2;
/** Falls to about a third after `time` seconds. */
const fall = (t: number, time: number) => (t < 0 ? 0 : Math.exp(-t / time));
const rise = (t: number, time: number) => Math.min(1, Math.max(0, t / time));
const hump = (t: number, length: number) => (t <= 0 || t >= length ? 0 : Math.sin((Math.PI * t) / length) ** 2);

function bake(seconds: number, wave: Wave): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.round(seconds * RATE));
  for (let i = 0; i < out.length; i++) out[i] = wave(i / RATE);
  return out;
}

/** Noise around a pitch, which may move. A higher `q` sounds more like a tone. */
function band(random: Random, q: number): (frequency: number) => number {
  let low = 0;
  let mid = 0;
  return (frequency) => {
    const f = 2 * Math.sin((Math.PI * Math.min(frequency, RATE / 7)) / RATE);
    low += f * mid;
    mid += f * (random() * 2 - 1 - low - mid / q);
    return mid / Math.sqrt(q);
  };
}

/** A tone whose pitch may move without clicks. */
function tone(): (frequency: number) => number {
  let phase = 0;
  return (frequency) => Math.sin((phase += (TAU * frequency) / RATE));
}

/** A soft bell. */
const bell = (t: number, pitch: number, length: number) =>
  t < 0 ? 0 : rise(t, 0.004) * (Math.sin(TAU * pitch * t) * fall(t, length) + 0.35 * Math.sin(TAU * pitch * 2 * t) * fall(t, length * 0.5) + 0.12 * Math.sin(TAU * pitch * 3.01 * t) * fall(t, length * 0.25));

const melody = (notes: readonly (readonly [at: number, pitch: number, length: number])[], seconds: number) =>
  bake(seconds, (t) => notes.reduce((sum, [at, pitch, length]) => sum + bell(t - at, pitch, length), 0));

/** Shuttle on strings: a short ring, the snap of the strings, and the weight behind it. */
function strings(random: Random, pitch: number, ring: number, snap: number, weight: number, seconds: number) {
  const noise = band(random, 1.2);
  const body = tone();
  const thump = tone();
  return bake(
    seconds,
    (t) => Math.tanh(1.6 * (
      body(pitch * (1 + 0.35 * fall(t, 0.008))) * fall(t, ring) * 0.7 +
      Math.sin(TAU * pitch * 2.4 * t) * fall(t, ring * 0.4) * 0.25 +
      noise(2600) * fall(t, 0.009 + snap * 0.012) * snap * 3 +
      thump(80 + 130 * fall(t, 0.025)) * fall(t, 0.05) * weight)),
  );
}

/** Many hands. `shape` says how many clap at a moment, from 0 to 1. */
function claps(random: Random, seconds: number, perSecond: number, shape: Wave) {
  const out = new Float32Array(Math.round(seconds * RATE));
  for (let n = 0; n < seconds * perSecond; n++) {
    const at = random() * seconds;
    if (random() > shape(at)) continue;
    const noise = band(random, 1.6);
    const pitch = 900 + random() * 1500;
    const loud = 0.3 + random() * 0.7;
    const start = Math.floor(at * RATE);
    const length = Math.min(Math.round(0.035 * RATE), out.length - start);
    for (let i = 0; i < length; i++) out[start + i]! += noise(pitch) * fall(i / RATE, 0.007) * loud;
  }
  return out;
}

/** Voices that cannot be told apart: noise at the pitches of an open mouth. */
function voices(random: Random): (open: number) => number {
  const parts = [band(random, 5), band(random, 6), band(random, 7)];
  return (open) => parts[0]!(380 + 260 * open) + parts[1]!(800 + 350 * open) * 0.7 + parts[2]!(2300 + 300 * open) * 0.16;
}

/** Makes the end run into the beginning. */
function loop(seconds: number, wave: Wave): Float32Array<ArrayBuffer> {
  const blend = 0.5;
  const long = bake(seconds + blend, wave);
  const out = long.slice(0, Math.round(seconds * RATE));
  const over = long.length - out.length;
  for (let i = 0; i < over; i++) {
    const t = i / over;
    out[i] = out[i]! * Math.sqrt(t) + long[out.length + i]! * Math.sqrt(1 - t);
  }
  return out;
}

const CUE_MAKERS = {
  clear: (r: Random) => strings(r, 640, 0.036, 0.55, 0.55, 0.3),
  drop: (r: Random) => strings(r, 820, 0.022, 0.2, 0.15, 0.2),
  smash: (r: Random) => strings(r, 470, 0.05, 1.3, 1.5, 0.45),
  serve: (r: Random) => strings(r, 720, 0.03, 0.35, 0.3, 0.25),
  swing(r: Random) {
    const noise = band(r, 2.2);
    return bake(0.2, (t) => noise(450 + 1300 * hump(t, 0.2)) * hump(t, 0.19));
  },
  net(r: Random) {
    const [cloth, thump] = [band(r, 0.9), tone()];
    return bake(0.4, (t) => cloth(1500 - 1800 * t) * (fall(t, 0.05) + 0.4 * hump(t - 0.05, 0.25)) * 0.8 + thump(150) * fall(t, 0.035));
  },
  /** Cork on wood, and a small hop after it. */
  floor(r: Random) {
    const noise = band(r, 1);
    const tap = (t: number) => (t < 0 ? 0 : (Math.sin(TAU * 310 * t) + 0.5 * Math.sin(TAU * 790 * t)) * fall(t, 0.018));
    return bake(0.3, (t) => tap(t) + tap(t - 0.1) * 0.35 + tap(t - 0.16) * 0.15 + noise(1800) * fall(t, 0.008));
  },
  feed(r: Random) {
    const [pop, air] = [tone(), band(r, 1)];
    return bake(0.18, (t) => pop(140 + 1500 * t) * fall(t, 0.03) + air(1200) * fall(t, 0.03) * 0.5);
  },
  step(r: Random) {
    const [noise, low] = [band(r, 0.9), tone()];
    return bake(0.12, (t) => noise(750) * hump(t, 0.05) + low(95) * fall(t, 0.02) * 0.5);
  },
  squeak(r: Random) {
    const [rubber, noise] = [tone(), band(r, 8)];
    return bake(0.13, (t) => (rubber(1750 + 5000 * t + 60 * Math.sin(t * 900)) * 0.6 + noise(2300)) * hump(t, 0.11));
  },
  jump(r: Random) {
    const noise = band(r, 1.6);
    return bake(0.2, (t) => noise(400 + 3000 * t) * hump(t, 0.18));
  },
  land(r: Random) {
    const [low, noise] = [tone(), band(r, 0.8)];
    return bake(0.22, (t) => low(70 + 60 * fall(t, 0.03)) * fall(t, 0.045) + noise(600) * fall(t, 0.02) * 0.7);
  },
  tap: () => bake(0.08, (t) => Math.sin(TAU * 880 * t) * fall(t, 0.012) + 0.4 * Math.sin(TAU * 1760 * t) * fall(t, 0.006)),
  count: () => bake(0.2, (t) => (Math.sin(TAU * 620 * t) + 0.4 * Math.sin(TAU * 1550 * t)) * fall(t, 0.035)),
  go: () => melody([[0, 880, 0.18], [0, 1318.5, 0.16]], 0.7),
  good: () => melody([[0, 784, 0.14], [0.09, 1046.5, 0.22]], 0.9),
  coins: () => melody([[0, 1568, 0.09], [0.08, 2093, 0.13], [0.17, 2637, 0.2]], 0.8),
  munch(r: Random) {
    const noise = band(r, 1.1);
    return bake(0.8, (t) => [0, 0.22, 0.45].reduce((sum, at) => sum + noise(900 + 500 * at) * hump(t - at, 0.12) * (0.4 + 0.6 * r()), 0));
  },
  pointMine: () => melody([[0, 659.3, 0.2], [0.11, 987.8, 0.32]], 1.2),
  pointTheirs: () => melody([[0, 493.9, 0.18], [0.13, 392, 0.26]], 1),
  gameWon: () => melody([[0, 523.3, 0.2], [0.12, 659.3, 0.2], [0.24, 784, 0.24], [0.4, 1046.5, 0.5]], 2),
  gameLost: () => melody([[0, 523.3, 0.22], [0.18, 440, 0.24], [0.36, 349.2, 0.45]], 1.8),
  matchWon: () =>
    melody([[0, 523.3, 0.2], [0.13, 659.3, 0.2], [0.26, 784, 0.2], [0.42, 1046.5, 0.3], [0.62, 880, 0.24], [0.8, 1046.5, 0.7], [0.8, 1318.5, 0.7], [0.8, 784, 0.7]], 3),
  matchLost: () => melody([[0, 440, 0.3], [0.24, 392, 0.3], [0.48, 329.6, 0.35], [0.76, 261.6, 0.7]], 2.6),
  applause: (r: Random) => claps(r, 2.6, 170, (t) => rise(t, 0.35) * Math.min(1, (2.6 - t) / 1.7) ** 1.5),
  ovation: (r: Random) => claps(r, 6, 280, (t) => rise(t, 0.4) * Math.min(1, (6 - t) / 3.2) ** 1.4),
  roar(r: Random) {
    const crowd = voices(r);
    return bake(2.2, (t) => crowd(Math.min(1, t * 2.4)) * rise(t, 0.16) * Math.min(1, (2.2 - t) / 1.6) ** 1.6);
  },
} as const;

/** Small animals of a tropical garden: `at` and `pitch` of each call are scattered over the loop. */
function calls(random: Random, seconds: number, count: number, call: (t: number, pitch: number) => number, length: number) {
  const out = new Float32Array(Math.round(seconds * RATE));
  for (let n = 0; n < count; n++) {
    const start = Math.floor(((n + random() * 0.8) / count) * (seconds - length) * RATE);
    const pitch = 0.85 + random() * 0.4;
    const loud = 0.35 + random() * 0.65;
    for (let i = 0; i < length * RATE; i++) out[start + i]! += call(i / RATE, pitch) * loud;
  }
  return out;
}

const LOOP_MAKERS = {
  murmur(r: Random) {
    const crowd = voices(r);
    return loop(7, (t) => crowd(0.35 + 0.25 * Math.sin(t * 2.1)) * (0.7 + 0.3 * Math.sin(t * 1.3) * Math.sin(t * 3.7)));
  },
  river(r: Random) {
    const [deep, wash] = [band(r, 0.7), band(r, 0.7)];
    return loop(9, (t) => deep(170) + wash(520) * (0.45 + 0.3 * Math.sin((TAU * t) / 4.5)));
  },
  fountain(r: Random) {
    const [splash, fine] = [band(r, 0.8), band(r, 0.8)];
    return loop(5, () => splash(1100) + fine(3600) * 0.5);
  },
  fire(r: Random) {
    const [roar, hiss] = [band(r, 0.8), band(r, 0.8)];
    return loop(4, (t) => roar(160) * (1.2 + 0.4 * Math.sin(t * 31) * Math.sin(t * 13)) + hiss(850) * 0.4);
  },
  birds: (r: Random) =>
    calls(r, 13, 12, (t, p) => [0, 0.13, 0.24].reduce((sum, at) => sum + Math.sin(TAU * p * (2900 * (t - at) + 5200 * (t - at) ** 2)) * hump(t - at, 0.09), 0), 0.4),
  crickets: (r: Random) => calls(r, 7, 9, (t, p) => Math.sin(TAU * (3700 + 500 * p) * t) * hump(t % 0.045, 0.032) * hump(t, 0.55), 0.6),
} as const;

export type Cue = keyof typeof CUE_MAKERS;
export type Loop = keyof typeof LOOP_MAKERS;
export const CUES = Object.keys(CUE_MAKERS) as Cue[];
export const LOOPS = Object.keys(LOOP_MAKERS) as Loop[];

/** Always the same numbers, so that every visit sounds alike. */
function seeded(seed: number): Random {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) | 0;
    return (s >>> 0) / 2 ** 32;
  };
}

/** The loudest moment of every sound is alike; how loud it is played is decided elsewhere. */
function level(samples: Float32Array<ArrayBuffer>, ending: boolean): Float32Array<ArrayBuffer> {
  let peak = 0;
  for (const s of samples) peak = Math.max(peak, Math.abs(s));
  const gain = peak > 0 ? 0.9 / peak : 0;
  const fade = 0.012 * RATE;
  for (let i = 0; i < samples.length; i++) samples[i]! *= gain * (ending ? Math.min(1, i / 16, (samples.length - 1 - i) / fade) : 1);
  return samples;
}

export function makeSound(name: Cue | Loop): Float32Array<ArrayBuffer> {
  const index = [...CUES, ...LOOPS].indexOf(name);
  const random = seeded(9176 + index * 7919);
  return name in CUE_MAKERS ? level(CUE_MAKERS[name as Cue](random), true) : level(LOOP_MAKERS[name as Loop](random), false);
}

/** How a hall answers, for both ears. */
export function makeRoom(): [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>] {
  const side = (seed: number) => {
    const random = seeded(seed);
    let soft = 0;
    // High notes die first.
    return bake(1.1, (t) => (soft += ((random() * 2 - 1) * fall(t - 0.012, 0.2) - soft) * (0.25 + 0.5 * fall(t, 0.15))));
  };
  return [side(51), side(87)];
}
