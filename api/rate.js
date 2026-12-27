import { calculate } from '../public/loan.js';
import { speech } from '../lib/speech.js';
import { ALL } from '../lib/text.js';

// The calculator the live voice agent calls during a call. It gets numbers and a language, and gets back one line: the exact sentence to say, or what to ask.
// Only arithmetic: no Sarvam call, nothing stored, so it needs no key.
const CODE = { hindi: 'hi', english: 'en', bengali: 'bn', marathi: 'mr', telugu: 'te', tamil: 'ta', gujarati: 'gu', kannada: 'kn', malayalam: 'ml', punjabi: 'pa', odia: 'od' };
const ASK = { principal: 'the loan amount', months: 'how many months', type: 'whether the rate is flat or reducing', emi: 'the monthly EMI' };
const WHY = { range: 'a number is impossible', fee: 'the charges are as big as the loan', 'too-little': 'the instalments never repay the loan', mismatch: 'the EMI and the interest rate do not fit together' };

// The agent may send "1,00,000", "24" or "" where a number belongs.
const number = (v) => { const n = typeof v === 'string' ? (v.trim() ? Number(v.replace(/[,₹%\s]/g, '')) : null) : v; return Number.isFinite(n) ? n : null; };

export async function POST(request) {
  const b = (await request.json().catch(() => null)) ?? {};
  const type = String(b.rate_type ?? '').toLowerCase(), told = number(b.rate), lang = CODE[String(b.language ?? '').toLowerCase()] ?? 'hi';
  // "2% a month" is 24% a year. Above 10% it is taken as yearly, as in public/loan.js.
  const monthly = /month/i.test(b.rate_period) && told > 0 && told <= 10, rate = monthly ? Math.round(told * 1200) / 100 : told;
  const offer = { principal: number(b.principal), months: number(b.months), rate, emi: number(b.emi) || null, fee: number(b.charges), type: ['flat', 'reducing'].includes(type) ? type : null };
  const r = calculate(offer);
  if (r.need) return Response.json({ reply: `Not ready, there is no rate yet. Ask the caller for: ${r.need.map((k) => ASK[k]).join(', ')}.` });
  if (r.error) return Response.json({ reply: `There is no rate, because ${WHY[r.error]}. Tell the caller this and ask them to check the numbers.` });
  return Response.json({ reply: `Say exactly this, and add no other number: ${monthly ? `${ALL[lang].monthly(told, rate)}. ` : ''}${speech(lang, offer)}`, real_yearly_rate: Number(r.realRate.toFixed(1)), extra_rupees: Math.round(r.extra), emi: Math.round(r.emi) });
}
