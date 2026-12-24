import { type Bot, createBot } from '../bots/bot.ts';
import { BOT_LEVELS } from '../bots/levels.ts';
import { createMatch, type MatchConfig, type MatchEvent, type MatchInput, type MatchState, NO_INPUT, stepMatch } from './match.ts';

/** A match being played, here or on a server: wishes go in, state and events come out. */
export interface MatchSession {
  readonly state: MatchState;
  input(seat: number, input: MatchInput): void;
  /** Doubles: the seat of a bot that plays a shuttle its partner left; or -1. */
  readonly helper: number;
  /** One tick. */
  advance(): MatchEvent[];
  /** After a break: a serve that was being prepared starts afresh, and buttons must be pressed again. */
  settle(): void;
}

/** Seats without a person are played by bots. */
export function createLocalSession(config: MatchConfig, from?: MatchState): MatchSession {
  let state: MatchState = from ? { ...from, config } : createMatch(config);
  const inputs: MatchInput[] = config.seats.map(() => NO_INPUT);
  const bots = config.seats.map((seat, i): Bot | null => (seat.control === 'human' ? null : createBot(BOT_LEVELS[seat.control], i, config.seed * 31 + i + 1)));
  return {
    get state() {
      return state;
    },
    get helper() {
      return bots.findIndex((bot) => bot?.tookOver);
    },
    input(seat, input) {
      if (seat in inputs && !bots[seat]) inputs[seat] = input;
    },
    settle() {
      state = { ...state, charge: null, bodies: state.bodies.map((body) => ({ ...body, held: true })) };
    },
    advance() {
      bots.forEach((bot, i) => {
        if (bot) inputs[i] = bot.decide(state);
      });
      const next = stepMatch(state, inputs);
      state = next.state;
      return next.events;
    },
  };
}
