/** The version of this page. The build writes the same into `version.json`. */
export const BUILD: string = import.meta.env.VITE_BUILD ?? 'dev';

const LATER_MS = 30 * 60_000;
/** A server of another version is met again with every try to connect. */
const FOREIGN_MS = 60_000;
/** Loading again so often without any change is enough for one visit. */
const RELOADS = 2;
const PATIENCE_MS = 3000;
const KEY = 'racket-campus-reload';

export interface VersionWatchOptions {
  readonly build: string;
  /** The newest version there is, or null if nobody can tell. */
  readonly ask: () => Promise<string | null>;
  /** Milliseconds from any start. */
  readonly now: () => number;
  readonly wait: (ms: number, then: () => void) => void;
  /** Lives as long as the visit, also when the page is loaded again. May throw. */
  readonly memory: Pick<Storage, 'getItem' | 'setItem'>;
  /** Hears when it may be time to ask the player. */
  readonly onNews: () => void;
}

export interface VersionWatch {
  /** There is a newer version, and the player may be asked. */
  readonly isDue: boolean;
  /** Finds out. True if the player should be asked. `urgent` if something does not work: then "later" no longer counts. */
  check(urgent?: boolean): Promise<boolean>;
  /** A server of another version has answered. */
  foreign(): void;
  /** The player wants to go on for now. */
  later(): void;
  /** To be called right before the page is loaded again. */
  reloading(): void;
}

/** Knows when the page is older than the game. */
export function createVersionWatch({ build, ask, now, wait, memory, onNews }: VersionWatchOptions): VersionWatch {
  let newer = false;
  let quietUntil = -Infinity;
  let foreignAt = -Infinity;
  let asking: Promise<string | null> | null = null;
  let reloads = 0;
  try {
    const told = JSON.parse(memory.getItem(KEY) ?? 'null') as { build?: unknown; times?: unknown } | null;
    if (told?.build === build && typeof told.times === 'number') reloads = told.times;
  } catch {
    // Nothing is kept here. Only the player loads the page again, so this never goes round in circles.
  }

  const watch: VersionWatch = {
    get isDue() {
      return newer && reloads < RELOADS && now() >= quietUntil;
    },
    async check(urgent = false) {
      asking ??= ask()
        .catch(() => null)
        .finally(() => (asking = null));
      const newest = await asking;
      if (newest === null) return false;
      newer = newest !== build;
      if (urgent) quietUntil = -Infinity;
      onNews();
      return watch.isDue;
    },
    foreign() {
      if (now() - foreignAt < FOREIGN_MS) return;
      foreignAt = now();
      void watch.check();
    },
    later() {
      quietUntil = now() + LATER_MS;
      wait(LATER_MS, onNews);
    },
    reloading() {
      try {
        memory.setItem(KEY, JSON.stringify({ build, times: reloads + 1 }));
      } catch {
        // As above.
      }
    },
  };
  return watch;
}

/** What the host of the page says is the newest version. */
export async function askVersion(): Promise<string | null> {
  if (BUILD === 'dev') return null;
  const response = await fetch(new URL('version.json', document.baseURI), { cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(PATIENCE_MS) });
  const answer = (await response.json()) as { build?: unknown } | null;
  return response.ok && typeof answer?.build === 'string' ? answer.build : null;
}
