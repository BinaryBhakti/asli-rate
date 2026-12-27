import { limited } from '../lib/limit.js';
import { fail } from '../lib/sarvam.js';
import { changed, question, speech, waited } from '../lib/speech.js';
import { voiceLang } from '../lib/text.js';
import { SPEAKER, sayWell } from '../lib/voices.js';

// Takes the loan's numbers or the number of a fixed question, never free text, so nobody can use this to read out their own words.
export async function POST(request) {
  const { lang, offer, ask, was, months } = (await request.json().catch(() => null)) ?? {};
  const valid = offer && typeof offer === 'object';
  const text = ask != null ? question(lang, ask, valid ? offer : null) : !valid ? null : months != null ? waited(lang, offer, months) : was && typeof was === 'object' ? changed(lang, was, offer) : speech(lang, offer);
  if (!text) return fail(400, 'numbers');
  const wait = limited(request);
  if (wait) return fail(429, wait);
  const l = voiceLang(lang);
  try {
    const audio = Buffer.from(await sayWell(text, l, SPEAKER[l]), 'base64');
    return new Response(audio, { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' } });
  } catch (e) {
    console.error(e.message);
    return fail(e.status === 429 ? 429 : 502, e.status === 429 ? 'busy' : 'unavailable');
  }
}
