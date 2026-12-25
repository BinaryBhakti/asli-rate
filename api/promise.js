import { limited } from '../lib/limit.js';
import { badAudio } from '../lib/listen.js';
import { fail, sarvam } from '../lib/sarvam.js';

// What else the agent promised, spoken. Dictate returns it as clean written text for the message.
export async function POST(request) {
  try {
    const audio = (await request.formData().catch(() => null))?.get('audio');
    const bad = badAudio(audio);
    if (bad) return fail(...bad);
    const wait = limited(request);
    if (wait) return fail(429, wait);
    const type = audio.type.split(';')[0], form = new FormData();
    form.set('file', new Blob([audio], { type }), `promise.${type.split('/')[1]}`);
    form.set('style', JSON.stringify({ rules: 'Short, plain sentences in the language that was spoken. Write only the promise itself, leaving out openings such as "the agent said that". Keep every amount, date and name exactly. Add nothing.' }));
    const { text } = await sarvam('/v2/dictate', form);
    return text?.trim() ? Response.json({ text: text.trim().slice(0, 600) }) : fail(422, 'unclear');
  } catch (e) {
    console.error(e.message);
    if (e.status === 400 || e.status === 422) return fail(422, 'unclear');
    return fail(e.status === 429 ? 429 : 502, e.status === 429 ? 'busy' : 'unavailable');
  }
}
