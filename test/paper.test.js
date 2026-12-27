import test from 'node:test';
import assert from 'node:assert/strict';
import { merge, printed } from '../lib/paper.js';

const a = { principal: 100000, months: 24, emi: 5167, rate: 12, rate_type: 'flat', processing: 2000, insurance: 1500, otherFees: null, foreclosure: '4%', late_fee: 'null' };

test('two readers that agree give one offer, with every fee added', () => {
  const r = merge([a, { ...a }]);
  assert.deepEqual(r.offer, { principal: 100000, months: 24, emi: 5167, rate: 12, type: 'flat', fee: 3500 });
  assert.deepEqual(r.fees, { processing: 2000, insurance: 1500 });
  assert.deepEqual(r.ask, {}); assert.deepEqual(r.terms, { foreclosure: '4%', lateFee: null });
});

test('readers that differ: ask, never pick', () => {
  const r = merge([{ ...a, emi: 5300 }, { ...a, emi: 5761, rate_type: 'reducing' }]); // neither EMI fits 12%
  assert.equal(r.offer.emi, null); assert.deepEqual(r.ask.emi, [5300, 5761]); assert.equal(r.offer.type, null);
});

test('one reader is enough, and junk is dropped', () => {
  const r = merge([{ principal: 'lots', months: 0, emi: -5, rate: 0, rate_type: 'not stated', processing: 0 }]);
  assert.deepEqual(r.offer, { principal: null, months: null, emi: null, rate: 0, type: null, fee: null });
});

test('printed amounts are read by our code', () => {
  for (const [text, field, want] of [['₹1,50,000', 'principal', 150000], ['Rs. 5,000/-', 'emi', 5000], ['3 years', 'months', 36], ['36 months', 'months', 36], ['9.5% p.a. (flat)', 'rate', 9.5], ['0% (no cost EMI)', 'rate', 0], ['15', 'rate', 15],
    ['2% of loan amount (₹2,000)', 'processing', 2000], ['2%', 'processing', null], ['₹१,५०,०००', 'principal', 150000], ['৳২০,০০০', 'principal', 20000], ['₹௨௦,௦௦௦', 'principal', 20000], ['-1', 'emi', null], ['NIL', 'insurance', null], [null, 'emi', null]]) assert.equal(printed(text, field), want, `${text} as ${field}`);
});

test('a dropped ",000" is a misreading, not a second answer', () => {
  const r = merge([{ ...a, principal: 20 }, a]);
  assert.equal(r.offer.principal, 100000); assert.deepEqual(r.ask, {});
  assert.equal(merge([{ ...a, rate: 0 }]).offer.rate, 0);
});

test('numbers that prove each other beat a reader that slipped a row', () => {
  const bike = { principal: 90000, months: 36, emi: 3213, rate: 9.5, rate_type: 'flat', processing: 1800, insurance: 3600, otherFees: 750 };
  const r = merge([bike, { ...bike, principal: 112000, processing: 3600, insurance: 750, otherFees: null }]);
  assert.equal(r.offer.principal, 90000); assert.equal(r.offer.fee, 6150); assert.deepEqual(r.ask, {});
  assert.equal(merge([{ ...bike, late_fee: null, otherFees: 1250 }, { ...bike, principal: 112000, late_fee: '₹500 a month' }]).offer.fee, 6650);
  assert.equal(merge([{ ...bike, otherFees: 500 }, { ...bike, principal: 112000, late_fee: '₹500 a month' }]).offer.fee, 5400); // the other reader's label still counts
  assert.deepEqual(merge([bike, { ...bike, processing: 1300 }]).ask, { fee: [5650, 6150] }); // fees prove nothing: ask
});

test('a photo that is too hard to read is not trusted', () => {
  const guess = { principal: 94000, months: 8, emi: 12800, rate: 0, rate_type: 'not stated' }, blind = { principal: -1, months: -1, emi: -1, rate: -1 };
  assert.equal(merge([guess, blind]), null);
  assert.equal(merge([guess, { ...guess, principal: 34000, emi: 2000 }]), null);
  assert.equal(merge([{ ...guess, emi: 2000 }, { ...guess, months: null, emi: 2380 }]), null); // one differs, but only two agree
  assert.equal(merge([{ ...a, emi: 5169 }, blind]), null); // ₹2 off is a misread digit
  assert.equal(merge([a, blind]).offer.emi, 5167); // proven: 1,00,000 at 12% flat for 24 months is 5,167
});

test('a late penalty is not an upfront fee', () => {
  const r = merge([{ ...a, late_fee: '₹500 per missed EMI' }, { ...a, otherFees: 500, late_fee: null }]);
  assert.equal(r.offer.fee, 3500); assert.deepEqual(r.ask, {});
});
