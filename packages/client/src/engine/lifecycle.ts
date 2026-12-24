import type { View } from './renderer.ts';

/** How long the browser gets to bring back lost graphics before they are rebuilt anyway. */
const RESTORE_MS = 3000;
/** Longer than this means that the new graphics do not work either. */
const BUILD_MS = 15_000;
const ATTEMPTS = 2;

export interface LifecycleOptions {
  /** Creates fresh graphics and prepares them. Rejects if that is impossible. */
  build(onLost: () => void): Promise<View>;
  /** Everything is in order: start drawing. */
  start(): void;
  /** Hidden or without graphics: stop drawing and let go of all input. */
  stop(): void;
  readonly notice: {
    recovering(): void;
    failed(retry: () => void): void;
    hide(): void;
  };
}

export interface Lifecycle {
  /** Creates the first graphics. Resolves when the game runs, however many tries that takes. */
  begin(): Promise<void>;
}

const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));
const untilVisible = () =>
  new Promise<void>((resolve) => {
    const check = () => {
      if (document.hidden) return;
      document.removeEventListener('visibilitychange', check);
      resolve();
    };
    document.addEventListener('visibilitychange', check);
    check();
  });

/** Pauses while the page is hidden, and rebuilds the graphics whenever the browser takes them away. */
export function createLifecycle({ build, start, stop, notice }: LifecycleOptions): Lifecycle {
  let view: View | null = null;
  let hidden = document.hidden;
  let running = false;

  const sync = () => {
    const should = view !== null && !hidden;
    if (should === running) return;
    running = should;
    if (should) start();
    else stop();
  };
  const update = (isHidden: boolean) => {
    hidden = isHidden;
    sync();
  };
  document.addEventListener('visibilitychange', () => update(document.hidden));
  window.addEventListener('pagehide', () => update(true));
  window.addEventListener('pageshow', () => update(document.hidden)); // also when "back" revives the page

  const attempt = async (): Promise<boolean> => {
    let made: View | null = null;
    let lost = false;
    try {
      const next = await Promise.race([
        build(() => {
          if (made && view === made) void recover(made);
          else lost = true; // before it was ever used
        }),
        wait(BUILD_MS).then(() => null),
      ]);
      if (!next || lost) return false;
      made = next;
      view = next;
      return true;
    } catch (error) {
      console.warn('The graphics could not be created', error);
      return false;
    }
  };

  const tryAll = async (): Promise<void> => {
    for (let i = 0; i < ATTEMPTS; i++) {
      await untilVisible();
      if (i > 0) await wait(500);
      if (!(await attempt())) continue;
      notice.hide();
      sync();
      return;
    }
    await new Promise<void>((resolve) => notice.failed(resolve));
    notice.recovering();
    return tryAll();
  };

  const recover = async (old: View): Promise<void> => {
    view = null;
    sync();
    notice.recovering();
    const restored = new Promise<void>((resolve) =>
      old.canvas.addEventListener('webglcontextrestored', () => resolve(), { once: true }),
    );
    await untilVisible();
    await Promise.race([restored, wait(RESTORE_MS)]);
    old.dispose();
    await tryAll();
  };

  return { begin: tryAll };
}
