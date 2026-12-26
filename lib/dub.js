// Sarvam Content Studio: the same words, dubbed into another language by a preset voice, never a copy of the speaker's.
import { sarvam } from './sarvam.js';

const code = (lang) => `${lang === 'od' ? 'or' : lang}-IN`; // dubbing calls Odia "or"
const jobs = async (path, body) => (await sarvam(`/dubbing/jobs${path}`, body)).data;

export async function startDub(wav, from, targets) {
  const job = await jobs('', { src_lang: code(from), target_langs: targets.map(code), export_options: ['audio'], num_speakers: 1, voice_cloning: false, voice_id: 'ishita', register: 'modern-colloquial', job_name: 'asli-rate-voice-note' });
  const put = await fetch(job.upload_url, { method: 'PUT', headers: { 'Content-Type': 'audio/wav', 'x-ms-blob-type': 'BlockBlob' }, body: wav, signal: AbortSignal.timeout(20_000) });
  if (!put.ok) throw new Error(`Upload failed: ${put.status}`);
  await jobs(`/${job.job_id}/start`, {});
  return job.job_id;
}

// null while it is being made, then { hi: link, ... }. The links work for about a day.
export async function dubbed(id, count = 1) {
  const { status } = await jobs(`/${id}/live-status`);
  if (status === 'failed' || status === 'deleted') throw new Error(`Dubbing ${status}`);
  if (status !== 'completed' && status !== 'partial_failure') return null;
  const files = (await jobs(`/${id}/export-status?limit=20`)).exports ?? [], ready = files.filter((f) => f.status === 'completed');
  if (ready.length < count && !files.some((f) => f.status === 'failed')) return null;
  if (!ready.length) throw new Error('Dubbing made no audio');
  return Object.fromEntries(ready.map((f) => [f.target_language.slice(0, 2).replace('or', 'od'), f.download_url]));
}

// 16 kHz, one channel, 16 bits, as the page sends it, so the size tells the length and nobody can send an hour.
export const SECONDS = 30;
export function shortWav(bytes) {
  const b = Buffer.from(bytes);
  return b.length > 44 + 32_000 && b.length <= 44 + SECONDS * 32_000 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 16) === 'WAVEfmt '
    && b.readUInt16LE(20) === 1 && b.readUInt16LE(22) === 1 && b.readUInt32LE(24) === 16_000 && b.readUInt16LE(34) === 16;
}
