// Makes the agent's recorded lines for the game and for bargaining: public/audio/{pitch,reply}-*.mp3, with Bulbul v4 Flash.
// node --env-file=.env.local scripts/pitches.mjs [bn ta ...]
// Makes only the files that are missing; delete one to redo it.
import { access, writeFile } from 'node:fs/promises';
import { ALL } from '../lib/text.js';
import { AGENT, say } from '../lib/voices.js';

const langs = process.argv.slice(2);
await Promise.all((langs.length ? langs : Object.keys(AGENT)).map(async (lang) => {
  const lines = [...ALL[lang].pitches.map((t, i) => [`pitch-${i}`, t]), ...Object.entries(ALL[lang].replies).map(([k, t]) => [`reply-${k}`, t])];
  for (const [name, text] of lines) {
    const file = new URL(`../public/audio/${name}-${lang}.mp3`, import.meta.url);
    if (await access(file).then(() => true, () => false)) continue;
    await writeFile(file, Buffer.from(await say(text, lang, AGENT[lang]), 'base64'));
  }
  console.log(lang, 'ok');
}));
