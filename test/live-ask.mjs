// Speaks five "what if" questions in every language to /api/ask and checks which values the agent changes.
// node --env-file=.env.local test/live-ask.mjs [http://localhost:3000] [hi ta ...]      (uses Sarvam credits)
import { ALL } from '../lib/text.js';
import { SPEAKER, say } from '../lib/voices.js';
if (process.env.NODE_TEST_CONTEXT) process.exit(); // a plain `node --test` must not spend credits

const args = process.argv.slice(2), base = args.find((a) => a.startsWith('http')) ?? 'http://localhost:3000', only = args.filter((a) => ALL[a]);
const offer = { principal: 100000, months: 24, emi: null, rate: 12, type: 'flat', fee: 3500, insurance: 1500 };
let right = 0, total = 0;
const times = [];
await Promise.all((only.length ? only : Object.keys(SPEAKER)).map(async (lang, i) => {
  const t = ALL[lang], asks = [[t.whatAsk.insurance, { insurance: 0 }], [t.whatAsk.fee, { charges: 0 }], [t.whatAsk.reducing, { rate_type: 'reducing' }], [t.whatAsk.months(t.months(12)), { months: 12 }], [t.whatEg, { monthly_budget: 4000 }]];
  for (const [text, want] of asks) {
    const form = new FormData();
    form.set('audio', new Blob([Buffer.from(await say(text, lang, SPEAKER[lang]), 'base64')], { type: 'audio/mpeg' }));
    form.set('lang', lang); form.set('offer', JSON.stringify(offer));
    const t0 = Date.now(), res = await fetch(`${base}/api/ask`, { method: 'POST', body: form, headers: { 'x-real-ip': `test-ask-${i}` } }), got = await res.json();
    times.push(Date.now() - t0); total++;
    if (JSON.stringify(got.changes) === JSON.stringify([want])) right++; else console.log(lang, '|', text, '|', got.heard, '|', JSON.stringify(got.changes ?? got.error));
  }
}));
times.sort((a, b) => a - b);
console.log(`${right} of ${total} right. Middle ${times[times.length >> 1]} ms, slowest ${times.at(-1)} ms`);
