import { expect, test } from 'vitest';
import { DEFAULT_LOOK } from '../../profile/look.ts';
import { TICK } from '../fixedLoop.ts';
import { createMatch, type MatchConfig, type MatchState, stepMatch } from '../match/match.ts';
import { createLocalSession } from '../match/session.ts';
import { createBot } from './bot.ts';
import { BOT_LEVELS } from './levels.ts';

const config = (seed: number): MatchConfig => ({
  mode: 'singles',
  seed,
  seats: ([0, 1] as const).map((side) => ({ side, player: 0, name: '', look: DEFAULT_LOOK, control: 'medium' })),
});

/** The first state in which the other side has just hit a shuttle towards seat 0. */
function justHit(seed: number): MatchState {
  let state = createMatch(config(seed));
  const bots = [0, 1].map((i) => createBot(BOT_LEVELS.medium, i, seed + i));
  for (;;) {
    const next = stepMatch(state, bots.map((b) => b.decide(state)));
    state = next.state;
    if (next.events.some((e) => e.type === 'hit' && e.seat === 1)) return state;
  }
}

test('a bot sees a new shot only after its reaction time', () => {
  for (const level of ['easy', 'medium', 'hard'] as const) {
    const state = justHit(5);
    // The same moment with the shuttle going somewhere else.
    const other: MatchState = { ...state, shuttle: { ...state.shuttle, vx: -state.shuttle.vx - 6, vz: state.shuttle.vz * 0.5 } };
    const [a, b] = [createBot(BOT_LEVELS[level], 0, 9), createBot(BOT_LEVELS[level], 0, 9)];
    let [here, there] = [state, other];
    let differs = -1;
    for (let tick = 0; tick < 60 && differs < 0; tick++) {
      const [x, y] = [a.decide(here), b.decide(there)];
      if (JSON.stringify(x) !== JSON.stringify(y)) differs = tick;
      here = stepMatch(here, [x]).state;
      there = stepMatch(there, [y]).state;
    }
    const seconds = differs * TICK;
    expect(seconds, level).toBeGreaterThanOrEqual(BOT_LEVELS[level].reaction * 0.8);
    expect(seconds, level).toBeLessThan(BOT_LEVELS[level].reaction * 1.2 + 0.1);
  }
});

test('the same seed plays the same match, another seed another one', () => {
  const play = (seed: number) => {
    const session = createLocalSession(config(seed));
    for (let i = 0; i < 6000; i++) session.advance();
    return session.state;
  };
  expect(play(3)).toEqual(play(3));
  expect(play(3).shuttle).not.toEqual(play(4).shuttle);
});

test('a session fills the seats without a person, and nobody else can play them', () => {
  const session = createLocalSession(config(8));
  session.input(0, { moveX: 1, moveZ: 0, jump: true, shot: 'smash' });
  const alone = createLocalSession(config(8));
  for (let i = 0; i < 1500; i++) {
    session.advance();
    alone.advance();
  }
  expect(session.state).toEqual(alone.state);
  expect(session.state.score.points[0] + session.state.score.points[1] + session.state.hits).toBeGreaterThan(0);
});

test('a decision takes well under 0.2 ms', () => {
  const session = createLocalSession(config(2));
  const bot = createBot(BOT_LEVELS.hard, 0, 1);
  let spent = 0;
  for (let i = 0; i < 5000; i++) {
    session.advance();
    const start = performance.now();
    bot.decide(session.state);
    spent += performance.now() - start;
  }
  expect(spent / 5000).toBeLessThan(0.2);
});
