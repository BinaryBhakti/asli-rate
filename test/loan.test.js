import test from 'node:test';
import assert from 'node:assert/strict';
import { answersFor, apr, calculate, cheaperAtHigherRate, interpret, saveFirst, spokenNumbers } from '../public/loan.js';

const near = (a, b, d = 0.05) => assert.ok(Math.abs(a - b) < d, `${a} is not close to ${b}`);
const none = { principal: null, rate: null, months: null, fee: null, emi: null };

test("matches RBI's published example (KFS circular RBI/2024-25/18, Annex B): 17.07%", () => {
  assert.equal(apr(19600, 969.73, 24).toFixed(2), '17.07');
  assert.equal(calculate({ principal: 20000, rate: 15, type: 'reducing', months: 24, fee: 400 }).realRate.toFixed(2), '17.07');
});

test('known loans', () => {
  near(calculate({ principal: 1e5, rate: 12, type: 'reducing', months: 12 }).realRate, 12, 1e-6);
  const flat = calculate({ principal: 1e5, rate: 12, type: 'flat', months: 24, fee: 2500 });
  near(flat.realRate, 24.2); near(flat.extra, 26500, 1);
  const phone = calculate({ principal: 18000, rate: 0, months: 6, fee: 1100, emi: 3000 });
  near(phone.realRate, 22); assert.equal(phone.extra, 1100);
  near(calculate({ principal: 1200, rate: 0, months: 12 }).realRate, 0, 1e-6);
});

test('refuses missing or impossible numbers', () => {
  assert.deepEqual(calculate({ principal: 150000, rate: 10.5, type: 'flat' }), { need: ['months'] });
  assert.deepEqual(calculate({ principal: 1e5, rate: 12, months: 12 }), { need: ['type'] });
  assert.equal(calculate({ principal: 125000, emi: 1800, months: 24 }).error, 'too-little');
  assert.equal(calculate({ principal: 1000, emi: 100, months: 12, fee: 1000 }).error, 'fee');
  for (const bad of [NaN, -5, 0, Infinity]) assert.equal(calculate({ principal: bad, emi: 100, months: 12 }).error, 'range');
});

test('reads spoken numbers', () => {
  const n = (s) => spokenNumbers(s).map((x) => x.n);
  assert.deepEqual(n('1,00,000 का लोन है, 12% फ्लैट 2 साल के लिए, 2,500 फी'), [100000, 12, 2, 2500]);
  assert.deepEqual(n('सवा लाख, साढ़े 10%, डेढ़ लाख, ढाई हज़ार, साढ़े तीन हज़ार, पौने 2 लाख'), [125000, 10.5, 150000, 2500, 3500, 175000]);
  assert.deepEqual(n('1 लाख 25 हज़ार, डेढ़ साल'), [125000, 1.5]);
  assert.deepEqual(n('एक लाख, पंद्रह लाख, पन्द्रह लाख, पाँच हज़ार, पांच हज़ार, अठ्ठावन सौ, निन्यानवे परसेंट, दो साल'), [1e5, 15e5, 15e5, 5000, 5000, 5800, 99, 2]);
  assert.deepEqual(n('pandrah लाख'), []); // unknown word: ask, do not guess 1 lakh
  assert.deepEqual(n('मुझे दो, 1800,5800'), [1800, 5800]);
});

test('reads English number words', () => {
  const n = (t) => spokenNumbers(t).map((x) => x.n);
  assert.deepEqual(n('This phone is eighteen thousand rupees, three thousand a month for six months, charge one thousand one hundred'), [18000, 3000, 6, 1100]);
  assert.deepEqual(n('one lakh twenty five thousand, five thousand one hundred sixty seven rupees, twenty-four months'), [125000, 5167, 24]);
  assert.deepEqual(n('पाँच हज़ार एक सौ सड़सठ रुपये, चौबीस महीने'), [5167, 24]);
  assert.deepEqual(n('five hundred, two years'), [500, 2]);
  assert.deepEqual(answersFor('months', 'thirty six'), [36]);
});

test('drops numbers nobody said', () => {
  const r = interpret('बस 12% है, बहुत सस्ता लोन है', { ...none, principal: 100000, rate: 12 });
  assert.equal(r.offer.principal, null);
  assert.deepEqual(Object.keys(r.ask), ['principal', 'months', 'type']);
});

