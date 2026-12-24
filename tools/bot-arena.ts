/** Prints how the bots do against each other and against stand-ins for people: `npm run bots -- 200 [singles|doubles]`. */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { type Outcome, playMatches } from '../packages/shared/src/sim/bots/arena.ts';
import { BOT_LEVELS, PEOPLE, type Skill } from '../packages/shared/src/sim/bots/levels.ts';

interface Job {
  readonly a: string;
  readonly b: string;
  readonly count: number;
  readonly seed: number;
  readonly mode: 'singles' | 'doubles';
}
const PAIRS = [
  ['newcomer', 'easy'], ['newcomer', 'medium'], ['newcomer', 'hard'],
  ['practised', 'easy'], ['practised', 'medium'], ['practised', 'hard'],
  ['medium', 'easy'], ['hard', 'medium'], ['easy', 'easy'], ['medium', 'medium'], ['hard', 'hard'],
] as const;
const PARTS = 4;

if (isMainThread) {
  const count = Number(process.argv[2] ?? 100);
  const mode = process.argv[3] === 'doubles' ? 'doubles' : 'singles';
  const jobs: Job[] = PAIRS.flatMap(([a, b]) => Array.from({ length: PARTS }, (_, i) => ({ a, b, mode, count: Math.ceil(count / PARTS), seed: i + 1 })));
  const found = new Map<string, Outcome[]>();
  // Half of the machine stays free for other work.
  const workers = Math.max(1, Math.floor(availableParallelism() / 2));
  await Promise.all(
    Array.from({ length: workers }, () => {
      const worker = new Worker(new URL(import.meta.url));
      return new Promise<void>((resolve, reject) => {
        const next = () => {
          const job = jobs.shift();
          if (!job) return void worker.terminate().then(() => resolve());
          worker.once('message', (outcome: Outcome) => {
            const name = `${job.a.padEnd(9)} - ${job.b.padEnd(6)}`;
            found.set(name, [...(found.get(name) ?? []), outcome]);
            next();
          });
          worker.postMessage(job);
        };
        worker.once('error', reject);
        next();
      });
    }),
  );
  const mean = (all: Outcome[], of: (o: Outcome) => number) => all.reduce((sum, o) => sum + of(o), 0) / all.length;
  const percent = (share: number) => `${String(Math.round(share * 100)).padStart(3)} %`;
  for (const [a, b] of PAIRS) {
    const name = `${a.padEnd(9)} - ${b.padEnd(6)}`;
    const all = found.get(name)!;
    const kinds = [...new Set(all.flatMap((o) => Object.keys(o.shots)))].sort();
    const shots = kinds.map((k) => `${k} ${Math.round(mean(all, (o) => o.shots[k] ?? 0) * 100)}`).join(' ');
    console.log(
      `${name}  wins ${percent(mean(all, (o) => o.wins))}  points ${percent(mean(all, (o) => o.points))}  rally ${mean(all, (o) => o.rally).toFixed(1).padStart(4)}  ended inside ${percent(mean(all, (o) => o.winners))}  ${(mean(all, (o) => o.seconds) / 60).toFixed(1).padStart(4)} min  ${shots}`,
    );
  }
  const everything = [...found.values()].flat();
  console.log(`\nfastest run ${Math.max(...everything.map((o) => o.fastest)).toFixed(2)} m/s, highest jump ${Math.max(...everything.map((o) => o.highest)).toFixed(2)} m`);
  if (mode === 'doubles') console.log(`partners closer than 0.8 m in ${((everything.reduce((s, o) => s + o.crowded, 0) / everything.length) * 100).toFixed(2)} % of rally ticks, two swings at once: ${everything.reduce((s, o) => s + o.clashes, 0)}`);
} else {
  const all: Record<string, Skill> = { ...PEOPLE, ...BOT_LEVELS };
  parentPort!.on('message', ({ a, b, count, seed, mode }: Job) => parentPort!.postMessage(playMatches(all[a]!, all[b]!, count, seed, mode)));
}
