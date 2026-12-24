import type { MoodId } from '@racket/shared';
import { Color, Vector3 } from 'three';
import { PALETTE } from './palette.ts';

/** Everything about the light that changes with the time of day. */
export interface Mood {
  readonly skyTop: Color;
  readonly skyMiddle: Color;
  /** At the horizon, and what far things fade into. */
  readonly haze: Color;
  /** Of the sun, or of the moon at night. */
  readonly sunColor: Color;
  readonly sunDirection: Vector3;
  readonly sunIntensity: number;
  readonly shadow: number;
  readonly hemiSky: Color;
  readonly hemiGround: Color;
  readonly hemiIntensity: number;
  readonly fogNear: number;
  readonly fogFar: number;
  readonly cloudLight: Color;
  readonly cloudShadow: Color;
  /** Tints surfaces that draw themselves without lights, such as water. */
  readonly ambient: Color;
  /** 0 to 1: stars, and a moon in place of the sun. */
  readonly stars: number;
  /** 0 to 1: windows, lamps and lanterns. */
  readonly lamps: number;
  readonly exposure: number;
  readonly bloom: number;
  /** Strength of reflections of the sky. */
  readonly environment: number;
}

/** The light of this moment, for surfaces that work out reflections themselves. Kept up to date by the sky. */
export const moodLight = {
  top: { value: new Color() },
  middle: { value: new Color() },
  haze: { value: new Color() },
  sunColor: { value: new Color() },
  sunDirection: { value: new Vector3(0, 1, 0) },
  stars: { value: 0 },
};
export function setMoodLight(mood: Mood): void {
  moodLight.top.value = mood.skyTop;
  moodLight.middle.value = mood.skyMiddle;
  moodLight.haze.value = mood.haze;
  moodLight.sunColor.value = mood.sunColor;
  moodLight.sunDirection.value = mood.sunDirection;
  moodLight.stars.value = mood.stars;
}

const color = (hex: number) => new Color(hex);
/** From the compass bearing in degrees (0 north, 90 east) and the height above the horizon. */
function direction(bearing: number, elevation: number): Vector3 {
  const [b, e] = [(bearing * Math.PI) / 180, (elevation * Math.PI) / 180];
  return new Vector3(Math.sin(b) * Math.cos(e), Math.sin(e), -Math.cos(b) * Math.cos(e));
}

export const MOODS: Record<MoodId, Mood> = {
  day: {
    skyTop: color(PALETTE.skyTop),
    skyMiddle: color(PALETTE.skyMiddle),
    haze: color(PALETTE.haze),
    sunColor: color(PALETTE.sun),
    sunDirection: new Vector3(40, 65, 35).normalize(),
    sunIntensity: 3.3,
    shadow: 0.82,
    hemiSky: color(PALETTE.hemiSky),
    hemiGround: color(PALETTE.hemiGround),
    hemiIntensity: 1.15,
    fogNear: 48,
    fogFar: 330,
    cloudLight: color(0xffffff),
    cloudShadow: color(0xb9d8f5),
    ambient: color(0xffffff),
    stars: 0,
    lamps: 0,
    exposure: 1.08,
    bloom: 0.12,
    environment: 0.32,
  },
  sunset: {
    skyTop: color(0x4a3fa0),
    skyMiddle: color(0xf07a86),
    haze: color(0xffc48c),
    sunColor: color(0xffa552),
    sunDirection: direction(-30, 14),
    sunIntensity: 3.2,
    shadow: 0.7,
    hemiSky: color(0xffd3c4),
    hemiGround: color(0x9a7a86),
    hemiIntensity: 1.35,
    fogNear: 40,
    fogFar: 330,
    cloudLight: color(0xffd9b8),
    cloudShadow: color(0xc0708c),
    ambient: color(0xffc9a8),
    stars: 0.1,
    lamps: 0.6,
    exposure: 1.05,
    bloom: 0.2,
    environment: 0.36,
  },
  night: {
    skyTop: color(0x0a1236),
    skyMiddle: color(0x243072),
    haze: color(0x3d4a8c),
    sunColor: color(0xa9c0ff),
    sunDirection: direction(24, 21),
    sunIntensity: 2.0,
    shadow: 0.62,
    hemiSky: color(0x8096f0),
    hemiGround: color(0x3f4d86),
    hemiIntensity: 1.4,
    fogNear: 40,
    fogFar: 330,
    cloudLight: color(0x5c6cae),
    cloudShadow: color(0x2a356c),
    ambient: color(0x5f74b8),
    stars: 1,
    lamps: 1,
    exposure: 1.15,
    bloom: 0.3,
    environment: 1.1,
  },
};

/** The shortest way round between two directions. */
function turn(a: Vector3, b: Vector3, t: number): Vector3 {
  const angle = a.angleTo(b);
  if (angle < 1e-4) return b.clone();
  return a
    .clone()
    .multiplyScalar(Math.sin((1 - t) * angle))
    .addScaledVector(b, Math.sin(t * angle))
    .normalize();
}

/** Part of the way from one mood to another: 0 is `a`, 1 is `b`. */
export function blendMood(a: Mood, b: Mood, t: number): Mood {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const mixed: Record<string, unknown> = {};
  for (const key of Object.keys(a) as (keyof Mood)[]) {
    const [from, to] = [a[key], b[key]];
    if (typeof from === 'number') mixed[key] = from + ((to as number) - from) * t;
    else if (from instanceof Color) mixed[key] = from.clone().lerp(to as Color, t);
    else mixed[key] = turn(from, to as Vector3, t);
  }
  return mixed as unknown as Mood;
}
