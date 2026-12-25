// Makes public/lang/*.js from the English and Hindi text, using Gemma 4 on Sarvam's Token Factory.
// node --env-file=.env.local scripts/translate.mjs [bn ta ...] [--only=key,key]
// Fills in what is missing. --only also redoes those top-level keys.
import { writeFile } from 'node:fs/promises';
import { sarvam } from '../lib/sarvam.js';
import { TEXT } from '../public/strings.js';

const NAMES = { bn: 'Bengali', mr: 'Marathi', te: 'Telugu', ta: 'Tamil', gu: 'Gujarati', kn: 'Kannada', ml: 'Malayalam', pa: 'Punjabi (Gurmukhi script)', od: 'Odia' };
const SCRIPT = { bn: 'Bengali', mr: 'Devanagari', te: 'Telugu', ta: 'Tamil', gu: 'Gujarati', kn: 'Kannada', ml: 'Malayalam', pa: 'Gurmukhi', od: 'Oriya' };

const leaves = (v, path = []) => (typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => leaves(x, [...path, k]))
  : [[path, typeof v === 'function' ? v('{0}', '{1}', '{2}', '{3}', '{4}') : v]]);
// Gemma sometimes slips in letters from another script, so only the right one and Latin may appear.
const stray = (t, script) => new RegExp(`(?!\\p{Script=${script}}|\\p{Script=Latin})\\p{L}`, 'u').test(t);
const digits = (t) => t?.replace(/\p{Nd}/gu, (d) => { let c = d.codePointAt(0), n = 0; while (/\p{Nd}/u.test(String.fromCodePoint(c - n - 1)) && n < 9) n++; return n; }); // native digits to 0-9
const holes = (s) => [...new Set(s.match(/\{\d\}/g))].sort().join();

const prompt = (code) => `You translate the screen text of "Asli Rate", an Indian app. People tell it a loan offer and it shows the real yearly rate and extra cost.
Translate each item into ${NAMES[code]}, in its own script. Use the simple, polite, everyday words people speak at a shop, not formal or bookish language. Address the user politely.
You get the English and the Hindi of every item: match their meaning and stay as short.
Keep {0}, {1}... exactly as they are, placed where the grammar needs them. Keep digits as 0-9. Keep these in Latin letters: EMI, KFS, APR, RBI, PDF, AI, WhatsApp, flat, reducing, ₹, %.
Item keys starting with "voice", "replies" or "pitches" are read aloud. "pitches" and "replies" are a loan agent talking to a customer. "sayAsk" is the customer talking to the agent. "msg" items are a polite message to the agent. "units" are number words after a figure: crore, lakh, thousand.
Reply with only a JSON object: the same keys, translated values.`;

async function translate(code, only) {
  const en = leaves(TEXT.en), hi = leaves(TEXT.hi).map(([, t]) => t);
  const items = en.map(([path, text], i) => ({ path, key: path.join('.'), en: text, hi: hi[i] }));
  const file = new URL(`../public/lang/${code}.js`, import.meta.url);
  const old = (await import(file).catch(() => null))?.default ?? {};
  const bad = (x, t) => typeof t !== 'string' || !t.trim() || stray(t, SCRIPT[code]) || holes(t) !== holes(x.en) || (t.length > 25 && !new RegExp(`\\p{Script=${SCRIPT[code]}}`, 'u').test(t));
  const done = { name: 'Asli Rate' };
  for (const x of items) { const t = x.path.reduce((v, k) => v?.[k], old); if (t && !bad(x, t) && !only?.includes(x.path[0])) done[x.key] = digits(t); }
  for (let round = 0; round < 6; round++) {
    const todo = items.filter((x) => !(x.key in done)), size = round ? 4 : 10;
    const groups = Array.from({ length: Math.ceil(todo.length / size) }, (_, i) => todo.slice(i * size, (i + 1) * size));
    for (let i = 0; i < groups.length; i += 2) await Promise.all(groups.slice(i, i + 2).map(async (group) => {
      try {
        const { choices } = await sarvam('/v2/chat/completions', {
          model: 'gemma4', reasoning_effort: null, temperature: round ? 0.4 : 0.1, max_tokens: 4000, response_format: { type: 'json_schema', json_schema: { name: 'text', strict: true, schema: { type: 'object', additionalProperties: false, required: group.map((x) => x.key), properties: Object.fromEntries(group.map((x) => [x.key, { type: 'string' }])) } } },
          messages: [{ role: 'system', content: prompt(code) }, { role: 'user', content: JSON.stringify(Object.fromEntries(group.map((x) => [x.key, { en: x.en, hi: x.hi }]))) }],
        }, 60_000);
        const got = JSON.parse(choices[0].message.content);
        for (const x of group) if (!bad(x, got[x.key])) done[x.key] = digits(got[x.key]).trim();
      } catch (e) { if (e.status === 429) await new Promise((r) => setTimeout(r, 8_000)); else console.error(code, e.message); }
    }));
  }
  const left = items.filter((x) => !(x.key in done)).map((x) => x.key);
  const build = (v, path = []) => (typeof v !== 'object' ? done[path.join('.')] ?? null : Array.isArray(v) ? v.map((x, i) => build(x, [...path, i])) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, build(x, [...path, k])])));
  await writeFile(file, `// Made by scripts/translate.mjs with Gemma 4 on Sarvam Token Factory. Not yet checked by a native speaker.\nexport default ${JSON.stringify(build(TEXT.en), null, 1)};\n`);
  if (left.length) throw new Error(`${code}: run again for: ${left.join(', ')}`);
  console.log(code, 'ok', items.length);
}

const args = process.argv.slice(2), only = args.find((a) => a.startsWith('--only='))?.slice(7).split(',');
const codes = args.filter((a) => NAMES[a]);
await Promise.all((codes.length ? codes : Object.keys(NAMES)).map((code) => translate(code, only).catch((e) => { console.error(e.message); process.exitCode = 1; })));
