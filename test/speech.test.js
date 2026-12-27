import test from 'node:test';
import assert from 'node:assert/strict';
import { question, speech, waited } from '../lib/speech.js';
import { AGENT, SPEAKER } from '../lib/voices.js';
import { ALL, voiceLang } from '../lib/text.js';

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

test('every language can speak the numbers, and has a voice', () => {
  for (const lang of Object.keys(ALL)) {
    assert.match(speech(lang, loan), /12.*24\.2.*26,500/, lang);
    assert.match(question(lang, 'challenge', loan), /24\.2%/, lang);
    assert.ok(SPEAKER[voiceLang(lang)] && AGENT[voiceLang(lang)], lang);
  }
});

test('only our own questions can be spoken', () => {
  assert.equal(question('en', 0), ALL.en.asks[0]);
  for (const bad of [9, 'length', 'read this', {}, null]) assert.equal(question('en', bad, loan) ?? null, null);
  assert.equal(question('en', 'challenge', { principal: 'x' }), null);
});

test('saving first is spoken from our own maths', () => {
  assert.equal(waited('en', loan, 3), 'If you save for 3 months first, you will have 15,500 rupees of your own, and 3,720 rupees stay in your pocket.');
  for (const months of [0, 21, 2.5, '3', null]) assert.equal(waited('en', loan, months), null);
  assert.equal(waited('en', { ...loan, principal: null }, 3), null);
});
