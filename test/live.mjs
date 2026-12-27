// Plays the game's 33 agent recordings into the real API and checks every number. Uses Sarvam credits; not part of `npm test`.
// Start the server first, then: node test/live.mjs [http://localhost:3000] [bn ta ...]
// NOISE=5 plays three other agents talking in the background, 5 dB quieter, through phone-call sound. Needs ffmpeg.
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
if (process.env.NODE_TEST_CONTEXT) process.exit(); // a plain `node --test` must not spend credits

const [base = 'http://localhost:3000', ...only] = process.argv.slice(2);
const WANT = [{ principal: 1e5, months: 24, rate: 12, type: 'flat', fee: 2500 }, { principal: 18000, months: 6, emi: 3000, rate: 0, fee: 1100 }, { principal: 1e5, months: 24, rate: 16, type: 'reducing' }];
const LANGS = only.length ? only : ['hi', 'en', 'bn', 'mr', 'te', 'ta', 'gu', 'kn', 'ml', 'pa', 'od'];
const pitch = (i, lang) => new URL(`../public/audio/pitch-${i}-${lang}.mp3`, import.meta.url);
async function recording(i, lang) {
  if (!process.env.NOISE) return readFile(pitch(i, lang));
  const others = ['hi', 'en', 'ta', 'bn'].filter((l) => l !== lang).slice(0, 3).flatMap((l, k) => ['-stream_loop', '-1', '-i', fileURLToPath(pitch((i + k) % 3, l))]);
  const mix = `[0]loudnorm=I=-20[me];[1][2][3]amix=3:normalize=0,loudnorm=I=${-20 - process.env.NOISE}[room];[me][room]amix=2:duration=first:normalize=0,highpass=300,lowpass=3400,aresample=16000`;
  return (await promisify(execFile)('ffmpeg', ['-v', 'error', '-i', fileURLToPath(pitch(i, lang)), ...others, '-filter_complex', mix, '-ac', '1', '-f', 'mp3', '-'], { encoding: 'buffer', maxBuffer: 1e7 })).stdout;
}
let good = 0, asked = 0, wrong = 0;
await Promise.all(LANGS.map(async (lang, n) => {
  for (const [i, want] of WANT.entries()) {
    const form = new FormData(), t = Date.now();
    form.set('audio', new Blob([await recording(i, lang)], { type: 'audio/mpeg' }));
    form.set('lang', lang);
    const res = await fetch(`${base}/api/check`, { method: 'POST', body: form, headers: { 'x-real-ip': `test-${n}` } }), d = await res.json();
    const off = d.error ? [d.error] : Object.entries(want).filter(([k, v]) => d.offer[k] !== v).map(([k]) => `${k}=${d.offer[k]}`);
    const bad = off.some((x) => !x.endsWith('=null')); // null = the app asks the person, which is safe
    if (!off.length) good++; else if (bad) wrong++; else asked++;
    console.log(lang, i, off.length ? (bad ? 'WRONG' : 'asks ') : 'ok   ', `${Date.now() - t}ms`, off.join(' '), (d.signs ?? []).join(), off.length ? `| ${d.transcript}` : '');
  }
}));
console.log({ allRight: good, asksForSomething: asked, wrong });
