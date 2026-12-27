import { limited } from '../lib/limit.js';
import { badAudio, listen } from '../lib/listen.js';
import { chat, fail } from '../lib/sarvam.js';
import { signs } from '../lib/signs.js';
import { FITS, answersFor, interpret, spokenNumbers } from '../public/loan.js';

const FIELDS = ['principal', 'rate', 'months', 'fee', 'insurance', 'emi'];
const PROMPT = `You get a spoken Indian loan offer and the list of numbers in it, already converted. Say which number is which, as JSON.
principal = loan amount, or the price of the thing being bought (phone, bike).
rate = yearly interest percent; "no cost EMI" means 0.
months = total months. If years and months are both given, add them.
fee = upfront processing or file charge. insurance = one-time insurance charge, never a monthly one. emi = monthly instalment.
Copy values from the list exactly. Use null for anything not said. Never calculate an EMI and never guess.
If the speaker corrects themselves, use the later value.`;

const SCHEMA = {
  type: 'object', additionalProperties: false, required: FIELDS,
  properties: Object.fromEntries(FIELDS.map((k) => [k, { type: ['number', 'null'] }])),
};

// `heard` is what the person said, in their language. `text` is what we read numbers from: our number reader
// knows Hindi and English, so for every other language Saaras also translates the same recording to English.
async function understand(audio, lang) {
  const own = ['hi', 'hinglish', 'en'].includes(lang);
  const [said, english] = await Promise.all([listen(audio, 'transcribe'), own ? null : listen(audio, 'translate')]);
  const { text: heard, language } = said;
  if (own && (!language || /^(hi|en)-/.test(language))) return { heard, language, text: heard };
  return { heard, language, text: (english ?? await listen(audio, 'translate')).text };
}

async function extract(transcript, numbers) {
  const list = numbers.map(({ n, unit, monthly }) => (unit === 'rate' ? `${monthly ?? n}%` : unit === 'year' ? `${n * 12} months` : unit === 'month' && n < 100 ? `${n} months` : n));
  const ask = async () => JSON.parse(await chat({
    temperature: 0, max_tokens: 300,
    messages: [{ role: 'system', content: PROMPT }, { role: 'user', content: `Offer: ${transcript}\nNumbers: ${list.join(' | ')}` }],
    response_format: { type: 'json_schema', json_schema: { name: 'loan', strict: true, schema: SCHEMA } },
  }));
  // One retry for a blank or cut-off reply; API errors go straight to the user.
  try { return await ask(); } catch (e) { if (!(e instanceof SyntaxError)) throw e; return ask(); }
}

export async function POST(request) {
  try {
    const form = await request.formData().catch(() => null);
    const audio = form?.get('audio'), field = form?.get('field');
    const bad = badAudio(audio);
    if (bad) return fail(...bad);
    const wait = limited(request);
    if (wait) return fail(429, wait);
    const { heard, text, language } = await understand(audio, form.get('lang'));
    if (field) { // reply to a single question: no AI needed to sort one number
      const options = Object.hasOwn(FITS, field) ? answersFor(field, text, Number(form.get('principal'))) : [];
      return options.length ? Response.json({ transcript: heard, options, monthly: field === 'rate' ? spokenNumbers(text, true).at(-1).monthly : undefined }) : fail(422, 'unclear');
    }
    // Saaras can invent a word for silence; an offer always has a number in it.
    const numbers = spokenNumbers(text);
    if (!numbers.length) return fail(422, 'unclear');
    const [ai, warnings] = await Promise.all([extract(text, numbers),
      signs(heard).catch((e) => { console.error('Prism:', e.message); return []; })]); // the rate matters more than the warnings
    return Response.json({ transcript: heard, language, signs: warnings, ...interpret(text, ai) });
  } catch (e) {
    console.error(e.message); // never log the audio or transcript
    if (e.status === 400 || e.status === 422) return fail(422, 'unclear');
    return fail(e.status === 429 ? 429 : 502, e.status === 429 ? 'busy' : 'unavailable');
  }
}
