import { limited } from '../lib/limit.js';
import { fail, sarvam } from '../lib/sarvam.js';
import { question, speech } from '../lib/speech.js';
import { voiceLang } from '../lib/text.js';

const FLASH = 'bulbul:v4-flash';
export const SPEAKER = {
  hi: 'simran_hi_conversation', en: 'aparna_en_companion', bn: 'roopa_bn_conversational', gu: 'pooja_gu_conversation', kn: 'chaitra_kn_conversation',
  ml: 'nimisha_ml_companion', mr: 'ishita_mr_conversational', od: 'ipsita_or_customer', pa: 'anand_pa_conversation', ta: 'nila_ta_customer', te: 'pooja_te_conversation',
};

const say = async (model, lang, text) => {
  const { audios } = await sarvam('/text-to-speech', { model, text, language_code: `${lang}-IN`, speaker: SPEAKER[lang], output_audio_codec: 'mp3' }, 10_000);
  if (!audios?.[0]) throw new Error('No audio returned');
  return Buffer.from(audios[0], 'base64');
};

// Takes the loan's numbers or the number of a fixed question, never free text, so nobody can use this to read out their own words.
export async function POST(request) {
  const { lang, offer, ask } = (await request.json().catch(() => null)) ?? {};
  const valid = offer && typeof offer === 'object';
  const text = ask != null ? question(lang, ask, valid ? offer : null) : valid ? speech(lang, offer) : null;
  if (!text) return fail(400, 'numbers');
  const wait = limited(request);
  if (wait) return fail(429, wait);
  const preferred = process.env.SARVAM_TTS_MODEL || FLASH, l = voiceLang(lang);
  try {
    const audio = await say(preferred, l, text).catch((e) => {
      if (preferred === FLASH) throw e;
      console.error('Preferred voice failed, using Flash:', e.message);
      return say(FLASH, l, text);
    });
    return new Response(audio, { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' } });
  } catch (e) {
    console.error(e.message);
    return fail(e.status === 429 ? 429 : 502, e.status === 429 ? 'busy' : 'unavailable');
  }
}
