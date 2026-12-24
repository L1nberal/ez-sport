import { expect, test } from 'vitest';
import type { Mode } from './court.ts';
import { awardRally, isGamePoint, newScore, receiverOf, RULES_3X15, type Score, type Side, serverOf, winnerOf } from './rules.ts';

const play = (score: Score, winners: Iterable<Side>) => {
  for (const w of winners) score = awardRally(score, w, RULES_3X15);
  return score;
};
/** Rallies that lead from 0-0 to a score in one game, never more than one apart until the end. */
function* upTo(a: number, b: number): Generator<Side> {
  const both = Math.min(a, b);
  for (let i = 0; i < both; i++) yield* [0, 1] as Side[];
  for (let i = both; i < a; i++) yield 0;
  for (let i = both; i < b; i++) yield 1;
}
const start = (mode: Mode = 'singles') => newScore(mode, 0);

test.each([
  [15, 13],
  [15, 0],
  [16, 14],
  [18, 16],
  [21, 19],
  [21, 20],
  [20, 21],
])('a game ends at %i-%i', (a, b) => {
  const before = play(start(), [...upTo(a, b)].slice(0, -1));
  expect(before.history).toEqual([]);
  const after = play(start(), upTo(a, b));
  expect(after.history).toEqual([[a, b]]);
  expect(after.games).toEqual(a > b ? [1, 0] : [0, 1]);
  expect(after.points).toEqual([0, 0]);
  expect(after.serving).toBe(a > b ? 0 : 1);
});

test.each([[15, 14], [20, 19], [20, 20]])('a game goes on at %i-%i', (a, b) => {
  expect(play(start(), upTo(a, b)).points).toEqual([a, b]);
});

test.each([
  [13, 13, false],
  [14, 13, true],
  [14, 14, false],
  [14, 15, true],
  [20, 20, true],
])('at %i-%i a game point: %s', (a, b, expected) => {
  expect(isGamePoint(play(start(), upTo(a, b)), RULES_3X15)).toBe(expected);
});

test('singles: even serves from the right, odd from the left', () => {
  let s = start();
  expect(serverOf(s)).toEqual({ side: 0, player: 0, court: 'right' });
  expect(receiverOf(s)).toEqual({ side: 1, player: 0, court: 'right' });
  s = play(s, [0]);
  expect(serverOf(s).court).toBe('left');
  s = play(s, [1]);
  expect(serverOf(s)).toEqual({ side: 1, player: 0, court: 'left' });
  expect(receiverOf(s)).toEqual({ side: 0, player: 0, court: 'left' });
});

test('doubles: twenty rallies written out by hand', () => {
  // Winner of the rally, then score, server, receiver, court. A1 and B1 are the partners of A0 and B0.
  const rallies: [Side, string, string, string, string][] = [
    [0, '1-0', 'A0', 'B1', 'left'],
    [1, '1-1', 'B1', 'A0', 'left'],
    [1, '1-2', 'B1', 'A1', 'right'],
    [1, '1-3', 'B1', 'A0', 'left'],
    [0, '2-3', 'A1', 'B0', 'right'],
    [1, '2-4', 'B0', 'A1', 'right'],
    [1, '2-5', 'B0', 'A0', 'left'],
    [0, '3-5', 'A0', 'B0', 'left'],
    [0, '4-5', 'A0', 'B1', 'right'],
    [0, '5-5', 'A0', 'B0', 'left'],
    [1, '5-6', 'B1', 'A1', 'right'],
    [0, '6-6', 'A1', 'B1', 'right'],
    [0, '7-6', 'A1', 'B0', 'left'],
    [1, '7-7', 'B0', 'A1', 'left'],
    [0, '8-7', 'A0', 'B1', 'right'],
    [1, '8-8', 'B1', 'A0', 'right'],
    [1, '8-9', 'B1', 'A1', 'left'],
    [1, '8-10', 'B1', 'A0', 'right'],
    [0, '9-10', 'A1', 'B0', 'left'],
    [0, '10-10', 'A1', 'B1', 'right'],
  ];
  const name = (p: { side: Side; player: number }) => `${'AB'[p.side]}${p.player}`;
  let s = start('doubles');
  expect([name(serverOf(s)), name(receiverOf(s))]).toEqual(['A0', 'B0']);
  rallies.forEach(([winner, points, server, receiver, court], i) => {
    s = play(s, [winner]);
    expect([s.points.join('-'), name(serverOf(s)), name(receiverOf(s)), serverOf(s).court], `rally ${i + 1}`).toEqual([points, server, receiver, court]);
  });
});

test('ends change after each game, and once at 8 in the third', () => {
  let s = start();
  expect(s.ends).toEqual([1, -1]);
  s = play(s, upTo(8, 3));
  expect(s.ends).toEqual([1, -1]); // not in the first game
  s = play(start(), upTo(15, 3));
  expect(s.ends).toEqual([-1, 1]);
  s = play(s, upTo(3, 15));
  expect(s.ends).toEqual([1, -1]);
  s = play(s, upTo(7, 7));
  expect(s.ends).toEqual([1, -1]);
  s = play(s, [1]);
  expect(s.ends).toEqual([-1, 1]);
  s = play(s, [0]); // 8-8: the other side gets there too
  expect(s.ends).toEqual([-1, 1]);
});

test('the match ends with the second game won, and stays ended', () => {
  let s = play(start(), upTo(15, 2));
  expect(winnerOf(s)).toBeNull();
  s = play(s, upTo(15, 9));
  expect(winnerOf(s)).toBe(0);
  expect(s.history).toEqual([[15, 2], [15, 9]]);
  expect(awardRally(s, 1, RULES_3X15)).toBe(s);
});

test('5000 random matches are played by the laws', () => {
  let seed = 7;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let match = 0; match < 5000; match++) {
    const mode: Mode = match % 2 ? 'doubles' : 'singles';
    const skill = 0.25 + random() * 0.5;
    let s = newScore(mode, random() < 0.5 ? 0 : 1);
    let rallies = 0;
    while (winnerOf(s) === null) {
      const before = s;
      const server = serverOf(s);
      const winner: Side = random() < skill ? 0 : 1;
      s = awardRally(s, winner, RULES_3X15);
      rallies++;
      const next = serverOf(s);
      const receiver = receiverOf(s);
      const sameGame = s.history.length === before.history.length;
      const right =
        next.side === winner &&
        receiver.side !== winner &&
        receiver.court === next.court &&
        next.court === (s.points[winner] % 2 ? 'left' : 'right') &&
        // Who wins a point on the own serve goes on serving; otherwise nobody has changed places.
        (!sameGame || winner !== server.side || next.player === server.player) &&
        (!sameGame || winner === server.side || s.right.join() === before.right.join()) &&
        (s.winner !== null || Math.max(...s.points) <= 20); // the last score stays for the results
      if (!right) throw new Error(`match ${match}, rally ${rallies}: ${JSON.stringify({ before, winner, s })}`);
    }
    expect(rallies).toBeLessThanOrEqual(123);
    expect(s.history.length).toBe(s.games[0] + s.games[1]);
    expect(Math.max(...s.games)).toBe(2);
  }
});
