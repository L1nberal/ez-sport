import type { WebGLRenderer } from 'three';

export interface FrameStats {
  readonly fps: number;
  /** Longest frame of the last 5 seconds, in milliseconds. */
  readonly slowest: number;
  readonly calls: number;
  readonly triangles: number;
}

/** Performance numbers for development, shown only with `?debug=1`. Not part of the game's interface. */
export class DebugOverlay {
  readonly #element = document.createElement('pre');
  readonly #renderer: WebGLRenderer;
  #frames: { at: number; ms: number }[] = [];
  #last = 0;
  #shown = 0;

  constructor(renderer: WebGLRenderer, parent: HTMLElement) {
    this.#renderer = renderer;
    this.#element.id = 'debug';
    parent.append(this.#element);
  }

  get stats(): FrameStats {
    const recent = this.#frames.filter((f) => f.at > this.#last - 1000);
    const total = recent.reduce((sum, f) => sum + f.ms, 0);
    return {
      fps: total > 0 ? Math.round((recent.length * 1000) / total) : 0,
      slowest: Math.round(this.#frames.reduce((max, f) => Math.max(max, f.ms), 0)),
      calls: this.#renderer.info.render.calls,
      triangles: this.#renderer.info.render.triangles,
    };
  }

  /** Call after drawing each frame. */
  frame(now: number): void {
    if (this.#last > 0) this.#frames.push({ at: now, ms: now - this.#last });
    this.#last = now;
    while (this.#frames.length > 0 && this.#frames[0]!.at < now - 5000) this.#frames.shift();
    if (now - this.#shown < 250) return;
    this.#shown = now;
    const { fps, slowest, calls, triangles } = this.stats;
    const { geometries, textures } = this.#renderer.info.memory;
    this.#element.textContent =
      `${fps} fps  slowest ${slowest} ms\n${calls} calls  ${Math.round(triangles / 1000)}k triangles\n` +
      `${geometries} geometries  ${textures} textures`;
  }
}
