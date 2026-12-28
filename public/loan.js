// All of the app's arithmetic. Used by the server, the page and the tests.
// The AI only suggests which spoken number is which; nothing here trusts it.

const pv = (r, emi, n) => (r ? (emi * (1 - (1 + r) ** -n)) / r : emi * n);

// Yearly rate (%) as in RBI's Key Facts Statement: monthly IRR on the money actually received, x 12.
export function apr(net, emi, months) {
  let lo = 0, hi = 10;
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2;
    if (pv(mid, emi, months) > net) lo = mid; else hi = mid;
  }
  return lo * 1200;
}

export function missing(o) {
  const need = ['principal', 'months'].filter((k) => o[k] == null);
  if (o.emi == null) {
    if (o.rate == null) need.push('emi');
    else if (o.rate !== 0 && !o.type) need.push('type');
  }
  return need;
}

// Returns { need } | { error } | the result. Input can come straight from a form, so check it all.
export function calculate(o) {
  const need = missing(o);
  if (need.length) return { need };
  const { principal: p, months: n, rate } = o;
  const fee = o.fee ?? 0;
  const ok = (x, min, max) => Number.isFinite(x) && x >= min && x <= max;
  if (!ok(p, 1, 1e9) || !Number.isInteger(n) || !ok(n, 1, 480) || !ok(fee, 0, 1e9) ||
      (o.emi != null ? !ok(o.emi, 1, 1e9) : !ok(rate, 0, 200))) return { error: 'range' };
  if (fee >= p) return { error: 'fee' };

  const r = rate / 1200;
  const reducingEmi = r ? (p * r) / (1 - (1 + r) ** -n) : p / n;
  const emi = o.emi ?? (o.type === 'reducing' ? reducingEmi : (p * (1 + r * n)) / n);
  // Rounded instalments may fall a few rupees short; anything more means a number is wrong.
  if (emi * n < p - n) return { error: 'too-little' };
  // Reducing is the cheapest a quoted rate can be. A smaller EMI than that means the numbers contradict each other.
  if (o.emi != null && rate > 0 && emi < reducingEmi * 0.99) return { error: 'mismatch', expectedEmi: reducingEmi };
  return { emi, realRate: apr(p - fee, emi, n), extra: Math.max(0, emi * n - p) + fee, total: emi * n + fee };
}

// A reducing-rate loan that sounds dearer than the quoted rate but costs less. Same amount, months and fee.
// Returns null when the quoted rate is too close to the real one for the point to hold.
export function cheaperAtHigherRate(o, result) {
  if (!(o.rate > 0)) return null;
  const rate = Math.round(o.rate + (result.realRate - o.rate) / 3);
  if (rate < o.rate + 1) return null;
  const other = calculate({ ...o, rate, type: 'reducing', emi: null });
  return other.extra < result.extra * 0.95 ? { rate, extra: other.extra } : null;
}

// "Can it wait?": put the instalment aside for some months first, then borrow only the rest at the same rate, time and fee.
export function saveFirst(o, months) {
  const r = calculate(o);
  if (r.realRate == null) return null;
  const own = Math.min(o.principal, r.emi * months), loan = o.principal - own, fee = o.fee ?? 0;
  const extra = loan < 1 ? 0 : ((r.extra - fee) * loan) / o.principal + fee;
  return { most: Math.ceil(o.principal / r.emi - 1e-9), own, loan, extra, keep: r.extra - extra };
}

// ---- Reading numbers out of a transcript ----

// Drop the nukta and level common spelling variants, so हज़ार/हजार, पाँच/पांच and पन्द्रह/पंद्रह compare equal.
const plain = (s) => s.normalize('NFD').replace(/\u093c/g, '').replace(/ँ|न्(?=[दत])/g, 'ं').replaceAll('ठ्ठ', 'ट्ठ')
  .replace(/नवे(?!\p{L})/gu, 'नबे').normalize('NFC').toLowerCase()
  .replace(/\p{Nd}/gu, (d) => (d > '9' ? (d.codePointAt() & 15) - 6 : d)) // Indian scripts keep 0-9 at ...6 to ...F
  .replace(/([\p{L}\d])-(?=(?:years?|yrs?|months?)(?!\p{L}))/gu, '$1 '); // "a 2-year loan"

// Saaras usually writes digits, but sometimes words ("एक लाख"). 1-99 in order.
const ONE_TO_99 = `
  एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पन्द्रह सोलह सत्रह अठारह उन्नीस बीस
  इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस
  इकतालीस बयालीस तैंतालीस चौवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरेपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ
  इकसठ बासठ तिरेसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उनासी अस्सी
  इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानबे बानबे तिरानबे चौरानबे पंचानबे छियानबे सत्तानबे अट्ठानबे निन्यानबे`;

