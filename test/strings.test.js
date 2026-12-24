import test from 'node:test';
import assert from 'node:assert/strict';
import { LANGUAGES, TEXT } from '../public/strings.js';

const shape = (v) => (typeof v === 'function' ? `f${v.length}` : Array.isArray(v) ? v.map(shape) : typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, shape(v[k])])) : v ? 'text' : 'EMPTY');

test('all languages have the same text', () => {
  for (const code of Object.keys(LANGUAGES)) assert.deepEqual(shape(TEXT[code]), shape(TEXT.hi), code);
  const all = JSON.stringify([TEXT.hinglish, TEXT.en], (k, v) => (typeof v === 'function' ? v(1, 2, 3, 4, 5) : v));
  assert.doesNotMatch(all, /[\u0900-\u097f]/, 'Hindi script left in a Roman-letter language');
});
