import test from 'node:test';
import assert from 'node:assert/strict';
import { MOVES, offerAfter, usable } from '../public/bargain.js';
import { calculate } from '../public/loan.js';
import { rightsFor } from '../public/rights.js';

const cost = (wins) => { const r = calculate(offerAfter(wins)); return [r.realRate, r.extra]; };

test('winning something never makes the loan dearer, in any order', () => {
  for (let bits = 0; bits < 2 ** MOVES.length; bits++) {
    const wins = MOVES.filter((_, i) => bits & (1 << i)), [rate, extra] = cost(wins);
    for (const m of MOVES.filter((x) => !wins.includes(x))) {
      const [r, e] = cost([...wins, m]);
      assert.ok(r <= rate + 1e-9 && e <= extra + 1e-6, `${m} after ${wins}`);
      if (m !== 'kfs') assert.ok(r < rate, `${m} after ${wins} changed nothing`);
    }
  }
  assert.equal(cost([])[0].toFixed(1), '25.3'); assert.equal(cost(MOVES)[0].toFixed(1), '14.0');
});

test('the agent may not name numbers or switch script', () => {
  assert.ok(usable('ठीक है सर, insurance हटा देता हूँ।', 'hi')); assert.ok(usable('All right, I’ll drop it.', 'en'));
  for (const [t, l] of [['Only 500 rupees', 'en'], ['५०० रुपये', 'hi'], ['Theek hai sir', 'hi'], ['சரி சார்', 'te'], ['', 'en'], [null, 'en'], ['x'.repeat(300), 'en']]) assert.ok(!usable(t, l), String(t));
});

test('rights fit the offer', () => {
  assert.deepEqual(rightsFor({ months: 6 }), ['kfs', 'exit', 'complain']);
  assert.deepEqual(rightsFor({ months: 24 }, ['upfront', 'forced']), ['kfs', 'insurance', 'prepay', 'exit', 'complain']);
  assert.ok(rightsFor({ months: 6 }, [], { fees: { insurance: 1500 }, terms: {} }).includes('insurance'));
});
