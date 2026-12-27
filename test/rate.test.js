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
  const monthly = { language: 'English', principal: 100000, months: 12, rate: 2, rate_type: 'flat', rate_period: 'month' };
  const m = await ask(monthly);
  assert.equal(m.real_yearly_rate, 41.7); assert.match(m.reply, /2% a month is 24% a year\. The agent said 24 percent/);
  for (const rate_period of ['year', '', undefined]) assert.equal((await ask({ ...monthly, rate_period })).real_yearly_rate, 3.7);
  assert.equal((await ask({ ...monthly, rate: 12, rate_period: 'month' })).real_yearly_rate, 21.5, '144% a year is far likelier a slip');
  for (const bad of [null, {}, { principal: 'lots' }]) assert.doesNotMatch(JSON.stringify(await ask(bad)), /\d/, 'no number without a loan');
});
