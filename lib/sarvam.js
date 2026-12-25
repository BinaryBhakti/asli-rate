export class SarvamError extends Error {
  constructor(status) { super(`Sarvam returned ${status}`); this.status = status; }
}

export async function sarvam(path, body, timeout = 20_000) {
  const form = body instanceof FormData;
  const res = await fetch(`https://api.sarvam.ai${path}`, {
    method: 'POST',
    headers: { 'api-subscription-key': process.env.SARVAM_API_KEY, ...(!form && { 'Content-Type': 'application/json' }) },
    body: form ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(timeout),
  });
  if (!res.ok) throw new SarvamError(res.status);
  return res.json();
}

export const fail = (status, error) => Response.json({ error }, { status });