test('asks when the speaker says two values', () => {
  const said = 'सवा लाख का लोन, महीने की ईएमआई 1800, 5800, 2 साल तक।';
  for (const emi of [1800, 5800]) {
    const r = interpret(said, { ...none, principal: 125000, months: 24, emi });
    assert.equal(r.offer.emi, null);
    assert.deepEqual(r.ask.emi, [1800, 5800]);
  }
  // The AI once answered 3000, and once nothing at all.
  for (const emi of [3000, null]) assert.deepEqual(interpret(said, { ...none, principal: 125000, months: 24, emi }).ask.emi, [1800, 5800]);
  assert.deepEqual(interpret(said, { ...none, principal: 125000, months: 24, emi: 1800, fee: 5800 }).ask, { emi: [1800, 5800] });
  assert.deepEqual(interpret('1 लाख, 12% नहीं 14% फ्लैट, 2 साल', { ...none, principal: 1e5, rate: 14, months: 24 }).ask, { rate: [12, 14] });
  assert.deepEqual(interpret('90,000 की बाइक, 12% flat', { ...none, rate: 12 }).ask, { principal: [90000], months: [] });
});

test('a clear offer needs no questions', () => {
  const r = interpret('फ़ोन 18,000 का है, नो कॉस्ट ईएमआई है, 3,000 महीना 6 महीने के लिए एंड प्रोसेसिंग फ़ी 1,100।',
    { principal: 18000, rate: 0, months: 6, fee: 1100, emi: 3000 });
  assert.deepEqual(r.ask, {}); assert.deepEqual(r.alsoHeard, []);
  assert.equal(interpret('1 लाख, 1 साल 6 महीने, 12% flat', { ...none, principal: 1e5, rate: 12, months: 18 }).offer.months, 18);
  assert.equal(interpret('1 लाख, 1 साल 6 महीने, 12% flat', { ...none, principal: 1e5, rate: 12, months: 18 }).ask.months, undefined);
});

test('spots a quoted rate that the EMI contradicts', () => {
  const r = calculate({ principal: 1e5, rate: 13, emi: 10000, months: 10 });
  assert.equal(r.error, 'mismatch'); near(r.expectedEmi, 10605.46, 0.01);
  assert.equal(calculate({ principal: 1e5, rate: 12, emi: 5167, months: 24 }).error, undefined);
  assert.equal(calculate({ principal: 20000, rate: 15, emi: 970, months: 24, fee: 400 }).error, undefined);
});

test('reads a reply to one question', () => {
  assert.deepEqual(answersFor('months', 'दो साल'), [24]);
  assert.deepEqual(answersFor('months', 'चौबीस'), [24]);
  assert.deepEqual(answersFor('principal', 'एक लाख रुपये'), [100000]);
  assert.deepEqual(answersFor('emi', '1800, नहीं 5800'), [5800, 1800]);
  assert.deepEqual(answersFor('rate', 'दो साल'), []);
});

test('a higher reducing rate can cost less than a lower flat one', () => {
  const compare = (o) => cheaperAtHigherRate(o, calculate(o));
  const c = compare({ principal: 1e5, rate: 12, type: 'flat', months: 24, fee: 2500 });
  assert.equal(c.rate, 16); near(c.extra, 20011, 1); // EMI 4896.31 x 24 - 1,00,000 + 2,500
  assert.equal(compare({ principal: 1e5, rate: 12, type: 'reducing', months: 24 }), null);
  assert.equal(compare({ principal: 18000, rate: 0, emi: 3000, months: 6, fee: 1100 }), null);
  assert.equal(compare({ principal: 1e5, rate: 12, type: 'reducing', months: 6, fee: 20000 }), null); // the fee is the problem, not the rate
});

test('years and months said together are one length', () => {
  for (const s of ['एक साल छह महीने', '1 साल 6 महीने', '1 साल, 6 महीने', 'एक साल और छह महीने', 'one year and six months']) {
    assert.deepEqual(answersFor('months', s), [18], s);
    assert.deepEqual(spokenNumbers(s).map((x) => [x.n, x.unit]), [[18, 'month']], s);
  }
  assert.deepEqual(answersFor('months', '1 साल या 6 महीने'), [6, 12]); // two choices, not a sum
  assert.deepEqual(answersFor('months', '1 year or 18 months'), [18, 12]);
  assert.deepEqual(spokenNumbers('2 साल, 3000 महीने').map((x) => x.n), [2, 3000]); // an EMI
  assert.deepEqual(interpret('1 लाख, 12% flat, एक साल छह महीने', { ...none, principal: 1e5, rate: 12, months: 12 }).ask.months, [18]);
});

