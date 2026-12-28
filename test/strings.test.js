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

test('a slot already brings its own unit, so no "12 months months" or "₹500 rupees"', () => {
  const RUPEES = /₹\d+ ?(रुप|রুপ|টাকা|रु|రూపా|ரூபா|રૂપિ|ರೂಪಾ|രൂപ|ਰੁਪ|ଟଙ୍କା|rup)/i;
  for (const [code, t] of Object.entries(ALL)) {
    const month = t.months(12).replace(/[\d\s]/g, '').slice(0, 3); // "months", "महीने", "மாதங்கள்" by their first letters
    for (const line of [t.whatAsk.months(t.months(12)), t.waitKeeps(t.months(12), '₹1'), t.remindHow(t.months(12))]) assert.equal(line.split(new RegExp(`12 ${month}[^\\s,]*\\s+${month}`)).length, 1, `${code}: ${line}`);
    for (const line of [t.clashBody(12, '₹1', 2, '₹3', '₹4'), t.shortBody('₹1', 2, '₹3', '₹4'), t.whatLess('₹1'), t.whatMore('₹1'), t.extra('₹1'), t.waitKeeps('1', '₹2'), t.saveSplit('₹1', '₹2'), t.saveKeep('₹1')]) assert.doesNotMatch(line, RUPEES, code);
  }
});

test('"Can it wait?" shows both costs and never tells anyone to borrow', () => {
  const ORDER = /लोन लें|loan lein|লোন নিন|લોન લો$|लोन घ्या|ਹੀ ਲੋਨ ਲਓ|ଲୋନ୍ ନିଅନ୍ତୁ|வாங்கவும்|తీసుకోండి|ತಗೊಳ್ಳಿ|എടുക്കൂ/;
  for (const [code, t] of Object.entries(ALL)) for (const line of [t.saveNow, t.saveSplit('₹1', '₹2')]) assert.doesNotMatch(line, ORDER, code);
});

test('no text pattern that leaves older iPhones with a blank page', () => {
  const folder = new URL('../public/', import.meta.url); // Safari before 16.4 cannot read (?<= and (?<!, and then runs none of the file
  for (const f of readdirSync(folder, { recursive: true }).filter((f) => f.endsWith('.js'))) assert.doesNotMatch(readFileSync(new URL(f, folder), 'utf8'), /\(\?<[=!]/, f);
});
