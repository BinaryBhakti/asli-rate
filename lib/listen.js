import { sarvam } from './sarvam.js';

export async function listen(audio, mode) {
  const type = audio.type.split(';')[0];
  const form = new FormData();
  form.set('file', new Blob([audio], { type }), `offer.${type.split('/')[1]}`);
  form.set('model', 'saaras:v4');
  form.set('mode', mode);
  form.set('language_code', 'unknown');
  const r = await sarvam('/speech-to-text', form);
  return { text: r.transcript?.trim() ?? '', language: r.language_code };
}

// null, or why this upload cannot be used.
export const badAudio = (audio) => (!(audio instanceof Blob) || !/^(audio|video)\/[\w.+-]+/.test(audio.type) ? [400, 'no-audio'] : audio.size > 4_000_000 ? [413, 'too-long'] : null);