test('spoken insurance is part of the cost', () => {
  const said = '1 लाख का लोन, 12% फ्लैट, 2 साल, प्रोसेसिंग फीस 2500, इंश्योरेंस 1500', ai = { ...none, principal: 1e5, rate: 12, months: 24 };
  const both = interpret(said, { ...ai, fee: 2500, insurance: 1500 });
  assert.equal(both.offer.fee, 4000); assert.deepEqual(both.fees, { processing: 2500, insurance: 1500 });
  assert.deepEqual(both.ask, {}); assert.deepEqual(both.alsoHeard, []); assert.ok(!('insurance' in both.offer));
  // The same number under both names counts once.
  const only = interpret('1 लाख, 12% फ्लैट, 2 साल, बीमा 1500', { ...ai, fee: 1500, insurance: 1500 });
  assert.equal(only.offer.fee, 1500); assert.deepEqual(only.fees, { insurance: 1500 });
  // Not said, or invented: not counted.
  assert.equal(interpret(said, { ...ai, fee: 2500, insurance: 9999 }).offer.fee, 2500);
  assert.equal(interpret('1 लाख, 12% flat, 2 साल, 1500', { ...ai, insurance: 1500 }).offer.fee, null);
  // A corrected amount is asked, as totals.
  const twice = interpret('1 लाख, 12% flat, 2 साल, फीस 2500, insurance 1500 नहीं 2000', { ...ai, fee: 2500, insurance: 2000 });
  assert.deepEqual(twice.ask, { fee: [4000, 4500] }); assert.equal(twice.offer.fee, null); assert.equal(twice.fees, undefined);
  // Answering the fee question by voice.
  assert.equal(answersFor('fee', 'प्रोसेसिंग फीस 2500 और इंश्योरेंस 1500')[0], 4000);
  assert.equal(answersFor('fee', 'insurance 1500 रुपये, नहीं 2000')[0], 2000);
});

test('"2-year loan" is 24 months, not 2', () => {
  const months = (t) => spokenNumbers(t).map((s) => s.n * (s.unit === 'year' ? 12 : 1));
  assert.deepEqual(months('Easy 2-year installments'), [24]); assert.deepEqual(months('a two-year loan'), [24]); assert.deepEqual(months('an 18-month plan'), [18]);
  const text = 'Take ₹1 lakh, sir. Interest is only 12% flat. Easy 2-year installments. Just a small processing fee of ₹2500.';
  const { offer, ask } = interpret(text, { principal: 100000, rate: 12, months: 24, fee: 2500, emi: null, insurance: null });
  assert.deepEqual([offer.months, ask], [24, {}]);
});

test('saving first: the extra cost falls to nothing', () => {
  const o = { principal: 100000, months: 24, rate: 12, type: 'flat', fee: 3500, emi: null }, full = calculate(o);
  assert.equal(saveFirst(o, 0).extra, full.extra); assert.equal(saveFirst(o, 0).keep, 0); assert.equal(saveFirst(o, 0).most, 20);
  // The same sum the long way: borrow the rest at the same rate, time and fee.
  for (const n of [1, 3, 10, 18]) { const s = saveFirst(o, n), rest = calculate({ ...o, principal: s.loan }); assert.ok(Math.abs(s.extra - rest.extra) < 1e-6, `${n} months`); assert.ok(Math.abs(s.keep + s.extra - full.extra) < 1e-6); }
  const all = saveFirst(o, 20); assert.equal(all.loan, 0); assert.equal(all.extra, 0); assert.equal(all.keep, full.extra);
  const phone = { principal: 18000, months: 6, rate: 0, emi: 3000, fee: 1100 };
  assert.equal(saveFirst(phone, 0).most, 6); assert.equal(saveFirst(phone, 6).keep, 1100); assert.equal(saveFirst(phone, 3).extra, 1100, 'a fixed fee stays');
  assert.equal(saveFirst({ principal: 1000 }, 3), null);
});

