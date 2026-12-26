/** In milliseconds. */
export interface Slowness {
  readonly delay: number;
  /** Up to this much more, at random. */
  readonly jitter: number;
  /** Now and then, about this often, nothing gets through for a moment. */
  readonly pauseEvery: number;
  readonly pause: number;
}
export const MOBILE: Slowness = { delay: 100, jitter: 40, pauseEvery: 8000, pause: 400 };

/** One direction of a mobile network: whatever is handed in is done later, unevenly, but in order. */
export function slowLine({ delay, jitter, pauseEvery, pause }: Slowness = MOBILE, random: () => number = Math.random): (act: () => void) => void {
  const waiting: { readonly at: number; readonly act: () => void }[] = [];
  const untilNext = () => pauseEvery * (0.5 + random());
  let nextPause = performance.now() + untilNext();
  let open = 0;
  let last = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const release = () => {
    timer = undefined;
    while (waiting.length > 0 && waiting[0]!.at <= performance.now()) waiting.shift()!.act();
    if (waiting.length > 0) timer = setTimeout(release, Math.max(1, waiting[0]!.at - performance.now()));
  };
  return (act) => {
    const now = performance.now();
    if (now >= nextPause) {
      open = now + pause;
      nextPause = open + untilNext();
    }
    last = Math.max(last, now + delay + random() * jitter, open + delay);
    waiting.push({ at: last, act });
    timer ??= setTimeout(release, last - now);
  };
}
