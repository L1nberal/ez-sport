import type { CourtSide, End, Mode } from './court.ts';

/** Scoring of the BWF Laws as data, so that other formats can be added. */
export interface RuleSet {
  readonly points: number;
  /** Points ahead that a game needs, until the cap. */
  readonly margin: number;
  readonly cap: number;
  /** Games that win the match. */
  readonly games: number;
  /** In the deciding game ends change when the first side has this many points. */
  readonly changeAt: number;
}
/** In force from 4 January 2027. */
export const RULES_3X15: RuleSet = { points: 15, margin: 2, cap: 21, games: 2, changeAt: 8 };

export type Side = 0 | 1;
export type Pair<T> = readonly [T, T];
export interface Turn {
  readonly side: Side;
  /** 0, or 1 for the partner in doubles. */
  readonly player: 0 | 1;
  readonly court: CourtSide;
}

export interface Score {
  readonly mode: Mode;
  readonly points: Pair<number>;
  readonly games: Pair<number>;
  readonly serving: Side;
  /** Doubles: which player of each side has the right service court. The partner has the left one. */
  readonly right: Pair<0 | 1>;
  readonly ends: Pair<End>;
  /** Points of the finished games. */
  readonly history: readonly Pair<number>[];
  readonly winner: Side | null;
}

const other = (n: 0 | 1): 0 | 1 => (n === 0 ? 1 : 0);
const replace = <T>(pair: Pair<T>, side: Side, value: T): Pair<T> => (side === 0 ? [value, pair[1]] : [pair[0], value]);
const swapped = ([a, b]: Pair<End>): Pair<End> => [b, a];

export function newScore(mode: Mode, firstServer: Side): Score {
  return { mode, points: [0, 0], games: [0, 0], serving: firstServer, right: [0, 0], ends: [1, -1], history: [], winner: null };
}

/** The score after a rally. The winner of the rally serves next. */
export function awardRally(score: Score, winner: Side, rules: RuleSet): Score {
  if (score.winner !== null) return score;
  const loser = other(winner);
  const own = score.points[winner] + 1;
  const points = replace(score.points, winner, own);
  const theirs = points[loser];

  if (own >= rules.cap || (own >= rules.points && own - theirs >= rules.margin)) {
    const games = replace(score.games, winner, score.games[winner] + 1);
    const history = [...score.history, points];
    if (games[winner] >= rules.games) return { ...score, points, games, history, serving: winner, winner };
    return { ...score, points: [0, 0], games, history, serving: winner, ends: swapped(score.ends) };
  }

  const deciding = score.games[0] === rules.games - 1 && score.games[1] === rules.games - 1;
  const change = deciding && own === rules.changeAt && theirs < rules.changeAt;
  // Only a pair that wins a point on its own serve changes places.
  const move = score.mode === 'doubles' && score.serving === winner;
  return {
    ...score,
    points,
    serving: winner,
    right: move ? replace(score.right, winner, other(score.right[winner])) : score.right,
    ends: change ? swapped(score.ends) : score.ends,
  };
}

/** Whether the next rally can end the game. */
export const isGamePoint = (score: Score, rules: RuleSet): boolean =>
  score.winner === null && ([0, 1] as const).some((side) => awardRally(score, side, rules).history.length > score.history.length);

const courtOf = (score: Score): CourtSide => (score.points[score.serving] % 2 === 0 ? 'right' : 'left');

function playerIn(score: Score, side: Side, court: CourtSide): Turn {
  const right = score.right[side];
  return { side, court, player: score.mode === 'singles' ? 0 : court === 'right' ? right : other(right) };
}

/** The points of the serving side decide the court; who stands there serves. That gives the order of Law 11.4. */
export const serverOf = (score: Score): Turn => playerIn(score, score.serving, courtOf(score));
/** The player diagonally opposite. */
export const receiverOf = (score: Score): Turn => playerIn(score, other(score.serving), courtOf(score));
export const winnerOf = (score: Score): Side | null => score.winner;