const PREFIX = { साढे: 0.5, सवा: 0.25, पौने: -0.25 };
const WORDS = {
  ...Object.fromEntries(plain(ONE_TO_99).trim().split(/\s+/).map((w, i) => [w, i + 1])),
  डेढ: 1.5, ढाई: 2.5, छः: 6, पचानबे: 95,
  ...Object.fromEntries('one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ').map((w, i) => [w, i + 1])),
};
const TENS = Object.fromEntries('twenty thirty forty fifty sixty seventy eighty ninety'.split(' ').map((w, i) => [w, 20 + i * 10]));
const SCALE = {
  सौ: 100, हजार: 1e3, लाख: 1e5, करोड: 1e7,
  hundred: 100, thousand: 1e3, k: 1e3, lakh: 1e5, lakhs: 1e5, lac: 1e5, crore: 1e7,
  hazar: 1e3, hazaar: 1e3, hajar: 1e3, l: 1e5, lacs: 1e5, cr: 1e7, crores: 1e7, // as people type them
};
const UNIT = {
  '%': 'rate', percent: 'rate', परसेंट: 'rate', पर्सेंट: 'rate', प्रतिशत: 'rate', फीसदी: 'rate', टका: 'rate',
  साल: 'year', सालों: 'year', वर्ष: 'year', year: 'year', years: 'year',
  महीने: 'month', महीना: 'month', महीनों: 'month', माह: 'month', month: 'month', months: 'month',
  saal: 'year', mahine: 'month', mahina: 'month',
};
const FILLER = new Set(['नहीं', 'नही', 'मतलब', 'सॉरी', 'या', 'no', 'not', 'sorry', 'or', 'actually']);

// What a percentage can be about, besides yearly interest: said by the month, or a share of the loan taken as a fee.
// `after` and `before` may stand between it and the number; `not` = the words go with something else.
const EMI = '(?:की |का |के )?(?:emi|ईएमआई|किस्त|instal)', RATE_WORDS = 'flat|reducing|interest|rate|फ्लैट|रिड्यूसिंग|ब्याज|इंटरेस्ट|दर|of|का|की|के', IS = '|है|is|at|only|just|सिर्फ|:';
const ABOUT = {
  monthly: { words: '(?:(?:per|a|every|each|हर|प्रति) )?(?:month|monthly|महीने|महीना|माह|मंथली|मासिक|माहवार) ', after: RATE_WORDS, not: EMI },
  fee: { words: '(?:(?:processing|प्रोसेसिंग|file|फाइल)(?: fees?| फीस?| charges?| चार्ज)?|fees?|फीस?) ', after: 'of|का|की|के', not: '(?:is |है )?(?:नहीं|nil|zero|no|free|जीरो)' },
};
for (const a of Object.values(ABOUT)) Object.assign(a, { after: new RegExp(`^(?:(?:${a.after}) )*${a.words}`), before: new RegExp(`(?:^| )${a.words}(?:(?:${RATE_WORDS}${IS}) )*$`), taken: new RegExp(`^(?:रुप\\S+ |rupees |rs )?${a.words}`), not: new RegExp(`^${a.not}`) });
const SMALL = 10; // shortcut: above 10% it is read as yearly interest, 120% a year is far likelier a slip

const TOKEN = /\d{1,3}(?:,\d{2,3})*,\d{3}(?!\d)(?:\.\d+)?|\d+(?:\.\d+)?|%|[\p{L}\p{M}]+|[^\s]/gu;

