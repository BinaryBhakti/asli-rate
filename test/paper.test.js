import test from 'node:test';
import assert from 'node:assert/strict';
import { merge } from '../lib/paper.js';

const a = { principal: 100000, months: 24, emi: 5167, rate: 12, rate_type: 'flat', processing: 2000, insurance: 1500, otherFees: null, foreclosure: '4%', late_fee: 'null' };

test('two readers that agree give one offer, with every fee added', () => {
  const r = merge([a, { ...a }]);
  assert.deepEqual(r.offer, { principal: 100000, months: 24, emi: 5167, rate: 12, type: 'flat', fee: 3500 });
  assert.deepEqual(r.fees, { processing: 2000, insurance: 1500 });
  assert.deepEqual(r.ask, {}); assert.deepEqual(r.terms, { foreclosure: '4%', lateFee: null });
});

test('readers that differ: ask, never pick', () => {
  const r = merge([a, { ...a, emi: 5761, rate_type: 'reducing' }]);
  assert.equal(r.offer.emi, null); assert.deepEqual(r.ask.emi, [5167, 5761]); assert.equal(r.offer.type, null);
});

test('one reader is enough, and junk is dropped', () => {
  const r = merge([{ principal: 'lots', months: 0, emi: -5, rate: 0, rate_type: 'not stated', processing: 0 }]);
  assert.deepEqual(r.offer, { principal: null, months: null, emi: null, rate: 0, type: null, fee: null });
});

test('a late penalty is not an upfront fee', () => {
  const r = merge([{ ...a, late_fee: '₹500 per missed EMI' }, { ...a, otherFees: 500, late_fee: null }]);
  assert.equal(r.offer.fee, 3500); assert.deepEqual(r.ask, {});
});
