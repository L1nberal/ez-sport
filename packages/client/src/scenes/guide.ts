import { createLocalSession, createMatch, type MatchEvent, type MatchSession, type MatchState, servePower } from '@racket/shared';
import type { Sound } from '../audio/sound.ts';
import { matchOf, practiceOf } from '../hall/roster.ts';
import { vi } from '../i18n/vi.ts';
import type { Store } from '../profile/store.ts';
import { createMatchGuide, GUIDE_STEPS, type GuideStep } from '../ui/matchGuide.ts';

const RING = { x: 1.6, z: 5 };
const RING_SIZE = 0.6;
/** Seconds to read a word of praise, or what went wrong. */
const PRAISE = 0.9;
const RETRY = 2.2;

export interface Guide {
  readonly active: boolean;
  /** The last card explains the scoring while nothing moves. */
  readonly still: boolean;
  /** A place to walk to. */
  readonly goal: { readonly x: number; readonly z: number } | null;
  start(done: () => void): void;
  skip(): void;
  /** Away without going on. */
  stop(): void;
  heard(events: readonly MatchEvent[], state: MatchState): void;
  tick(dt: number, state: MatchState): void;
}

/** Leads through moving, the three shots, the serve and the scoring, on the court itself. */
export function createGuide(ui: HTMLElement, store: Store, sound: Sound, run: (session: MatchSession) => void): Guide {
  let done: (() => void) | null = null;
  let step: GuideStep = 'move';
  /** What happens after a pause, and when. */
  let next: { readonly act: () => void; left: number } | null = null;
  let last: MatchState | null = null;
  /** Ticks the serve has been held. */
  let charge = 0;

  const finish = () => {
    if (!done) return;
    const after = done;
    stop();
    store.update({ guided: true });
    after();
  };
  const card = createMatchGuide(ui, finish, finish);
  const stop = () => {
    done = next = last = null;
    card.hide();
  };
  const serveMatch = () => {
    charge = 0;
    let config = matchOf(store.save, { mode: 'singles', level: 'easy' });
    while (createMatch(config).score.serving !== 0) config = { ...config, seed: config.seed + 1 };
    run(createLocalSession(config));
  };
  const enter = (to: GuideStep) => {
    step = to;
    next = null;
    card.show(to);
    if (to === 'move') run(createLocalSession(practiceOf(store.save, 'still')));
    if (to === 'clear') run(createLocalSession(practiceOf(store.save), last ? { ...last, age: 0 } : undefined));
    if (to === 'serve') serveMatch();
  };
  const praise = () => {
    if (next) return;
    card.note(vi.guide.good);
    sound.play('good');
    next = { left: PRAISE, act: () => enter(GUIDE_STEPS[GUIDE_STEPS.indexOf(step) + 1]!) };
  };
  const again = (text: string) => {
    if (next) return;
    card.note(text);
    next = {
      left: RETRY,
      act: () => {
        card.note('');
        next = null;
        serveMatch();
      },
    };
  };

  return {
    get active() {
      return done !== null;
    },
    get still() {
      return done !== null && step === 'score';
    },
    get goal() {
      return done && step === 'move' && !next ? RING : null;
    },
    start(after) {
      done = after;
      enter('move');
    },
    skip: finish,
    stop,
    heard(events, state) {
      for (const event of events) {
        if (event.type === 'hit' && event.seat === 0 && (event.kind === step || (step === 'smash' && event.kind === 'drive'))) praise();
        // A serve may be good enough for a point and still be weak: here the bright part counts.
        // Who only watches until the clock serves has not held the button at all.
        if (step === 'serve' && event.type === 'serve' && event.seat === 0) {
          const power = servePower(charge);
          if (power === 1) praise();
          else again(power < 1 ? vi.guide.tooShort : vi.guide.tooLong);
        }
      }
      charge = state.charge?.ticks ?? 0;
    },
    tick(dt, state) {
      if (!done) return;
      last = state;
      const { x, z } = state.bodies[0]!.move;
      if (step === 'move' && Math.hypot(x - RING.x, z - RING.z) < RING_SIZE) praise();
      if (next && (next.left -= dt) <= 0) next.act();
    },
  };
}
