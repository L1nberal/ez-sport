import type { Bounds, World } from './collision.ts';

export interface Point {
  readonly x: number;
  readonly z: number;
}

/** Metres between grid nodes. */
const CELL = 0.5;
/** Extra room kept between the body and solids. */
const MARGIN = 0.1;
const DIAGONAL = Math.SQRT2;
/** A target this close to a walkable node is used as it is, not moved onto the grid. */
const JOIN_DISTANCE = CELL * DIAGONAL;

/** Whether a straight line touches a rectangle (slab test). */
function lineHitsBox(a: Point, b: Point, box: Bounds): boolean {
  let enter = 0;
  let leave = 1;
  for (const [from, to, min, max] of [
    [a.x, b.x, box.minX, box.maxX],
    [a.z, b.z, box.minZ, box.maxZ],
  ] as const) {
    const d = to - from;
    if (d === 0) {
      if (from <= min || from >= max) return false;
      continue;
    }
    const t1 = (min - from) / d;
    const t2 = (max - from) / d;
    enter = Math.max(enter, Math.min(t1, t2));
    leave = Math.min(leave, Math.max(t1, t2));
  }
  return enter < leave;
}

function lineHitsCircle(a: Point, b: Point, cx: number, cz: number, r: number): boolean {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const lengthSq = dx * dx + dz * dz;
  const t = lengthSq === 0 ? 0 : Math.min(Math.max(((cx - a.x) * dx + (cz - a.z) * dz) / lengthSq, 0), 1);
  const ex = a.x + dx * t - cx;
  const ez = a.z + dz * t - cz;
  return ex * ex + ez * ez < r * r;
}

/** Finds walking routes around the solids of a fixed world. Build once and reuse. */
export class NavGrid {
  readonly #solids: ReadonlyArray<{ box: Bounds } | { x: number; z: number; r: number }>;
  readonly #area: Bounds;
  readonly #columns: number;
  readonly #rows: number;
  readonly #walkable: Uint8Array;
  readonly #cost: Float64Array;
  readonly #from: Int32Array;

