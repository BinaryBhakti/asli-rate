import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate } from '../public/loan.js';
import { clean, whatIf, worthAsking } from '../public/whatif.js';

const flat = { principal: 100000, months: 24, emi: null, rate: 12, type: 'flat', fee: 3500 }, fees = { processing: 2000, insurance: 1500 };
const phone = { principal: 24000, months: 8, emi: 3000, rate: 0, type: null, fee: 999 };

test('only what was asked changes', () => {
  const x = whatIf(flat, fees, { insurance: 0 });
  assert.deepEqual(x.offer, { ...flat, fee: 2000 }); assert.deepEqual(x.fees, { processing: 2000, insurance: 0 });
  assert.equal(Math.round(x.was.extra - x.r.extra), 1500); assert.ok(!x.kept);
  assert.equal(whatIf(flat, fees, { charges: 0 }).offer.fee, 1500); // the insurance stays
  assert.equal(whatIf(flat, fees, { charges: 0, insurance: 0 }).offer.fee, 0);
  assert.deepEqual(whatIf(flat, fees, { rate_type: 'reducing' }).offer, { ...flat, type: 'reducing' });
  assert.equal(whatIf(flat, fees, { down_payment: 20000 }).offer.principal, 80000);
  assert.equal(whatIf(flat, {}, { insurance: 0 }).error, 'insurance');
});

test('a new length keeps the lender’s interest', () => {
  const x = whatIf(flat, fees, { months: 12 });
  assert.equal(x.r.emi.toFixed(2), (112000 / 12).toFixed(2)); assert.ok(x.kept);
  // Longer looks cheaper as a rate, and costs more rupees.
  const long = whatIf(flat, fees, { months: 48 }); assert.ok(long.r.realRate < long.was.realRate && long.r.extra > long.was.extra);
  // Only the instalment is known: the interest inside it is kept.
  const emi = { principal: 50000, months: 12, emi: 5000, rate: null, type: null, fee: 0 }, same = calculate(emi).realRate;
  assert.ok(Math.abs(whatIf(emi, {}, { months: 24 }).r.realRate - same) < 0.01);
  assert.equal(whatIf(phone, {}, { months: 12 }).r.emi, 2000);
});

test('a monthly budget gives the shortest time that fits', () => {
  const { offer, r } = whatIf(flat, fees, { monthly_budget: 4000 });
  assert.ok(r.emi <= 4000.5 && calculate({ ...offer, months: offer.months - 1 }).emi > 4000.5);
  assert.equal(whatIf(flat, fees, { monthly_budget: 500 }).error, 'cant'); // flat interest alone is 1,000 a month
});

test('nonsense from the agent is dropped, never shown', () => {
  assert.deepEqual(clean({ months: 'x', rate: -2, principal: 1e12, charges: NaN, advice: 'take it', rate_type: 'free' }), {});
  assert.deepEqual(clean(null), {});
  for (const c of [{}, { months: 24 }, { down_payment: 100000 }, { charges: 200000 }]) assert.equal(whatIf(flat, fees, c).error, 'cant', JSON.stringify(c));
  assert.equal(whatIf(phone, {}, { rate_type: 'flat' }).error, 'cant');
});

test('the menu promises only a saving that What if? then shows, biggest first', () => {
  const asks = worthAsking(flat, fees);
  assert.deepEqual(asks.map((x) => x.ask), ['reducing', 'fee', 'insurance']);
  for (const { change, saves } of asks) { const x = whatIf(flat, fees, change); assert.equal(saves, x.was.extra - x.r.extra); }
  assert.equal(Math.round(asks[0].saves), 11024);
  assert.deepEqual(worthAsking(phone, {}).map((x) => x.ask), ['fee']);
  assert.deepEqual(worthAsking({ ...flat, rate: 16, type: 'reducing', fee: 0 }, {}), []); // an honest loan: nothing to promise
});
