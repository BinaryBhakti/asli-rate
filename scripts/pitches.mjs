// Makes the agent's voice for the "catch the agent" game: public/audio/pitch-*.mp3, with Bulbul v4 Flash.
// node --env-file=.env.local scripts/pitches.mjs [bn ta ...]
import { writeFile } from 'node:fs/promises';
import { sarvam } from '../lib/sarvam.js';
import { ALL } from '../lib/text.js';

const AGENT = {
  hi: 'aditya_hi_sales', en: 'simran_en_sales', bn: 'arnab_bn_conversation', gu: 'bhavik_gu_conversation', kn: 'yashas_kn_sales', ml: 'sreejith_ml_customer',
  mr: 'nilesh_mr_conversation', od: 'manas_or_customer', pa: 'anand_pa_customer', ta: 'arun_ta_customer', te: 'srinath_te_customer',
};
const langs = process.argv.slice(2);
await Promise.all((langs.length ? langs : Object.keys(AGENT)).map(async (lang) => {
  for (const [i, text] of ALL[lang].pitches.entries()) {
    const { audios } = await sarvam('/text-to-speech', { model: 'bulbul:v4-flash', text, language_code: `${lang}-IN`, speaker: AGENT[lang], output_audio_codec: 'mp3' }, 30_000);
    await writeFile(new URL(`../public/audio/pitch-${i}-${lang}.mp3`, import.meta.url), Buffer.from(audios[0], 'base64'));
  }
  console.log(lang, 'ok');
}));