  /** Only places that can be reached from the spawn point count as walkable. */
  constructor(world: World & { readonly spawn: Point }, radius: number) {
    const grow = radius + MARGIN;
    this.#solids = world.colliders.map((c) =>
      c.kind === 'circle'
        ? { x: c.x, z: c.z, r: c.r + grow }
        : { box: { minX: c.minX - grow, maxX: c.maxX + grow, minZ: c.minZ - grow, maxZ: c.maxZ + grow } },
    );
    const { bounds } = world;
    this.#area = {
      minX: bounds.minX + grow,
      maxX: bounds.maxX - grow,
      minZ: bounds.minZ + grow,
      maxZ: bounds.maxZ - grow,
    };
    this.#columns = Math.floor((this.#area.maxX - this.#area.minX) / CELL) + 1;
    this.#rows = Math.floor((this.#area.maxZ - this.#area.minZ) / CELL) + 1;
    const size = this.#columns * this.#rows;
    this.#cost = new Float64Array(size);
    this.#from = new Int32Array(size);

    this.#walkable = new Uint8Array(size);
    for (let node = 0; node < size; node++) {
      const p = this.#point(node);
      this.#walkable[node] = this.#lineIsClear(p, p) ? 1 : 0;
    }
    this.#keepReachable(this.#nearestNode(world.spawn));
  }

  /** Points to walk through, ending at the target or the nearest reachable place. Empty if there is none. */
  findPath(start: Point, target: Point): Point[] {
    if (![start.x, start.z, target.x, target.z].every(Number.isFinite)) return [];
    const wanted = {
      x: Math.min(Math.max(target.x, this.#area.minX), this.#area.maxX),
      z: Math.min(Math.max(target.z, this.#area.minZ), this.#area.maxZ),
    };
    const goalNode = this.#nearestNode(wanted);
    const startNode = this.#nearestNode(start);
    if (goalNode < 0 || startNode < 0) return [];

    const goalPoint = this.#point(goalNode);
    const exact =
      Math.sqrt((goalPoint.x - wanted.x) ** 2 + (goalPoint.z - wanted.z) ** 2) <= JOIN_DISTANCE &&
      this.#lineIsClear(goalPoint, wanted);
    const goal = exact ? wanted : goalPoint;
    if (this.#lineIsClear(start, goal)) return [goal];

    const nodes = this.#search(startNode, goalNode);
    if (!nodes) return [];
    return this.#straighten(start, [...nodes.map((n) => this.#point(n)), goal]);
  }

  #point(node: number): Point {
    return {
      x: this.#area.minX + (node % this.#columns) * CELL,
      z: this.#area.minZ + Math.floor(node / this.#columns) * CELL,
    };
  }

  #lineIsClear(a: Point, b: Point): boolean {
    for (const solid of this.#solids) {
      if ('box' in solid ? lineHitsBox(a, b, solid.box) : lineHitsCircle(a, b, solid.x, solid.z, solid.r)) return false;
    }
    return true;
  }

  #nearestNode(p: Point): number {
    let best = -1;
    let bestDistance = Infinity;
    for (let node = 0; node < this.#walkable.length; node++) {
      if (!this.#walkable[node]) continue;
      const dx = this.#area.minX + (node % this.#columns) * CELL - p.x;
      const dz = this.#area.minZ + Math.floor(node / this.#columns) * CELL - p.z;
      const distance = dx * dx + dz * dz;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = node;
      }
    }
    return best;
  }

  /** Calls `visit` for each walkable neighbour. Diagonals need both sides free, so corners are never cut. */
  #neighbours(node: number, visit: (next: number, distance: number) => void): void {
    const column = node % this.#columns;
    const row = (node - column) / this.#columns;
    const free = (dc: number, dr: number) => {
      const c = column + dc;
      const r = row + dr;
      return c >= 0 && c < this.#columns && r >= 0 && r < this.#rows && this.#walkable[r * this.#columns + c] === 1;
    };
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if ((dc === 0 && dr === 0) || !free(dc, dr)) continue;
        const diagonal = dc !== 0 && dr !== 0;
        if (diagonal && !(free(dc, 0) && free(0, dr))) continue;
        visit(node + dr * this.#columns + dc, diagonal ? DIAGONAL : 1);
      }
    }
  }

  #keepReachable(origin: number): void {
    if (origin < 0) return;
    const reached = new Uint8Array(this.#walkable.length);
    const queue = [origin];
    reached[origin] = 1;
    while (queue.length > 0) {
      this.#neighbours(queue.pop()!, (next) => {
        if (reached[next]) return;
        reached[next] = 1;
        queue.push(next);
      });
    }
    this.#walkable.set(reached);
  }

  /** A* over the grid. */
  #search(start: number, goal: number): number[] | null {
    const goalColumn = goal % this.#columns;
    const goalRow = (goal - goalColumn) / this.#columns;
    const estimate = (node: number) => {
      const column = node % this.#columns;
      const dc = Math.abs(column - goalColumn);
      const dr = Math.abs((node - column) / this.#columns - goalRow);
      return Math.max(dc, dr) + (DIAGONAL - 1) * Math.min(dc, dr);
    };
    this.#cost.fill(Infinity);
    this.#from.fill(-1);
    this.#cost[start] = 0;
    const open = new MinHeap();
    open.push(start, estimate(start));

    for (let node = open.pop(); node !== undefined; node = open.pop()) {
      if (node === goal) {
        const path = [goal];
        for (let n = this.#from[goal]!; n >= 0; n = this.#from[n]!) path.push(n);
        return path.reverse();
      }
      const current = node;
      this.#neighbours(current, (next, distance) => {
        const cost = this.#cost[current]! + distance;
        if (cost >= this.#cost[next]! - 1e-9) return;
        this.#cost[next] = cost;
        this.#from[next] = current;
        open.push(next, cost + estimate(next));
      });
    }
    return null;
  }

  /** Drops points that a straight line can skip. */
  #straighten(start: Point, points: Point[]): Point[] {
    const result: Point[] = [];
    let anchor = start;
    for (let i = 0; i < points.length - 1; i++) {
      if (this.#lineIsClear(anchor, points[i + 1]!)) continue;
      anchor = points[i]!;
      result.push(anchor);
    }
    result.push(points.at(-1)!);
    return result;
  }
}

/** Smallest priority first. */
class MinHeap {
  readonly #items: number[] = [];
  readonly #priorities: number[] = [];

  push(item: number, priority: number): void {
    let i = this.#items.length;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.#priorities[parent]! <= priority) break;
      this.#items[i] = this.#items[parent]!;
      this.#priorities[i] = this.#priorities[parent]!;
      i = parent;
    }
    this.#items[i] = item;
    this.#priorities[i] = priority;
  }

  pop(): number | undefined {
    const top = this.#items[0];
    const item = this.#items.pop();
    const priority = this.#priorities.pop();
    const size = this.#items.length;
    if (item === undefined || priority === undefined || size === 0) return top;
    let i = 0;
    for (;;) {
      let child = i * 2 + 1;
      if (child >= size) break;
      if (child + 1 < size && this.#priorities[child + 1]! < this.#priorities[child]!) child++;
      if (this.#priorities[child]! >= priority) break;
      this.#items[i] = this.#items[child]!;
      this.#priorities[i] = this.#priorities[child]!;
      i = child;
    }
    this.#items[i] = item;
    this.#priorities[i] = priority;
    return top;
  }
}
