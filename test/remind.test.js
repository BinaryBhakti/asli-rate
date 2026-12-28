import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL } from '../lib/text.js';
import { reminders } from '../public/remind.js';

test('the reminder starts on the 1st of next month and repeats for the months chosen', () => {
  const file = reminders({ title: 'Put ₹5,167 aside', notes: 'One; two\nthree', months: 5, now: new Date(2026, 11, 28, 23, 30) }), lines = file.replace(/\r\n /g, '').split('\r\n');
  for (const l of ['DTSTART:20270101T100000', 'RRULE:FREQ=MONTHLY;COUNT=5', 'SUMMARY:Put ₹5\\,167 aside', 'DESCRIPTION:One\\; two\\nthree']) assert.ok(lines.includes(l), l);
  assert.match(reminders({ title: 'a', notes: 'b', months: 1, now: new Date(2027, 0, 31) }), /DTSTART:20270201T/, 'January 31 leads to February 1, not March');
});

test('no line is longer than a calendar may refuse, in any language', () => {
  for (const [code, t] of Object.entries(ALL)) for (const line of reminders({ title: t.remindTitle('₹5,167'), notes: t.saveSplit('₹25,835', '₹74,165'), months: 5 }).split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75, `${code}: ${line}`);
});