test('a rate said by the month is turned into a yearly rate', () => {
  const rates = (t) => spokenNumbers(t).filter((s) => s.unit === 'rate').map((s) => s.n);
  for (const t of ['1 लाख का लोन, 2% महीना flat, 12 महीने के लिए', 'a loan of 1 lakh at 2% per month flat for 12 months', '2 percent a month', '2% flat per month', '2% monthly 12 months', 'दो परसेंट हर महीने', '2% मासिक ब्याज',
    '1 लाख का लोन, महीने का 2% ब्याज', 'monthly interest is 2%', 'ब्याज है 2 रुपये सैकड़ा', '50,000 का लोन महीने का 2%']) assert.deepEqual(rates(t), [24], t);
  assert.deepEqual(rates('1.5% per month'), [18]);
  // The month belongs to the EMI or the time, not to the rate.
  for (const t of ['9% flat, 3000 a month', '9% monthly EMI 3000', '9% महीने की किस्त 3000', '9% महीना पाँच हज़ार', '3000 per month 9% interest', '3000 रुपये महीना 9% flat', '24 महीने 9%', '9% 24 months', '9% सालाना', '9% per annum, monthly 3000', 'महीने की EMI नहीं पता, 9% है']) assert.deepEqual(rates(t), [9], t);
  assert.deepEqual(rates('12% हर महीने'), [12]); // 144% a year is far likelier a slip of the tongue
  // Whichever way the AI labels it, the offer gets the yearly rate and says where it came from.
  const said = '1 लाख का लोन, 2% महीना flat, 12 महीने के लिए', ai = { ...none, principal: 1e5, months: 12 };
  for (const rate of [2, 24]) { const r = interpret(said, { ...ai, rate }); assert.deepEqual([r.offer.rate, r.monthly, r.ask], [24, 2, {}]); near(calculate(r.offer).realRate, 41.7); }
  assert.equal(interpret('1 लाख, 12% flat, 12 महीने', { ...ai, rate: 12 }).monthly, undefined);
  assert.deepEqual(answersFor('rate', 'दो परसेंट महीना'), [24]);
});

test('a processing fee said as a percentage is worked out in rupees', () => {
  const ai = { ...none, principal: 1e5, rate: 12, months: 24 };
  for (const t of ['1 लाख, 12% flat, 24 महीने, 2% प्रोसेसिंग फीस', '1 लाख, 12% flat, 24 महीने, प्रोसेसिंग फीस 2%', '1 lakh at 12% flat for 24 months, processing fee is 2%', '1 lakh, 12% flat, 24 months and a 2% processing charge'])
    for (const rate of [12, 2]) { const r = interpret(t, { ...ai, rate }); assert.deepEqual([r.offer.rate, r.offer.fee, r.ask], [12, 2000, {}], t); }
  const both = interpret('1 लाख, 12% flat, 24 महीने, फीस 2%, बीमा 1500', { ...ai, insurance: 1500 });
  assert.equal(both.offer.fee, 3500); assert.deepEqual(both.fees, { processing: 2000, insurance: 1500 });
  // The fee word belongs to another number, or there is no fee.
  for (const t of ['1 लाख, 9% प्रोसेसिंग फीस 500, 24 महीने', '1 लाख, 500 processing fee 9% flat, 24 महीने', '1 लाख, 9% processing fee नहीं, 24 महीने', '1 लाख, 9% है प्रोसेसिंग फीस नहीं है, 24 महीने']) assert.equal(interpret(t, { ...ai, rate: 9 }).offer.rate, 9, t);
  assert.deepEqual([answersFor('fee', '2%', 1e5), answersFor('fee', 'दो परसेंट प्रोसेसिंग फीस', 50000), answersFor('fee', '2%'), answersFor('fee', '2500', 1e5)], [[2000], [1000], [], [2500]]);
  // Loan amount still unsure: the fee is asked too.
  assert.equal(interpret('1 लाख, नहीं 2 लाख, 12% flat, 24 महीने, फीस 2%', ai).offer.fee, null);
});

test('typed amounts: lakh, thousand, years, short forms and Indian digits', () => {
  for (const [field, text, want] of [['principal', '1.5 lakh', 150000], ['principal', '1.5L', 150000], ['principal', '50k', 50000], ['principal', '2 lacs', 200000], ['principal', '50 hazaar', 50000], ['principal', '१,५०,०००', 150000], ['months', '2 years', 24], ['months', '2 saal', 24], ['months', '18 mahine', 18], ['emi', '5 हज़ार', 5000]]) assert.equal(answersFor(field, text)[0], want, text);
});
