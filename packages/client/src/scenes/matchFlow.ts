import { createLocalSession, matchCoins, type MatchEvent, type MatchSession, type MatchState, servingSeat } from '@racket/shared';
import { type Choice, matchOf, practiceOf } from '../hall/roster.ts';
import { vi } from '../i18n/vi.ts';
import { createCallBanner } from '../ui/callBanner.ts';
import { createHallBar } from '../ui/hallBar.ts';
import { createPausePanel } from '../ui/pausePanel.ts';
import { createResultPanel, type Result } from '../ui/resultPanel.ts';
import { createScoreboard } from '../ui/scoreboard.ts';
import { createSoundControl } from '../ui/soundControl.ts';
import { createServeMeter } from '../ui/serveMeter.ts';
import { createGuide } from './guide.ts';
import type { Shell } from './place.ts';

/** Seconds for each number before play goes on. */
const COUNT = 0.7;
const CALL = 1.5;

export interface MatchFlow {
  /** The simulation stands still. */
  readonly halted: boolean;
  readonly goal: { readonly x: number; readonly z: number } | null;
  begin(choice: Choice | 'practice'): void;
  /** Something outside the game covers it, or has gone again. */
  covered(on: boolean): void;
  escape(): void;
  heard(events: readonly MatchEvent[], state: MatchState): void;
  tick(dt: number): void;
  /** Nothing is left on the screen. */
  stop(): void;
  readonly idle: boolean;
}

