import { FITS, answersFor, interpret, spokenNumbers } from '../public/loan.js';

const FIELDS = ['principal', 'rate', 'months', 'fee', 'emi'];
const PROMPT = `You get a spoken Indian loan offer and the list of numbers in it, already converted. Say which number is which, as JSON.
principal = loan amount, or the price of the thing being bought (phone, bike).
rate = yearly interest percent; "no cost EMI" means 0.
months = total months. If years and months are both given, add them.
fee = upfront processing or file charge. emi = monthly instalment.
Copy values from the list exactly. Use null for anything not said. Never calculate an EMI and never guess.
If the speaker corrects themselves, use the later value.`;

const SCHEMA = {
  type: 'object', additionalProperties: false, required: FIELDS,
  properties: Object.fromEntries(FIELDS.map((k) => [k, { type: ['number', 'null'] }])),
};

class SarvamError extends Error {
  constructor(status) { super(`Sarvam returned ${status}`); this.status = status; }
}

async function sarvam(path, body) {
  const form = body instanceof FormData;
  const res = await fetch(`https://api.sarvam.ai${path}`, {
    method: 'POST',
    headers: { 'api-subscription-key': process.env.SARVAM_API_KEY, ...(!form && { 'Content-Type': 'application/json' }) },
    body: form ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new SarvamError(res.status);
  return res.json();
}

async function listen(audio) {
  const type = audio.type.split(';')[0];
  const form = new FormData();
  form.set('file', new Blob([audio], { type }), `offer.${type.split('/')[1]}`);
  form.set('model', 'saaras:v4');
  form.set('mode', 'transcribe');
  form.set('language_code', 'unknown');
  return (await sarvam('/speech-to-text', form)).transcript?.trim() ?? '';
}

async function extract(transcript, numbers) {
  const list = numbers.map(({ n, unit }) => (unit === 'rate' ? `${n}%` : unit === 'year' ? `${n * 12} months` : unit === 'month' && n < 100 ? `${n} months` : n));
  const ask = async () => JSON.parse((await sarvam('/v2/chat/completions', {
    model: 'sarvam-105b', reasoning_effort: null, temperature: 0, max_tokens: 300,
    messages: [{ role: 'system', content: PROMPT }, { role: 'user', content: `Offer: ${transcript}\nNumbers: ${list.join(' | ')}` }],
    response_format: { type: 'json_schema', json_schema: { name: 'loan', strict: true, schema: SCHEMA } },
  })).choices[0].message.content);
  // One retry for a blank or cut-off reply; API errors go straight to the user.
  try { return await ask(); } catch (e) { if (!(e instanceof SyntaxError)) throw e; return ask(); }
}

const fail = (status, error) => Response.json({ error }, { status });

export async function POST(request) {
  try {
    const form = await request.formData().catch(() => null);
    const audio = form?.get('audio'), field = form?.get('field');
    if (!(audio instanceof Blob) || !/^(audio|video)\/[\w.+-]+/.test(audio.type)) return fail(400, 'no-audio');
    if (audio.size > 4_000_000) return fail(413, 'too-long');
    const transcript = await listen(audio);
    if (field) { // reply to a single question: no AI needed to sort one number
      const options = Object.hasOwn(FITS, field) ? answersFor(field, transcript) : [];
      return options.length ? Response.json({ transcript, options }) : fail(422, 'unclear');
    }
    // Saaras can invent a word for silence; an offer always has a number in it.
    const numbers = spokenNumbers(transcript);
    if (!numbers.length) return fail(422, 'unclear');
    return Response.json({ transcript, ...interpret(transcript, await extract(transcript, numbers)) });
  } catch (e) {
    console.error(e.message); // never log the audio or transcript
    if (e.status === 400 || e.status === 422) return fail(422, 'unclear');
    return fail(e.status === 429 ? 429 : 502, e.status === 429 ? 'busy' : 'unavailable');
  }
}
