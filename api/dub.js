import { dubbed, shortWav, startDub } from '../lib/dub.js';
import { counter } from '../lib/limit.js';
import { fail } from '../lib/sarvam.js';
import { ALL, voiceLang } from '../lib/text.js';

// Dubbing costs ₹40 a minute, far more than anything else here.
const few = counter({ minute: 2, day: 2, everyone: 5 });

// A voice note -> { job }. Then { job } -> {} while it is being made, or { url }. It takes about a minute, longer than one request should.
export async function POST(request) {
  try {
    if (request.headers.get('content-type')?.startsWith('application/json')) {
      const { job } = (await request.json().catch(() => null)) ?? {};
      if (!/^[\w-]{8,64}$/.test(job ?? '')) return fail(400, 'other');
      const files = await dubbed(job);
      return Response.json(files ? { url: Object.values(files)[0] } : {});
    }
    const form = await request.formData().catch(() => null), audio = form?.get('audio'), from = String(form?.get('from') ?? '').split('-')[0], to = voiceLang(form?.get('lang'));
    const wav = audio instanceof Blob && audio.size < 1e6 ? await audio.arrayBuffer() : null;
    if (!wav || !shortWav(wav)) return fail(400, 'bad-audio');
    if (!Object.hasOwn(ALL, from) || from === to) return fail(400, 'other');
    const wait = few(request);
    if (wait) return fail(429, wait);
    return Response.json({ job: await startDub(wav, from, [to]) });
  } catch (e) {
    console.error('Dub:', e.message);
    return fail(e.status === 429 ? 429 : 502, e.status === 429 ? 'busy' : 'unavailable');
  }
}