// "सवा लाख, 5800, 2 साल" -> [{n:125000}, {n:5800}, {n:2, unit:'year'}]; "2% महीना" -> {n:24, unit:'rate', monthly:2}; `near` = says the same thing as the one before.
// `answer`: the person is replying to one question, so a bare "चौबीस" is a number.
export function spokenNumbers(text, answer = false) {
  const t = (plain(text).match(TOKEN) ?? []);
  const digits = (x) => (/^\d/.test(x ?? '') ? Number(x.replaceAll(',', '')) : undefined);
  const out = [];
  let gapIsFiller = false, end = 0;

  const read = (i, bare = answer) => {
    const start = i;
    const add = Object.hasOwn(PREFIX, t[i] ?? '') ? PREFIX[t[i++]] : null;
    let n = digits(t[i]);
    let word = false;
    if (n === undefined && Object.hasOwn(WORDS, t[i] ?? '')) { n = WORDS[t[i]]; word = true; }
    if (n === undefined && Object.hasOwn(TENS, t[i] ?? '')) { // "twenty four", "twenty-four"
      n = TENS[t[i]]; word = true;
      const one = t[i + 1] === '-' ? i + 2 : i + 1;
      if (WORDS[t[one]] < 10 && /^[a-z]/.test(t[one])) { n += WORDS[t[one]]; i = one; }
    }
    if (n !== undefined) i++;
    const scaled = Object.hasOwn(SCALE, t[i] ?? '');
    // A bare "लाख" may follow a number word we failed to read, so do not take it as 1 lakh.
    if (n === undefined && !(scaled && add !== null)) return null;
    n = (n ?? 1) + (add ?? 0);
    let scale = 1;
    while (Object.hasOwn(SCALE, t[i] ?? '')) scale *= SCALE[t[i++]];
    // "दो" also means "give": a bare number word only counts next to a unit.
    if (word && !bare && !scaled && !Object.hasOwn(UNIT, t[i] ?? '')) return null;
    return { n: n * scale, scale, end: i, start };
  };

  for (let i = 0; i < t.length;) {
    const a = read(i);
    if (!a) {
      if (/[\p{L}]/u.test(t[i]) && !FILLER.has(t[i])) gapIsFiller = false;
      i++;
      continue;
    }
    i = a.end;
    let last = a.scale;
    for (let b; last > 1 && (b = read(i)) && b.scale > 1 && b.scale < last;) { a.n += b.n; last = b.scale; i = b.end; }
    // "one hundred sixty seven": the last part has no scale of its own.
    const tail = last === 100 && !/^\d/.test(t[i] ?? '') && read(i, true);
    if (tail && tail.scale === 1 && tail.n < 100 && !Object.hasOwn(UNIT, t[tail.end] ?? '')) { a.n += tail.n; i = tail.end; }
    let unit = Object.hasOwn(UNIT, t[i] ?? '') ? UNIT[t[i++]] : undefined, about;
    if (/^(रुप|rupee)/.test(t[i] ?? '') && t[i + 1] === 'सैकडा') { unit = 'rate'; about = 'monthly'; i += 2; } // "2 रुपये सैकड़ा" = 2% a month
    if (unit === 'rate' && a.n > 0 && a.n <= SMALL) about ??= Object.keys(ABOUT).find((k) => {
      const { after, before, taken, not } = ABOUT[k], gap = `${t.slice(end, a.start).join(' ')} `, m = after.exec(`${t.slice(i, i + 8).join(' ')} `);
      if (!m) return before.test(gap) && !(end && taken.test(gap)); // "3000 per month 9%": the month goes with the 3000
      const j = i + m[0].trim().split(' ').length, next = read(j);
      return !not.test(t.slice(j, j + 3).join(' ')) && !(next && (next.n >= 100 || UNIT[t[next.end]] === 'rate'));
    });
    if (unit === 'year') { // "एक साल छह महीने" is one length: 18 months
      const more = read([',', 'और', 'and'].includes(t[i]) ? i + 1 : i, true);
      if (more?.n < 12 && UNIT[t[more.end]] === 'month') { a.n = a.n * 12 + more.n; unit = 'month'; i = more.end + 1; }
    }
    const n = Math.round(a.n * 100) / 100;
    out.push({ n: about === 'monthly' ? Math.round(n * 1200) / 100 : n, unit, near: gapIsFiller, ...(about && { [about]: n }) });
    gapIsFiller = true; end = i;
  }
  return out;
}

const FEE_WORD = /(?:^|[^\p{L}\p{M}])(फीस?|चार्ज|प्रोसेसिंग|खर्चा?|fees?|charges?|processing)(?![\p{L}\p{M}])/u;

const INSURANCE = /बीमा|इ(?:ं|न्)श्?यो?रें?स|insurance/u;

export const FITS = {
  principal: (s) => s.unit !== 'rate' && s.unit !== 'year' && [s.n],
  emi: (s) => s.unit !== 'rate' && s.unit !== 'year' && [s.n],
  fee: (s) => s.unit !== 'rate' && s.unit !== 'year' && [s.n],
  insurance: (s) => s.unit !== 'rate' && s.unit !== 'year' && [s.n],
  rate: (s) => (s.unit === 'rate' || !s.unit) && !s.fee && [s.n],
  months: (s) => s.unit !== 'rate' && [s.unit === 'year' ? s.n * 12 : s.n],
};

