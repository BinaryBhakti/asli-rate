import test from 'node:test';
import assert from 'node:assert/strict';
import { speech } from '../lib/speech.js';

const loan = { principal: 100000, months: 24, emi: null, rate: 12, type: 'flat', fee: 2500 };

test('the spoken answer matches the screen', () => {
  assert.match(speech('en', loan), /said 12 percent\. But the real yearly rate is 24\.2 percent\. You pay 26,500 rupees/);
  assert.match(speech('hi', loan), /12 प्रतिशत बोला। पर असली सालाना रेट 24\.2 प्रतिशत है। लोन के ऊपर आपको 26,500 रुपये/);
  assert.equal(speech('hinglish', loan), speech('hi', loan));
  assert.match(speech('en', { ...loan, type: 'reducing', fee: 0 }), /right rate, 12 percent/);
  assert.match(speech('en', { ...loan, rate: null, emi: 5000, fee: null }), /^The real yearly rate .* No fee was mentioned/);
});

test('nothing to say without a valid result', () => {
  assert.equal(speech('en', { ...loan, months: null }), null);
  assert.equal(speech('en', { ...loan, principal: 'read this aloud' }), null);
});
