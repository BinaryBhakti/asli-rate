// Dubs the demo video with Sarvam Content Studio: public/demo.mp4 -> public/demo-ta.mp4, public/demo-bn.mp4
// node --env-file=.env.local scripts/dub.mjs ta bn        (costs ₹40 a minute for each language)
// node --env-file=.env.local scripts/dub.mjs ta bn --job=ID     (collects a job that was already started)
import { readFile, writeFile } from 'node:fs/promises';

const video = new URL('../public/demo.mp4', import.meta.url), args = process.argv.slice(2), langs = args.filter((a) => !a.startsWith('--'));
async function api(path, body) {
  const res = await fetch(`https://api.sarvam.ai/dubbing/jobs${path}`, { method: body ? 'POST' : 'GET', headers: { 'api-subscription-key': process.env.SARVAM_API_KEY, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  if (!res.ok) throw new Error(`Sarvam returned ${res.status}: ${await res.text()}`);
  return (await res.json()).data;
}
let id = args.find((a) => a.startsWith('--job='))?.slice(6);
if (!id) {
  const job = await api('', { src_lang: 'en-IN', target_langs: langs.map((l) => `${l}-IN`), export_options: ['video'], num_speakers: 3, register: 'modern-colloquial', job_name: 'asli-rate-demo' });
  id = job.job_id;
  const put = await fetch(job.upload_url, { method: 'PUT', headers: { 'Content-Type': 'video/mp4', 'x-ms-blob-type': 'BlockBlob' }, body: await readFile(video) });
  if (!put.ok) throw new Error(`Upload failed: ${put.status}`);
  await api(`/${id}/start`, {});
  console.log('started', id);
}
for (const end = Date.now() + 30 * 60_000; Date.now() < end; await new Promise((r) => setTimeout(r, 15_000))) {
  const { status, progress, current_step_label: step, error_message: error } = await api(`/${id}/live-status`);
  console.log(status, `${progress}%`, step ?? '');
  if (status === 'failed' || status === 'deleted') throw new Error(error ?? status);
  if (status !== 'completed' && status !== 'partial_failure') continue;
  const files = (await api(`/${id}/export-status?limit=100`)).exports ?? [];
  // Languages are listed one by one as they finish.
  if (files.length < langs.length || files.some((f) => f.status !== 'completed' && f.status !== 'failed')) continue;
  for (const f of files.filter((x) => x.status === 'completed')) {
    const lang = f.target_language.slice(0, 2);
    await writeFile(new URL(`../public/demo-${lang}.mp4`, import.meta.url), Buffer.from(await (await fetch(f.download_url)).arrayBuffer()));
    console.log('saved', lang);
  }
  if (status === 'partial_failure' || files.some((f) => f.status === 'failed')) process.exitCode = 1;
  break;
}
