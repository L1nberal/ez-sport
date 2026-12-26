import { DEFAULT_LOOK, type Look } from '@racket/shared';
import { BufferGeometry, type SkinnedMesh, Texture } from 'three';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { buildBody } from './body.ts';
import { type Chibi, createChibi } from './index.ts';

// Faces are drawn on a canvas, which does not exist here. What is drawn does not matter.
const context: unknown = new Proxy(() => {}, { get: (_, key) => (key === Symbol.toPrimitive ? () => 0 : context), apply: () => context, set: () => true });
beforeAll(() => void vi.stubGlobal('document', { createElement: () => ({ getContext: () => context }) }));
afterAll(() => void vi.unstubAllGlobals());

const PINK: Look = { ...DEFAULT_LOOK, hair: 'bun', shirt: 'pink' };
const body = ({ group }: Chibi) => (group.getObjectByName('chibi') as SkinnedMesh).geometry;
const size = (geometry: BufferGeometry) => geometry.getAttribute('position').count;

test('a hundred people who come and go leave nothing behind', () => {
  const made = new Set<object>();
  const freed = new Set<object>();
  const count = (thing: BufferGeometry | Texture) => {
    if (made.has(thing)) return;
    made.add(thing);
    (thing as Texture).addEventListener('dispose', () => freed.add(thing));
  };
  const stays = createChibi(DEFAULT_LOOK);
  const kept = body(stays);
  let gone = false;
  kept.addEventListener('dispose', () => (gone = true));
  for (let i = 0; i < 100; i++) {
    const chibi = createChibi(i % 3 === 0 ? DEFAULT_LOOK : PINK, { plain: i % 2 === 0 });
    chibi.setPlain(i % 4 < 2);
    if (i % 5 === 0) chibi.setLook(PINK);
    if (body(chibi) !== kept) count(body(chibi));
    chibi.cheer();
    chibi.dispose();
  }
  expect(made.size).toBeGreaterThan(20);
  expect(freed.size).toBe(made.size);
  expect(gone).toBe(false);
  expect(body(stays)).toBe(kept);
});

test('people who look alike share one body, simple or not', () => {
  const [a, b] = [createChibi(PINK), createChibi(PINK, { plain: true })];
  expect(body(a)).not.toBe(body(b));
  a.setPlain(true);
  expect(body(a)).toBe(body(b));
  b.dispose();
  a.setPlain(false);
  a.setPlain(true);
  expect(size(body(a))).toBeLessThan(size(buildBody(PINK)) / 2);
});

test('a look that changes while the body is simple is right both ways', () => {
  const chibi = createChibi(DEFAULT_LOOK);
  chibi.setPlain(true);
  chibi.setLook(PINK);
  const simple = body(chibi);
  chibi.setPlain(false);
  expect(size(body(chibi))).toBe(size(buildBody(PINK)));
  chibi.setPlain(true);
  expect(body(chibi)).toBe(simple);
  expect(size(simple)).toBeLessThan(size(buildBody(PINK)) / 2);
});
