import { type Look, parseLook } from '../profile/look.ts';
import { cleanNickname } from '../profile/nickname.ts';
import type { Pose } from './poses.ts';
import { PROTOCOL_VERSION } from './version.ts';

/** Another player as the server describes them. */
export interface Person {
  readonly id: number;
  readonly name: string;
  readonly look: Look;
  readonly pose: Pose;
}

/** A channel's number, counted from 1, and how many people are in it. */
export type ChannelCount = readonly [number: number, count: number];

export type Refusal = 'outdated' | 'full' | 'busy';

/** A name is null if what arrived cannot be one. */
export type ClientMessage =
  | {
      readonly t: 'hello';
      readonly protocol: number;
      readonly build: string;
      readonly name: string | null;
      readonly look: Look;
      /** The channel that is wanted, if any. */
      readonly channel: number | null;
      /** False while the player is somewhere else, such as in a match. */
      readonly here: boolean;
      readonly pose: Pose;
    }
  /** Greets in another version of the protocol. Nothing else about it can be trusted. */
  | { readonly t: 'foreign' }
  | { readonly t: 'me'; readonly name: string | null; readonly look: Look }
  | { readonly t: 'here'; readonly pose: Pose }
  | { readonly t: 'away' }
  /** To another channel. */
  | { readonly t: 'go'; readonly channel: number };

export type ServerMessage =
  /** One's own id and name as others see it, and everybody who is in the channel. Sent on every arrival. */
  | { readonly t: 'welcome'; readonly id: number; readonly name: string; readonly channel: number; readonly people: readonly Person[] }
  | { readonly t: 'join'; readonly person: Person }
  | { readonly t: 'leave'; readonly id: number }
  | { readonly t: 'me'; readonly id: number; readonly name: string; readonly look: Look }
  /** `size` is how many people a channel holds. */
  | { readonly t: 'online'; readonly total: number; readonly size: number; readonly channels: readonly ChannelCount[] }
  | { readonly t: 'refused'; readonly why: Refusal };

type Fields = Record<string, unknown>;

/** Null unless the text is a JSON object. */
function fieldsOf(value: unknown): Fields | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Fields) : null;
}
function parse(text: string): Fields | null {
  try {
    return fieldsOf(JSON.parse(text));
  } catch {
    return null;
  }
}

const isCount = (value: unknown, least = 0): value is number => Number.isInteger(value) && (value as number) >= least && (value as number) <= 65535;
const nameFrom = (value: unknown): string | null => (typeof value === 'string' ? cleanNickname(value.slice(0, 1000)) : null);

function poseFrom(value: unknown): Pose | null {
  const fields = fieldsOf(value);
  if (!fields) return null;
  const { x, z, y, facing, grounded } = fields;
  if (![x, z, y, facing].every(Number.isFinite) || typeof grounded !== 'boolean') return null;
  return { x: x as number, z: z as number, y: y as number, facing: facing as number, grounded };
}

function personFrom(value: unknown): Person | null {
  const fields = fieldsOf(value);
  const name = nameFrom(fields?.name);
  const pose = poseFrom(fields?.pose);
  return fields && isCount(fields.id, 1) && name !== null && pose ? { id: fields.id, name, look: parseLook(fields.look), pose } : null;
}

/** All of a list, or null if one part is wrong. */
function all<T>(value: unknown, one: (part: unknown) => T | null): T[] | null {
  if (!Array.isArray(value)) return null;
  const parts = value.map(one);
  return parts.includes(null) ? null : (parts as T[]);
}

/** What a player sent, or null if it makes no sense. Never throws. */
export function readClient(text: string): ClientMessage | null {
  const m = parse(text);
  if (!m) return null;
  switch (m.t) {
    case 'hello': {
      if (!Number.isInteger(m.protocol)) return null;
      if (m.protocol !== PROTOCOL_VERSION) return { t: 'foreign' };
      const pose = poseFrom(m.pose);
      if (!pose || typeof m.build !== 'string' || typeof m.here !== 'boolean' || !(m.channel === null || isCount(m.channel, 1))) return null;
      return { t: 'hello', protocol: PROTOCOL_VERSION, build: m.build.slice(0, 64), name: nameFrom(m.name), look: parseLook(m.look), channel: m.channel, here: m.here, pose };
    }
    case 'me':
      return { t: 'me', name: nameFrom(m.name), look: parseLook(m.look) };
    case 'here': {
      const pose = poseFrom(m.pose);
      return pose && { t: 'here', pose };
    }
    case 'away':
      return { t: 'away' };
    case 'go':
      return isCount(m.channel, 1) ? { t: 'go', channel: m.channel } : null;
    default:
      return null;
  }
}

const REFUSALS: readonly Refusal[] = ['outdated', 'full', 'busy'];

/** What the server sent, or null if it makes no sense. Never throws. */
export function readServer(text: string): ServerMessage | null {
  const m = parse(text);
  if (!m) return null;
  switch (m.t) {
    case 'welcome': {
      const people = all(m.people, personFrom);
      const name = nameFrom(m.name);
      return isCount(m.id, 1) && name !== null && isCount(m.channel, 1) && people ? { t: 'welcome', id: m.id, name, channel: m.channel, people } : null;
    }
    case 'join': {
      const person = personFrom(m.person);
      return person && { t: 'join', person };
    }
    case 'leave':
      return isCount(m.id, 1) ? { t: 'leave', id: m.id } : null;
    case 'me': {
      const name = nameFrom(m.name);
      return isCount(m.id, 1) && name !== null ? { t: 'me', id: m.id, name, look: parseLook(m.look) } : null;
    }
    case 'online': {
      const channels = all(m.channels, (c): ChannelCount | null => (Array.isArray(c) && c.length === 2 && isCount(c[0], 1) && isCount(c[1]) ? [c[0], c[1]] : null));
      return isCount(m.total) && isCount(m.size, 1) && channels ? { t: 'online', total: m.total, size: m.size, channels } : null;
    }
    case 'refused': {
      const why = REFUSALS.find((r) => r === m.why);
      return why ? { t: 'refused', why } : null;
    }
    default:
      return null;
  }
}

/** For sending. */
export const writeMessage = (message: ClientMessage | ServerMessage): string => JSON.stringify(message);
