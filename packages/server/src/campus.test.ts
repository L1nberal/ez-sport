import { DEFAULT_LOOK, isOffensive, type Moved, type Pose, readServer, readSteps, type ServerMessage } from '@racket/shared';
import { beforeEach, expect, test } from 'vitest';
import { type Campus, createCampus, TICK_MS } from './campus.ts';

const at = (x: number, z = 0): Pose => ({ x, z, y: 0, facing: 0, grounded: true });
const visitor = (name: string | null = 'Bé Na', pose = at(0), here = true) => ({ name, look: DEFAULT_LOOK, pose, here });

let time = 0;
let campus: Campus;
let texts: Map<number, ServerMessage[]>;
let poses: Map<number, Moved[]>;
const setUp = (size: number) => {
  time = 0;
  texts = new Map();
  poses = new Map();
  campus = createCampus({
    size,
    random: Math.random,
    now: () => time,
    send(id, data) {
      if (typeof data === 'string') texts.set(id, [...(texts.get(id) ?? []), readServer(data)!]);
      else poses.set(id, [...(poses.get(id) ?? []), ...readSteps(data)!]);
    },
  });
};
beforeEach(() => setUp(40));
const run = (ticks: number) => {
  for (let i = 0; i < ticks; i++) {
    time += TICK_MS;
    campus.tick();
  }
};
const move = (id: number, pose: Pose) => campus.move(id, { pose, time: time % 65536, rest: true });
/** Everything a person was told of one kind, oldest first; and forgets it. */
function told<T extends ServerMessage['t']>(id: number, t: T): Extract<ServerMessage, { t: T }>[] {
  const all = texts.get(id) ?? [];
  texts.set(id, all.filter((m) => m.t !== t));
  return all.filter((m): m is Extract<ServerMessage, { t: T }> => m.t === t);
}

test('people see each other come, move and go', () => {
  const a = campus.enter(visitor('An', at(1)));
  const b = campus.enter(visitor('Bé Na', at(2)));
  expect(told(a, 'welcome')).toMatchObject([{ id: a, name: 'An', channel: 1, people: [] }]);
  expect(told(b, 'welcome')).toMatchObject([{ id: b, people: [{ id: a, name: 'An', pose: { x: 1 } }] }]);
  expect(told(a, 'join')).toMatchObject([{ person: { id: b, name: 'Bé Na' } }]);
  run(1);
  move(a, at(1.5));
  run(1);
  expect(poses.get(b)).toMatchObject([{ id: a, pose: { x: 1.5 } }]);
  expect(poses.get(a)).toBeUndefined(); // only news about oneself
  run(20);
  expect(poses.get(b)).toHaveLength(1); // whoever stands still costs nothing
  campus.leave(b);
  campus.leave(b);
  expect(told(a, 'leave')).toEqual([{ t: 'leave', id: b }]);
  expect(campus.online).toBe(1);
});

test('the 41st person opens a second channel, and an empty one closes', () => {
  const ids = Array.from({ length: 41 }, () => campus.enter(visitor()));
  run(10);
  expect(told(ids[0]!, 'online').at(-1)).toEqual({ t: 'online', total: 41, size: 40, channels: [[1, 40], [2, 1]] });
  expect(told(ids[40]!, 'welcome')).toMatchObject([{ channel: 2, people: [] }]);
  // Now there is room in the fuller one again.
  campus.leave(ids[3]!);
  const next = campus.enter(visitor());
  expect(told(next, 'welcome')[0]).toMatchObject({ channel: 1 });
  campus.leave(ids[40]!);
  run(10);
  expect(told(ids[0]!, 'online').at(-1)!.channels).toEqual([[1, 40]]);
});

test('right after the start old channels open again, later only those that are there', () => {
  const first = campus.enter(visitor('An'), 2);
  const friend = campus.enter(visitor('Bi'), 2);
  const other = campus.enter(visitor('Cu Tí'), 1);
  const joker = campus.enter(visitor('Du'), 65535);
  expect([first, friend, other, joker].map((id) => told(id, 'welcome')[0]!.channel)).toEqual([2, 2, 1, 2]);
  run(200);
  expect(told(campus.enter(visitor('Ê Đê'), 3), 'welcome')[0]!.channel).toBe(2);
});

test('friends can go to the same channel, unless it is full', () => {
  setUp(2);
  const [a, b, c] = [campus.enter(visitor('An')), campus.enter(visitor('Bi')), campus.enter(visitor('Cu Tí'))];
  told(c, 'welcome');
  campus.go(c, 1);
  campus.go(c, 9);
  expect(told(c, 'refused')).toEqual([{ t: 'refused', why: 'full' }, { t: 'refused', why: 'full' }]);
  expect(told(c, 'welcome')).toEqual([]);
  campus.leave(b);
  campus.go(c, 1);
  expect(told(c, 'welcome')).toMatchObject([{ channel: 1, people: [{ id: a }] }]);
  expect(told(a, 'join').at(-1)).toMatchObject({ person: { id: c } });
  const wanted = campus.enter(visitor(), 1); // full again
  expect(told(wanted, 'welcome')).toMatchObject([{ channel: 2 }]);
  expect(told(campus.enter(visitor(), 2), 'welcome')).toMatchObject([{ channel: 2, people: [{ id: wanted }] }]);
});