// Values that could answer one question, latest first. With the loan amount, "2%" also answers the question about fees.
export function answersFor(field, transcript, principal) {
  const all = spokenNumbers(transcript, true).flatMap((s) => (field === 'fee' && principal > 0 && s.unit === 'rate' ? [Math.round((principal * (s.monthly ?? s.n)) / 100)] : FITS[field](s) || []));
  // "Fee 2,500 and insurance 1,500": the question asks for the total. A correction ("no, 2,000") is not added.
  if (field === 'fee' && all.length > 1 && INSURANCE.test(plain(transcript)) && !plain(transcript).match(TOKEN).some((w) => FILLER.has(w))) all.push(all.reduce((a, b) => a + b));
  return [...new Set(all.reverse())];
}

// Keep an AI-suggested number only if it was really spoken. Two values for one thing -> ask, never pick.
export function interpret(transcript, ai) {
  const text = plain(transcript);
  const all = spokenNumbers(transcript), said = all.filter((s) => !s.fee), share = all.find((s) => s.fee)?.fee; // "2% processing fee"
  const rates = said.filter((s) => s.unit === 'rate'), byMonth = rates.find((s) => s.monthly === ai.rate);
  if (byMonth || (share && share === ai.rate && rates.length === 1)) ai = { ...ai, rate: (byMonth ?? rates[0]).n };
  const offer = { principal: null, rate: null, months: null, insurance: null, fee: null, emi: null };
  const usedBy = new Map();
  const ask = {};

  for (const k of Object.keys(offer)) {
    const v = ai[k];
    if (typeof v !== 'number') continue;
    if (k === 'fee' && !FEE_WORD.test(text)) continue; // the AI likes to file a second EMI under "fee"
    if (k === 'insurance' && !INSURANCE.test(text)) continue;
    const hits = said.filter((s) => (FITS[k](s) || []).includes(v));
    const free = hits.filter((s) => !usedBy.has(s));
    const noCost = k === 'rate' && v === 0 && /no[ -]?cost|नो[ -]?कॉस्ट|zero|जीरो|बिना ब्याज/.test(text);
    if (!free.length && !noCost) continue; // invented, or the same spoken number used twice
    offer[k] = v;
    free.forEach((s) => usedBy.set(s, k));
  }

  const value = (s) => (s.unit === 'year' ? s.n * 12 : s.n);
  const rest = [];
  said.forEach((s, i) => {
    if (usedBy.has(s)) return;
    const prev = s.near && usedBy.get(said[i - 1]), next = said[i + 1]?.near && usedBy.get(said[i + 1]);
    const k = s.unit === 'rate' ? 'rate' : s.unit === 'year' ? 'months'
      : [prev, next].find((f) => f && f !== 'rate' && f !== 'months');
    if (k && offer[k] != null) (ask[k] ??= [offer[k]]).push(value(s));
    else rest.push(s);
  });
  if (share && offer.fee == null && offer.principal != null && !ask.principal) offer.fee = Math.round((offer.principal * share) / 100);
  // Insurance is paid with the fee, so it counts as one. Shown separately only when both amounts are certain.
  const { insurance } = offer, processing = offer.fee;
  let fees;
  delete offer.insurance;
  if (insurance != null) {
    offer.fee = (processing ?? 0) + insurance;
    if (ask.fee || ask.insurance) ask.fee = [...new Set((ask.fee ?? [processing ?? 0]).flatMap((f) => (ask.insurance ?? [insurance]).map((n) => f + n)))];
    else fees = { ...(processing != null && { processing }), insurance };
    delete ask.insurance;
  }
  offer.type = /flat|फ्लैट|फलैट/.test(text) ? 'flat' : /reducing|diminishing|रिड्यूसिंग|रेड्यूसिंग|घटते/.test(text) ? 'reducing' : null;
  const options = (k) => rest.filter((s) => FITS[k](s)).map(value).filter((v) => k !== 'months' || v <= 480);
  for (const k of missing(offer)) ask[k] = k === 'type' ? ['flat', 'reducing'] : options(k);
  // Blank the double-valued fields last, so "14%, no, 16%" does not also ask for the EMI.
  for (const k in ask) if (offer[k] != null) { ask[k].sort((a, b) => a - b); offer[k] = null; }
  return { offer, ask, fees, monthly: rates.find((s) => s.monthly && s.n === offer.rate)?.monthly, alsoHeard: rest.filter((s) => !s.unit).map((s) => s.n) };
}
