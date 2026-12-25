import { limited } from '../lib/limit.js';
import { fail, sarvam } from '../lib/sarvam.js';
import { speech } from '../lib/speech.js';

const FLASH = 'bulbul:v4-flash';

const say = async (model, lang, text, timeout) => {
  const { audios } = await sarvam('/text-to-speech', {
    model, text, language_code: lang === 'en' ? 'en-IN' : 'hi-IN', speaker: lang === 'en' ? 'aparna_en_companion' : 'simran_hi_conversation', output_audio_codec: 'mp3',
  }, timeout);
  if (!audios?.[0]) throw new Error('No audio returned');
  return Buffer.from(audios[0], 'base64');
};

// Takes the loan's numbers, never free text, so nobody can use this to read out their own words.
export async function POST(request) {
  const { lang, offer } = (await request.json().catch(() => null)) ?? {};
  const text = offer && typeof offer === 'object' ? speech(lang, offer) : null;
  if (!text) return fail(400, 'numbers');
  const wait = limited(request);
  if (wait) return fail(429, wait);
  const preferred = process.env.SARVAM_TTS_MODEL || FLASH;
  try {
    const audio = await say(preferred, lang, text, 8_000).catch((e) => {
      if (preferred === FLASH) throw e;
      console.error('Preferred voice failed, using Flash:', e.message);
      return say(FLASH, lang, text, 8_000);
    });
    return new Response(audio, { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' } });
  } catch (e) {
    console.error(e.message);
    return fail(e.status === 429 ? 429 : 502, e.status === 429 ? 'busy' : 'unavailable');
  }
}
