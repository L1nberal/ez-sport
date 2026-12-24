import { createMatch, type MatchConfig, type MatchEvent, type MatchInput, type MatchState, NO_INPUT, stepMatch } from './match.ts';

/** A match being played, here or on a server: wishes go in, state and events come out. */
export interface MatchSession {
  readonly state: MatchState;
  input(seat: number, input: MatchInput): void;
  /** One tick. */
  advance(): MatchEvent[];
}

export function createLocalSession(config: MatchConfig): MatchSession {
  let state = createMatch(config);
  const inputs: MatchInput[] = config.seats.map(() => NO_INPUT);
  return {
    get state() {
      return state;
    },
    input(seat, input) {
      if (seat in inputs) inputs[seat] = input;
    },
    advance() {
      const next = stepMatch(state, inputs);
      state = next.state;
      return next.events;
    },
  };
}
