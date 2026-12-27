import test from 'node:test';
import assert from 'node:assert/strict';
import { LIMITS, counter, limited } from '../lib/limit.js';

const from = (ip) => new Request('http://x', { headers: { 'x-real-ip': ip } });
const DAY = 86_400_000, start = 100 * DAY;

test('limits: per minute, per day, everyone, and a fresh start next day', () => {
  for (let i = 0; i < LIMITS.minute; i++) assert.equal(limited(from('a'), start), null);
  assert.equal(limited(from('a'), start), 'busy');
  assert.equal(limited(from('b'), start), null, 'another visitor is not affected');
  assert.equal(limited(from('a'), start + 60_000), null, 'a minute later it works again');

  let t = start + DAY;
  for (let i = 0; i < LIMITS.day; i++) assert.equal(limited(from('a'), t += 6_000), null);
  assert.equal(limited(from('a'), t + 60_000), 'limit');

  t = start + 2 * DAY;
  assert.equal(limited(from('a'), t), null, 'next day');
  for (let i = 1; i < LIMITS.everyone; i++) assert.equal(limited(from(`v${i}`), t), null);
  assert.equal(limited(from('new'), t), 'limit');
});

test('each kind of use is counted on its own', () => {
  const dubs = counter({ minute: 1, day: 2, everyone: 3 }), calls = counter({ minute: 1, day: 1, everyone: 9 });
  assert.equal(dubs(from('a'), start), null); assert.equal(calls(from('a'), start), null); assert.equal(dubs(from('a'), start), 'busy');
  assert.equal(dubs(from('a'), start + 60_000), null); assert.equal(dubs(from('a'), start + 120_000), 'limit');
  assert.equal(dubs(from('b'), start), null); assert.equal(dubs(from('c'), start), 'limit');
});

test('papers cost more, so one visitor can send only a few', async () => {
  const { POST } = await import('../api/read.js'), real = globalThis.fetch, log = console.error;
  let sent = 0;
  globalThis.fetch = async () => { sent++; return new Response('{}', { status: 500 }); }; console.error = () => {};
  try {
    const send = () => { const form = new FormData(); form.set('file', new Blob(['%PDF'], { type: 'application/pdf' })); return POST(new Request('http://x', { method: 'POST', body: form, headers: { 'x-real-ip': 'p' } })); };
    for (let i = 0; i < 5; i++) assert.equal((await send()).status, 502);
    const last = await send();
    assert.equal(last.status, 429); assert.equal((await last.json()).error, 'busy'); assert.equal(sent, 5, 'a refused paper never reaches Sarvam');
  } finally { globalThis.fetch = real; console.error = log; }
});
