import type { IUniform } from 'three';

/** Time for the coloured lights. Stands still for people who prefer less motion. */
export const showTime: IUniform<number> = { value: 0 };
const still = window.matchMedia('(prefers-reduced-motion: reduce)');
export function setShowTime(time: number): void {
  if (!still.matches) showTime.value = time;
}

/** GLSL: gold, red, green and blue, travelling from tail to head. */
export const DRAGON_LIGHT = /* glsl */ `
  vec3 dragonLight(float x, float t) {
    float at = mod(t / 9.0 - (x + 80.0) / 150.0 * 0.8, 4.0);
    vec3 gold = vec3(1.0, 0.5, 0.06), red = vec3(1.0, 0.07, 0.06), green = vec3(0.08, 0.9, 0.22), blue = vec3(0.08, 0.3, 1.0);
    vec3 c = mix(gold, red, smoothstep(0.55, 1.0, at));
    c = mix(c, green, smoothstep(1.55, 2.0, at));
    c = mix(c, blue, smoothstep(2.55, 3.0, at));
    return mix(c, gold, smoothstep(3.55, 4.0, at));
  }`;
