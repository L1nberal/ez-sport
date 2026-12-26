import { CAMPUS, createPlayer, type MoveInput, type PlayerState, type Pose, stepPlayer, type Step, TICK } from '@racket/shared';
import { expect, test } from 'vitest';
import { Glide } from './glide.ts';

const at = (x: number, z = 0, facing = 0): Pose => ({ x, z, y: 0, facing, grounded: true });

/** Always the same numbers, from 0 up to 1. */
function dice(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

interface Sent extends Step {
  readonly arrives: number;
}
/** Sends `poseAt` ten times a second. `delay` tells how long each one takes; none overtakes another. */
function send(poseAt: (ms: number) => Pose, from: number, to: number, delay: (i: number) => number, start = 0): Sent[] {
  const sent: Sent[] = [];
  let last = 0;
  for (let ms = from, i = 0; ms <= to; ms += 100, i++) {
    last = Math.max(last, ms + delay(i));
    sent.push({ pose: poseAt(ms), time: (ms + start) % 65536, rest: ms + 100 > to, arrives: last });
  }
  return sent;
}
/** Plays the way back at 60 frames a second. */
function play(glide: Glide, sent: readonly Sent[], from: number, to: number) {
  const frames: { ms: number; x: number; y: number; z: number; facing: number; speed: number; grounded: boolean }[] = [];
  let next = 0;
  for (let ms = from; ms <= to; ms += 1000 / 60) {
    while (next < sent.length && sent[next]!.arrives <= ms) glide.add(sent[next]!, sent[next++]!.arrives);
    frames.push({ ms, ...glide.at(ms) });
  }
  return frames;
}
const speeds = (frames: readonly { x: number }[]) => frames.slice(1).map((f, i) => (f.x - frames[i]!.x) * 60);

test.each([[0, 1], [0.02, 0.95]])('on a bad network, with %d of the news very late, a run stays even and never goes back', (late, even) => {
  const random = dice(1);
  const run: number[] = [];
  for (let i = 0; i < 40; i++) {
    const sent = send((ms) => at(-40 + 0.0092 * ms), 0, 8000, () => 40 + random() * 120 + (random() < late ? 300 : 0), 60_000);
    run.push(...speeds(play(new Glide(at(-40)), sent, 0, 9000).filter(({ ms }) => ms > 600 && ms < 8000)));
  }
  expect(Math.min(...run)).toBeGreaterThanOrEqual(0);
  expect(run.filter((v) => Math.abs(v / 9.2 - 1) < 0.15).length / run.length).toBeGreaterThanOrEqual(even);
});

test('the way is played completely and ends where it ended', () => {
  const frames = play(new Glide(at(0)), send((ms) => at(0.0092 * ms), 0, 3000, () => 50), 0, 4000);
  expect(frames.at(-1)).toMatchObject({ x: expect.closeTo(27.6), speed: 0 });
  expect(Math.max(...frames.map((f) => f.x))).toBeLessThan(27.61);
});

test('turning through south takes the short way', () => {
  const facing = (ms: number) => Math.atan2(Math.sin(2.8 + ms * 0.002), Math.cos(2.8 + ms * 0.002));
  const frames = play(new Glide(at(0, 0, 2.8)), send((ms) => at(0, 0, facing(ms)), 0, 400, () => 50), 0, 1000);
  for (const f of frames) expect(Math.cos(f.facing)).toBeLessThan(-0.89);
  for (const f of frames) expect(Math.abs(f.facing)).toBeLessThanOrEqual(Math.PI);
});

test('after five seconds of standing, or two minutes, a run starts at once', () => {
  const glide = new Glide(at(0));
  play(glide, send((ms) => at(0.0092 * ms), 0, 1000, () => 50), 0, 2000);
  for (const [from, x] of [[6000, 9.2], [130_000, 18.4]] as const) {
    const sent = send((ms) => at(x + 0.0092 * (ms - from)), from + 100, from + 1000, () => 50);
    const frames = play(glide, sent, from, from + 2000);
    const run = speeds(frames).filter((v) => v > 0.001);
    expect(run.filter((v) => v < 8.5).length).toBeLessThan(6);
    expect(frames.at(-1)!.x).toBeCloseTo(x + 9.2);
  }
});

test('a jump keeps its height', () => {
  const steps: PlayerState[] = [createPlayer(0, 30)];
  const input: MoveInput = { moveX: 0, moveZ: -1, jump: false };
  for (let i = 1; i <= 240; i++) steps.push(stepPlayer(steps.at(-1)!, { ...input, jump: i === 63 || i === 147 }, CAMPUS, TICK));
  const poseAt = (ms: number) => steps[Math.round(ms / 1000 / TICK)]!;
  const frames = play(new Glide(steps[0]!), send(poseAt, 0, 4000, () => 0), 0, 4250);
  let highest = 0;
  for (const f of frames) {
    const ms = f.ms - 250;
    if (ms < 100) continue;
    const i = Math.min(239, Math.floor(ms / 1000 / TICK + 1e-6));
    const part = ms / 1000 / TICK - i;
    const real = steps[i]!.y + (steps[i + 1]!.y - steps[i]!.y) * part;
    expect(Math.abs(f.y - real), `at ${ms}`).toBeLessThan(0.1);
    highest = Math.max(highest, f.y);
  }
  expect(highest).toBeGreaterThan(1.8);
});

test('without news people run on for a moment, stop, and are never pulled back far', () => {
  const sent = send((ms) => at(0.0092 * ms), 0, 1000, () => 0).map((s) => ({ ...s, rest: false }));
  const frames = play(new Glide(at(0)), sent, 0, 3000);
  expect(frames.at(-1)!.x).toBeCloseTo(9.2 + 0.0092 * 175);
  expect(frames.at(-1)!.speed).toBe(0);
});

test('a leap is a leap, and a long silence is not a slow walk', () => {
  const glide = new Glide(at(0));
  glide.add({ pose: at(1), time: 0, rest: false }, 0);
  glide.add({ pose: at(30), time: 100, rest: false }, 100);
  expect(glide.at(120)).toMatchObject({ x: 30, speed: 0 });
  glide.add({ pose: at(34), time: 4100, rest: false }, 4100);
  expect(glide.at(4120)).toMatchObject({ x: 34, speed: 0 });
});

test('nothing old is played after not being drawn for a while', () => {
  const glide = new Glide(at(0));
  const sent = send((ms) => at(0.0092 * ms), 0, 4000, () => 30);
  play(glide, sent.slice(0, 10), 0, 900);
  for (const step of sent.slice(10)) glide.add(step, step.arrives);
  expect(glide.at(20_000).x).toBeCloseTo(36.8);
  expect(glide.at(20_016).x).toBeCloseTo(36.8);
});

test('a computer that slept does not freeze its player', () => {
  const glide = new Glide(at(0));
  play(glide, send((ms) => at(0.0092 * ms), 0, 1000, () => 50), 0, 2000);
  // Its clock lost twenty seconds.
  const frames = play(glide, send((ms) => at(9.2 + 0.0092 * (ms - 25_000)), 25_100, 26_000, () => 50, 65_536 - 20_000), 24_000, 27_000);
  expect(frames.at(-1)!.x).toBeCloseTo(18.4);
  expect(Math.max(...speeds(frames))).toBeLessThan(12);
});

test('the same object is handed out every time', () => {
  const glide = new Glide(at(0));
  expect(glide.at(0)).toBe(glide.at(16));
});

test.each([1000, 200_000])('somebody who was seen standing walks evenly, also on a page that is open for %d ms', (start) => {
  const glide = new Glide(at(0));
  for (let ms = start - 500; ms < start; ms += 16) glide.at(ms);
  const frames = play(glide, send((ms) => at(((ms - start) / 1000) * 9), start, start + 3000, () => 30, 5000), start, start + 3000);
  const steady = frames.filter((f) => f.ms > start + 600 && f.ms < start + 2500);
  for (const f of steady) expect(f.speed).toBeCloseTo(9, 1);
  for (const v of speeds(steady)) expect(v).toBeCloseTo(9, 0);
});

test('on a new line a person glides over from where they stood', () => {
  const glide = new Glide(at(0));
  play(glide, send((ms) => at(ms / 1000), 0, 1000, () => 30), 0, 3000);
  glide.meet(at(3));
  const frames = play(glide, [], 3017, 4500);
  expect(frames[0]!.x).toBeLessThan(1.6);
  expect(frames.at(-1)!.x).toBeCloseTo(3, 2);
  // Their clock may have started again.
  const later = play(glide, send((ms) => at(3 + (ms - 5000) / 1000), 5000, 7000, () => 30, -4900), 4517, 8000);
  expect(later.at(-1)!.x).toBeCloseTo(5, 2);
  for (const v of speeds(later)) expect(v).toBeLessThan(2);
});

test('after a pause of the network people hurry to where they are, without a leap', () => {
  const pause = (i: number) => (i >= 10 && i < 16 ? 50 + (16 - i) * 100 : 50);
  const frames = play(new Glide(at(0)), send((ms) => at(0.0092 * ms), 0, 4000, pause), 0, 5000);
  expect(Math.max(...speeds(frames))).toBeLessThan(9.2 + 13);
  expect(Math.min(...speeds(frames))).toBeGreaterThanOrEqual(0);
  expect(frames.find((f) => f.ms > 2400)!.x).toBeCloseTo(0.0092 * (2400 - 300), 0);
  expect(frames.at(-1)!.x).toBeCloseTo(36.8);
});

test('news that comes too late, piece by piece, does not make anybody leap', () => {
  const late = (i: number) => (i >= 10 && i < 22 ? 480 : 50);
  const frames = play(new Glide(at(0)), send((ms) => at(0.0092 * ms), 0, 4000, late), 0, 5000);
  expect(Math.max(...speeds(frames))).toBeLessThan(9.2 + 13);
  expect(Math.min(...speeds(frames))).toBeGreaterThanOrEqual(0);
});
