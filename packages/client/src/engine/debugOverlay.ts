import type { WebGLRenderer } from 'three';

export interface FrameStats {
  readonly fps: number;
  /** Longest frame of the last 5 seconds, in milliseconds. */
  readonly slowest: number;
  /** The same two numbers for the last minute. */
  readonly minute: { readonly fps: number; readonly slowest: number; readonly seconds: number };
  readonly calls: number;
  readonly triangles: number;
}

/** Performance numbers for development, shown only with `?debug=1`. Not part of the game's interface. */
export class DebugOverlay {
  readonly #element = document.createElement('pre');
  readonly #getRenderer: () => WebGLRenderer;
  #frames: { at: number; ms: number }[] = [];
  #last = 0;
  #shown = 0;

  readonly #getLevel: () => string;

  constructor(getRenderer: () => WebGLRenderer, getLevel: () => string, parent: HTMLElement) {
    this.#getRenderer = getRenderer;
    this.#getLevel = getLevel;
    this.#element.id = 'debug';
    parent.append(this.#element);
  }

  get stats(): FrameStats {
    const since = (ms: number) => {
      const frames = this.#frames.filter((f) => f.at > this.#last - ms);
      const total = frames.reduce((sum, f) => sum + f.ms, 0);
      return {
        fps: total > 0 ? Math.round((frames.length * 1000) / total) : 0,
        slowest: Math.round(frames.reduce((max, f) => Math.max(max, f.ms), 0)),
        seconds: Math.round(total / 1000),
      };
    };
    const { calls, triangles } = this.#getRenderer().info.render;
    return { fps: since(1000).fps, slowest: since(5000).slowest, minute: since(60_000), calls, triangles };
  }

  /** Call after a pause, which is not a slow frame. */
  resume(): void {
    this.#last = 0;
  }

  /** Call after drawing each frame. */
  frame(now: number): void {
    if (this.#last > 0) this.#frames.push({ at: now, ms: now - this.#last });
    this.#last = now;
    while (this.#frames.length > 0 && this.#frames[0]!.at < now - 60_000) this.#frames.shift();
    if (now - this.#shown < 250) return;
    this.#shown = now;
    const { fps, slowest, minute, calls, triangles } = this.stats;
    const { geometries, textures } = this.#getRenderer().info.memory;
    this.#element.textContent =
      `${fps} fps  slowest ${slowest} ms\nlast ${minute.seconds} s: ${minute.fps} fps  slowest ${minute.slowest} ms\n${calls} calls  ${Math.round(triangles / 1000)}k triangles\n` +
      `${geometries} geometries  ${textures} textures\ndetail level ${this.#getLevel()}`;
  }
}
