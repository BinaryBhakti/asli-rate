import test from 'node:test';
import assert from 'node:assert/strict';
import { POST } from '../api/rate.js';

const ask = async (body) => (await POST(new Request('http://x', { method: 'POST', body: JSON.stringify(body) }))).json();

test('the calculator the voice agent calls', async () => {
  const ok = await ask({ language: 'English', principal: '1,00,000', months: '24', rate: '12%', rate_type: 'Flat', charges: 2500, emi: '' });
  assert.deepEqual([ok.real_yearly_rate, ok.extra_rupees, ok.emi], [24.2, 26500, 5167]);
  assert.match(ok.reply, /Say exactly this.*24\.2 percent.*26,500/);
  assert.match((await ask({ principal: 100000, rate: 12 })).reply, /Ask the caller for: how many months, whether the rate is flat or reducing/);
  assert.match((await ask({ principal: 100000, months: 24, emi: 3000 })).reply, /never repay/);
  for (const bad of [null, {}, { principal: 'lots' }]) assert.doesNotMatch(JSON.stringify(await ask(bad)), /\d/, 'no number without a loan');
});
