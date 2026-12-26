// The sample voice note, dubbed with Sarvam Content Studio: public/audio/note-*.mp3. Needs ffmpeg. Costs about ₹75 of credits.
// A Tamil agent for everyone else, a Hindi agent for Tamil readers.    node --env-file=.env.local scripts/notes.mjs
import { execFileSync } from 'node:child_process';
import { dubbed, startDub } from '../lib/dub.js';
import { SPEAKER } from '../lib/voices.js';

const audio = (name) => new URL(`../public/audio/${name}.mp3`, import.meta.url).pathname.replaceAll('%20', ' ');
await Promise.all([['ta', Object.keys(SPEAKER).filter((l) => l !== 'ta')], ['hi', ['ta']]].map(async ([from, to]) => {
  const wav = execFileSync('ffmpeg', ['-v', 'error', '-i', audio(`pitch-0-${from}`), '-ar', '16000', '-ac', '1', '-f', 'wav', '-']);
  const job = await startDub(wav, from, to), end = Date.now() + 5 * 60_000;
  for (let files; Date.now() < end; await new Promise((r) => setTimeout(r, 5_000))) {
    if (!(files = await dubbed(job, to.length))) continue;
    for (const [lang, url] of Object.entries(files)) {
      const sound = Buffer.from(await (await fetch(url)).arrayBuffer());
      execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', '-', '-ac', '1', '-b:a', '64k', audio(`note-${lang}`)], { input: sound });
    }
    return console.log(from, '->', Object.keys(files).join(' '));
  }
  throw new Error(`${from}: not ready after 5 minutes, job ${job}`);
}));
