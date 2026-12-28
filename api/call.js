import { counter } from '../lib/limit.js';
import { fail } from '../lib/sarvam.js';

// A call costs ₹3.50 a minute and lasts up to 3 minutes (set on the agent).
const few = counter({ minute: 2, day: 10, everyone: 20 });

const ready = () => Boolean(process.env.SARVAM_VOICE_KEY && process.env.SARVAM_VOICE_APP);

// The page shows the call button only if calls are set up here.
export const GET = () => Response.json({ on: ready() });

// A one-time address for one live call with our Sarvam voice agent. The key stays here; the page gets only the address.
export async function POST(request) {
  if (!ready()) return fail(503, 'unavailable');
  const [org, workspace, app] = process.env.SARVAM_VOICE_APP.split('/');
  const wait = few(request);
  if (wait) return fail(429, wait);
  try {
    const res = await fetch(`https://apps.sarvam.ai/api/app-runtime/orgs/${org}/workspaces/${workspace}/apps/${app}/url?interaction_type=call`, { headers: { 'X-API-Key': process.env.SARVAM_VOICE_KEY }, signal: AbortSignal.timeout(10_000) });
    if (res.status === 429) return fail(429, 'busy'); // Sarvam allows only a few calls at once
    if (!res.ok) throw new Error(`Voice Agents returned ${res.status}`);
    const url = new URL((await res.json()).url);
    // Every caller has the same name on Sarvam's side, so calls cannot be tied to a person.
    for (const [k, v] of Object.entries({ user_identifier: 'visitor', user_identifier_type: 'custom', input_sample_rate: 16_000, output_sample_rate: 16_000, interaction_type: 'call' })) url.searchParams.set(k, v);
    return Response.json({ url: url.href }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    console.error('Call:', e.message);
    return fail(502, 'unavailable');
  }
}
