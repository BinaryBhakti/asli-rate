import { changesIn } from '../lib/agent.js';
import { limited } from '../lib/limit.js';
import { badAudio, listen } from '../lib/listen.js';
import { fail } from '../lib/sarvam.js';
import { calculate } from '../public/loan.js';
import { clean } from '../public/whatif.js';

const amount = (v) => (Number.isFinite(v) ? v : null);

// A spoken or typed "what if" about an offer -> the values that change. The page works out the new cost.
export async function POST(request) {
  try {
    const form = await request.formData().catch(() => null), audio = form?.get('audio'), typed = form?.get('text');
    const bad = typed ? null : badAudio(audio);
    if (bad) return fail(...bad);
    let o = null;
    try { o = JSON.parse(form.get('offer')); } catch { /* checked below */ }
    if (!o || calculate(o).realRate == null) return fail(400, 'numbers');
    const wait = limited(request);
    if (wait) return fail(429, wait);
    const heard = typed ? String(typed).slice(0, 300) : (await listen(audio, 'transcribe')).text;
    if ((heard.match(/\p{L}/gu) ?? []).length < 3) return fail(422, 'unclear');
    const insurance = amount(o.insurance);
    const now = { principal: o.principal, months: o.months, emi: amount(o.emi), rate: amount(o.rate), rate_type: ['flat', 'reducing'].includes(o.type) ? o.type : null,
      charges: Math.max(0, (amount(o.fee) ?? 0) - (insurance ?? 0)), insurance };
    const changes = (await changesIn(heard, now)).map((c) => Object.fromEntries(Object.entries(clean(c)).filter(([k, v]) => v !== now[k])));
    return Response.json({ heard, changes: changes.filter((c) => Object.keys(c).length).slice(0, 3) });
  } catch (e) {
    console.error('What if:', e.message);
    if (e.status === 400 || e.status === 422) return fail(422, 'unclear');
    return fail(e.status === 429 ? 429 : 502, e.status === 429 ? 'busy' : 'unavailable');
  }
}