test('a leap across the campus arrives as a run, and nobody gets out', () => {
  const a = campus.enter(visitor('An', at(-40)));
  const b = campus.enter(visitor());
  move(a, at(40));
  run(1);
  let last = poses.get(b)![0]!.pose.x;
  expect(last).toBeLessThan(-38);
  run(60);
  for (const { pose } of poses.get(b)!) {
    expect(pose.x - last).toBeLessThan(1.6);
    last = pose.x;
  }
  expect(last).toBe(40);
  // Its times go on evenly, so that others see an even run which ends once.
  const steps = poses.get(b)!;
  steps.slice(1).forEach((step, i) => expect(step.time - steps[i]!.time).toBe(TICK_MS));
  expect(steps.map((step) => step.rest)).toEqual(steps.map((_, i) => i === steps.length - 1));
  move(a, { x: 5000, z: -5000, y: 90, facing: 99, grounded: false });
  run(60);
  expect(poses.get(b)!.at(-1)!.pose).toMatchObject({ x: 42, z: -39.2, y: 4 });
});

test('running with a snack is never held back, not even after a second of silence', () => {
  const a = campus.enter(visitor('An', at(-40)));
  const b = campus.enter(visitor());
  const speed = 9.2 * 1.35;
  run(10);
  for (let i = 1; i <= 30; i++) {
    move(a, at(-40 + (speed * i) / 10));
    run(1);
    expect(poses.get(b)!.at(-1)!.pose.x).toBeCloseTo(-40 + (speed * i) / 10, 1);
  }
  run(10);
  move(a, at(-40 + speed * 4));
  run(1);
  expect(poses.get(b)!.at(-1)!.pose.x).toBeCloseTo(-40 + speed * 4, 1);
});

test('others never read an offensive name', () => {
  const a = campus.enter(visitor('An'));
  const b = campus.enter(visitor('Con Cặc'));
  const shown = told(b, 'welcome')[0]!.name;
  expect(isOffensive(shown)).toBe(false);
  expect(told(a, 'join')[0]!.person.name).toBe(shown);
  campus.change(b, 'địt', { ...DEFAULT_LOOK, shirt: 'pink' });
  run(6);
  expect(told(a, 'me')).toMatchObject([{ id: b, name: shown, look: { shirt: 'pink' } }]);
  expect(told(b, 'me')).toMatchObject([{ id: b, name: shown }]);
  const nameless = campus.enter(visitor(null));
  expect(told(nameless, 'welcome')[0]!.name.length).toBeGreaterThan(2);
});

test('of many changes only the last one counts, twice a second', () => {
  const a = campus.enter(visitor());
  const b = campus.enter(visitor('Bi'));
  for (let i = 0; i < 100; i++) {
    campus.change(b, `Bi ${i}`, DEFAULT_LOOK);
    if (i % 10 === 9) run(1);
  }
  run(10);
  const changes = told(a, 'me').map((m) => m.name);
  expect(changes.length).toBeLessThanOrEqual(3);
  expect(changes.at(-1)).toBe('Bi 99');
});

test('in a match a person is out of sight but still counts', () => {
  const a = campus.enter(visitor('An'));
  const b = campus.enter(visitor('Bi', at(3)));
  told(b, 'welcome');
  campus.away(b);
  campus.away(b);
  expect(told(a, 'leave')).toHaveLength(1);
  move(b, at(9));
  move(a, at(1));
  run(10);
  expect(poses.get(a)).toBeUndefined();
  expect(poses.get(b)).toBeUndefined();
  expect(told(a, 'online').at(-1)).toMatchObject({ total: 2, channels: [[1, 2]] });
  const c = campus.enter(visitor('Cu Tí'));
  expect(told(c, 'welcome')[0]!.people.map((p) => p.id)).toEqual([a]);
  campus.back(b, at(0, -15));
  campus.back(b, at(0, -15));
  expect(told(a, 'join').map((m) => m.person.id)).toEqual([b, c, b]);
  expect(told(b, 'welcome')).toMatchObject([{ id: b, people: [{ id: a }, { id: c }] }]);
  const d = campus.enter(visitor('Du', at(0), false));
  expect(told(a, 'join')).toEqual([]);
  campus.leave(d);
  expect(told(a, 'leave')).toEqual([]);
});

test('the number of players is told at least every five seconds', () => {
  const a = campus.enter(visitor());
  run(10);
  told(a, 'online');
  run(151);
  expect(told(a, 'online').length).toBeGreaterThanOrEqual(3);
});
