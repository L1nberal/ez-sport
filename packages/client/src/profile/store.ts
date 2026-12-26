import { isNewerSave, newSave, parseSave, type Save } from '@racket/shared';

const KEY = 'racket-campus';
const WAIT_MS = 300;
/** Some private windows never answer. */
const PATIENCE_MS = 1000;

/** One place to keep the save. Both functions may throw or reject. */
export interface Slot {
  read(): unknown;
  write(save: Save): unknown;
}

export interface Store {
  readonly save: Save;
  /** False if this browser keeps nothing, or keeps data of a later version of the game. */
  readonly kept: boolean;
  update(change: Partial<Omit<Save, 'version' | 'guestId' | 'savedAt'>>): void;
  /** Resolves when everything is written down. */
  settle(): Promise<void>;
  /** Hears every change, also those made in another tab. */
  onChange(listener: (save: Save, before: Save) => void): void;
}

const localSlot: Slot = {
  read: () => JSON.parse(localStorage.getItem(KEY) ?? 'null') as unknown,
  write: (save) => localStorage.setItem(KEY, JSON.stringify(save)),
};

let database: Promise<IDBDatabase> | null = null;
const openDatabase = () =>
  (database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(KEY, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('save');
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => reject(request.error);
  }));
async function transact(mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest): Promise<unknown> {
  const transaction = (await openDatabase()).transaction('save', mode);
  const request = act(transaction.objectStore('save'));
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = transaction.onerror = () => reject(transaction.error);
  });
}
const databaseSlot: Slot = {
  read: () => transact('readonly', (store) => store.get('player')),
  write: (save) => transact('readwrite', (store) => store.put(save, 'player')),
};

/** Random numbers that cannot be guessed. Works on plain http pages too. */
export const secureRandom = () => crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32;

/** `undefined` if it fails or takes too long. */
async function attempt<T>(act: () => T): Promise<{ value: Awaited<T> } | undefined> {
  try {
    const late = new Promise<undefined>((resolve) => setTimeout(resolve, PATIENCE_MS, undefined));
    return await Promise.race([Promise.resolve(act()).then((value) => ({ value })), late]);
  } catch {
    return undefined;
  }
}

/** Reads the newest save, or makes a new one, and keeps it in two places in case one is lost. */
export async function openStore(slots: readonly Slot[] = [localSlot, databaseSlot], now: () => number = Date.now): Promise<Store> {
  const found = (await Promise.all(slots.map((slot) => attempt(() => slot.read())))).map((result) => result?.value);
  const later = found.some(isNewerSave);
  let save = found
    .map((value) => parseSave(value, secureRandom))
    .reduce<Save | null>((best, next) => (next && (!best || next.savedAt > best.savedAt) ? next : best), null) ?? { ...newSave(secureRandom), savedAt: now() };

  const write = () => (later ? [] : slots.map((slot) => attempt(() => slot.write(save))));
  const kept = (await Promise.all(write())).some((result) => result !== undefined);

  const listeners: ((save: Save, before: Save) => void)[] = [];
  const change = (next: Save) => {
    const before = save;
    save = next;
    for (const listener of listeners) listener(save, before);
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const flush = () => {
    if (timer === undefined) return;
    clearTimeout(timer);
    timer = undefined;
    write();
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', flush);
    window.addEventListener('storage', (event) => {
      if (event.key !== KEY || !event.newValue) return;
      let value: unknown;
      try {
        value = JSON.parse(event.newValue);
      } catch {
        return;
      }
      const other = parseSave(value, secureRandom);
      if (!other || other.savedAt <= save.savedAt) return;
      clearTimeout(timer); // the other tab has already written
      timer = undefined;
      change(other);
    });
  }

  return {
    get save() {
      return save;
    },
    kept,
    update(part) {
      // Always later than before, even if the clock was set back.
      change({ ...save, ...part, savedAt: Math.max(now(), save.savedAt + 1) });
      clearTimeout(timer);
      timer = setTimeout(flush, WAIT_MS);
    },
    async settle() {
      clearTimeout(timer);
      timer = undefined;
      await Promise.all(write());
    },
    onChange: (listener) => void listeners.push(listener),
  };
}