/** What surrounds the rallies: guide, score, calls, breaks and the result. `run` puts a session on the court. */
export function createMatchFlow(shell: Shell, run: (session: MatchSession) => void, settle: () => void, leave: () => void): MatchFlow {
  const { ui, store, sound } = shell;
  let kind: 'idle' | 'practice' | 'match' = 'idle';
  let choice: Choice = { mode: 'singles', level: 'easy' };
  /** The match, also while the guide has the court. */
  let match: MatchSession | null = null;
  /** The session on the court. */
  let current: MatchSession | null = null;
  let result: Result | null = null;
  let shown = false;
  let covered = false;
  /** Seconds until play goes on. */
  let count = 0;

  const board = createScoreboard(ui);
  const call = createCallBanner(ui);
  const meter = createServeMeter(ui);
  const put = (session: MatchSession) => {
    current = session;
    run(session);
  };
  const guide = createGuide(ui, store, sound, put);

  const goOut = () => {
    stop();
    leave();
  };
  const bar = createHallBar(ui, goOut, () => stopPlay());

  const start = () => {
    result = null;
    shown = false;
    count = 0;
    match = createLocalSession(matchOf(store.save, choice));
    put(match);
    board.show(match.state.config, match.state.score);
    bar.show('match');
  };
  /** Decides the match once. Coins are added at that moment, so that nothing can happen in between. */
  const decide = (gaveUp: boolean) => {
    if (result || !match) return;
    const { score, config, longestRally, fastestSmash } = match.state;
    const won = !gaveUp && score.winner === 0;
    const coins = gaveUp ? 0 : matchCoins(choice.level, won);
    if (coins > 0) store.update({ coins: store.save.coins + coins });
    const names = ([0, 1] as const).map((side) => config.seats.filter((s) => s.side === side).map((s) => s.name).join(` ${vi.match.and} `));
    const unfinished = gaveUp && score.points[0] + score.points[1] > 0 ? [score.points] : [];
    result = { won, gaveUp, coins, longestRally, names: [names[0]!, names[1]!], games: [...score.history, ...unfinished], smash: Math.round(fastestSmash[0] * 3.6) };
  };
  const showResult = () => {
    if (!result || covered) return;
    if (!shown && result.coins > 0) window.setTimeout(() => sound.play('coins'), 900);
    shown = true;
    call.hide();
    meter.show(null);
    results.open(result);
  };

  const stopPlay = () => {
    if (kind !== 'match' || guide.active || result || pause.isOpen) return;
    count = 0;
    call.hide();
    pause.open();
  };
  const goOn = () => {
    count = 3 * COUNT;
    settle();
  };
  const pause = createPausePanel(ui, createSoundControl(store, sound), (answer) => {
    if (answer === 'resume') goOn();
    if (answer === 'giveUp') {
      decide(true);
      showResult();
    }
    if (answer === 'guide') {
      board.hide();
      guide.start(() => {
        put(match!);
        board.show(match!.state.config, match!.state.score);
        pause.open();
      });
    }
  });
  const results = createResultPanel(ui, (answer) => {
    if (answer === 'again') start();
    else goOut();
  });

  const stop = () => {
    kind = 'idle';
    match = null;
    result = null;
    shown = covered = false;
    count = 0;
    guide.stop();
    pause.hide();
    results.hide();
    board.hide();
    call.hide();
    meter.show(null);
    bar.hide();
  };

  const announce = (events: readonly MatchEvent[], state: MatchState) => {
    for (const event of events) {
      if (event.type === 'point') {
        const mine = event.winner === 0;
        const rival = state.config.seats.find((s) => s.side === 1)!.name;
        call.show(vi.match.reasons[event.reason], mine ? vi.match.pointMine : `${vi.match.pointFor} ${rival}`, mine ? 'good' : 'bad', CALL);
        bar.hideHints();
      }
      if (event.type === 'game' && state.score.winner === null) {
        const mine = event.winner === 0;
        call.show(mine ? vi.match.gameWon : vi.match.gameLost, `${event.points[0]} – ${event.points[1]}`, mine ? 'good' : 'bad', CALL);
      }
      if (event.type === 'over') decide(false);
    }
    if (state.age !== 0) return;
    if (state.phase === 'change') call.show(vi.match.change, '', 'plain', 2.4);
    const { points } = state.score;
    if (state.phase === 'ready' && points[0] === 20 && points[1] === 20) call.show(vi.match.deciding, '', 'plain', CALL);
  };

  return {
    get halted() {
      return kind === 'match' && (covered || pause.isOpen || count > 0 || guide.still || (result?.gaveUp ?? false));
    },
    get goal() {
      return guide.goal;
    },
    get idle() {
      return kind === 'idle';
    },
    begin(next) {
      stop();
      if (next === 'practice') {
        kind = 'practice';
        put(createLocalSession(practiceOf(store.save)));
        bar.show('practice');
        return;
      }
      kind = 'match';
      choice = next;
      store.update({ matchMode: next.mode, matchLevel: next.level });
      if (store.save.guided) start();
      else guide.start(start);
    },
    covered(on) {
      if (kind !== 'match' || on === covered) return;
      covered = on;
      if (on) {
        count = 0;
        call.hide();
        pause.hide();
        results.hide();
        return;
      }
      if (result && (shown || result.gaveUp)) showResult();
      else stopPlay();
    },
    escape() {
      if (guide.active) guide.skip();
      else if (kind === 'practice') goOut();
      else stopPlay();
    },
    heard(events, state) {
      if (guide.active) guide.heard(events, state);
      else if (kind === 'match') {
        announce(events, state);
        board.update(state.score);
        if (state.phase === 'over' && !shown) showResult();
      }
    },
    tick(dt) {
      call.tick(dt);
      if (!current || kind === 'idle') return;
      const { state } = current;
      if (guide.active) guide.tick(dt, state);
      const serving = kind === 'match' && state.phase === 'serve' && servingSeat(state) === 0 && !covered && !pause.isOpen;
      meter.show(serving ? (state.charge?.ticks ?? 0) : null);
      if (count <= 0 || covered || pause.isOpen) return;
      const before = Math.ceil(count / COUNT);
      const first = count === 3 * COUNT;
      count -= dt;
      const now = Math.ceil(count / COUNT);
      if (count <= 0) {
        call.hide();
        sound.play('go');
      } else if (first || now !== before) {
        call.show(String(now), '', 'plain', COUNT + 1);
        sound.play('count');
      }
    },
    stop,
  };
}
