import { sarvam } from './sarvam.js';

const FLASH = 'bulbul:v4-flash';
export const SPEAKER = {
  hi: 'simran_hi_conversation', en: 'aparna_en_companion', bn: 'roopa_bn_conversational', gu: 'pooja_gu_conversational', kn: 'chaitra_kn_conversation',
  ml: 'nimisha_ml_companion', mr: 'ishita_mr_conversational', od: 'ipsita_or_customer', pa: 'anand_pa_conversation', ta: 'nila_ta_customer', te: 'pooja_te_conversation',
};
// The loan agent in the game and in bargaining: a different voice from the app's own.
export const AGENT = {
  hi: 'aditya_hi_sales', en: 'simran_en_sales', bn: 'arnab_bn_conversation', gu: 'bhavik_gu_conversation', kn: 'yashas_kn_sales', ml: 'sreejith_ml_customer',
  mr: 'nilesh_mr_conversation', od: 'manas_or_customer', pa: 'anand_pa_customer', ta: 'arun_ta_customer', te: 'srinath_te_customer',
};

// base64 mp3
export async function say(text, lang, speaker, model = FLASH) {
  const { audios } = await sarvam('/text-to-speech', { model, text, language_code: `${lang}-IN`, speaker, output_audio_codec: 'mp3' }, 10_000);
  if (!audios?.[0]) throw new Error('No audio returned');
  return audios[0];
}
export const sayWell = async (text, lang, speaker) => {
  const preferred = process.env.SARVAM_TTS_MODEL || FLASH;
  return say(text, lang, speaker, preferred).catch((e) => {
    if (preferred === FLASH) throw e;
    console.error('Preferred voice failed, using Flash:', e.message);
    return say(text, lang, speaker);
  });
};
