export class SarvamError extends Error {
  constructor(status) { super(`Sarvam returned ${status}`); this.status = status; }
}

// No body = GET. A 429 is usually a short burst and the limit refills all the time, so wait and try once more.
export async function sarvam(path, body, timeout = 20_000, retry = true) {
  const form = !body || body instanceof FormData;
  const res = await fetch(`https://api.sarvam.ai${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'api-subscription-key': process.env.SARVAM_API_KEY, ...(!form && { 'Content-Type': 'application/json' }) },
    body: form ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(timeout),
  });
  if (res.status === 429 && retry) {
    await new Promise((r) => setTimeout(r, 1_200));
    return sarvam(path, body, timeout, false);
  }
  if (!res.ok) throw new SarvamError(res.status);
  return res.json();
}

// Sarvam 105B first. Its rate limit is low on our plan, so Gemma 4 on Sarvam's Token Factory steps in when it is busy or slow.
export async function chat(body) {
  const ask = async (model, timeout, retry) => (await sarvam('/v2/chat/completions', { model, reasoning_effort: null, ...body }, timeout, retry)).choices[0].message.content;
  return ask('sarvam-105b', 8_000, false).catch((e) => { console.error('105B:', e.message); return ask('gemma4', 10_000); });
}

export const fail = (status, error) => Response.json({ error }, { status });
