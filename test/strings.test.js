import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { LANGUAGES, TEXT } from '../public/strings.js';
import { ALL } from '../lib/text.js';

const shape = (v) => (typeof v === 'function' ? 'function' : Array.isArray(v) ? v.map(shape) : typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, shape(v[k])])) : v ? 'text' : 'EMPTY');

test('all languages have the same text', () => {
  for (const code of Object.keys(LANGUAGES)) assert.deepEqual(shape(ALL[code]), shape(TEXT.hi), code);
  const all = JSON.stringify([TEXT.hinglish, TEXT.en], (k, v) => (typeof v === 'function' ? v(1, 2, 3, 4, 5) : v));
  assert.doesNotMatch(all, /[\u0900-\u097f]/, 'Hindi script left in a Roman-letter language');
});

test('translations keep every number and every gap to fill', () => {
  const leaves = (v) => (typeof v === 'object' ? Object.values(v).flatMap(leaves) : [typeof v === 'function' ? v('{a}', '{b}', '{c}', '{d}', '{e}') : v]);
  const marks = (s) => s.match(/\{\w\}|\d+(?:,\d+)*/g) ?? [];
  const en = leaves(ALL.en);
  for (const code of Object.keys(LANGUAGES).slice(3)) leaves(ALL[code]).forEach((text, i) => { for (const m of marks(en[i])) assert.ok(marks(text).includes(m), `${code}: "${text}" lost ${m}`); });
});

test('no text pattern that leaves older iPhones with a blank page', () => {
  const folder = new URL('../public/', import.meta.url); // Safari before 16.4 cannot read (?<= and (?<!, and then runs none of the file
  for (const f of readdirSync(folder, { recursive: true }).filter((f) => f.endsWith('.js'))) assert.doesNotMatch(readFileSync(new URL(f, folder), 'utf8'), /\(\?<[=!]/, f);
});
