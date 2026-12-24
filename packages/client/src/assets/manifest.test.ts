/// <reference types="node" />
import { readdirSync, statSync } from 'node:fs';
import { expect, test } from 'vitest';
import { ASSETS, LICENCES } from './manifest.ts';

const folder = new URL('../../public/models/', import.meta.url);
const files = readdirSync(folder).filter((f) => !f.startsWith('.'));

test('every model has a record and every record has a model', () => {
  expect([...files].sort()).toEqual(ASSETS.map((a) => a.file).sort());
  expect(new Set(ASSETS.map((a) => a.id)).size).toBe(ASSETS.length);
});

test('every record is complete, with a licence we accept', () => {
  for (const asset of ASSETS) {
    for (const [field, value] of Object.entries(asset)) expect(value.trim(), `${asset.id}: ${field}`).not.toBe('');
    expect(LICENCES).toContain(asset.licence);
    expect(asset.source).not.toMatch(/^\w+:/);
    expect(asset.retrieved).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  }
});

test('all models together are at most 1 MB', () => {
  expect(files.reduce((sum, f) => sum + statSync(new URL(f, folder)).size, 0)).toBeLessThanOrEqual(1024 * 1024);
});
