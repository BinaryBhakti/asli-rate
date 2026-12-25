import { calculate } from '../public/loan.js';

// The spoken answer, built from our own maths. Hindi stays in Hindi script so the voice reads it properly.
const LINES = {
  hi: {
    told: (x) => `एजेंट ने ${x} प्रतिशत बोला।`, but: (x) => `पर असली सालाना रेट ${x} प्रतिशत है।`, real: (x) => `असली सालाना रेट ${x} प्रतिशत है।`,
    honest: (x) => `रेट सही बताया गया है, ${x} प्रतिशत।`, extra: (x) => `लोन के ऊपर आपको ${x} रुपये देने होंगे।`, none: 'इन नंबरों में कोई अलग खर्च नहीं है।',
    fee: 'फीस नहीं बताई गई। फीस निकली, तो असली रेट और बढ़ेगा।', ask: 'साइन करने से पहले KFS माँगिए, और उसमें APR देखिए।',
  },
  en: {
    told: (x) => `The agent said ${x} percent.`, but: (x) => `But the real yearly rate is ${x} percent.`, real: (x) => `The real yearly rate is ${x} percent.`,
    honest: (x) => `They told you the right rate, ${x} percent.`, extra: (x) => `You pay ${x} rupees on top of the loan.`, none: 'There is no extra cost in these numbers.',
    fee: 'No fee was mentioned. If there is one, the real rate is higher.', ask: 'Before you sign, ask for the KFS, and check the APR in it.',
  },
};

// null when the numbers do not give a result.
export function speech(lang, offer) {
  const r = calculate(offer);
  if (r.need || r.error) return null;
  const t = LINES[lang === 'en' ? 'en' : 'hi'], real = r.realRate.toFixed(1), told = offer.rate;
  const rate = told == null ? [t.real(real)] : r.realRate - told >= 0.1 ? [t.told(told), t.but(real)] : [t.honest(told)];
  return [...rate, r.extra < 1 ? t.none : t.extra(Math.round(r.extra).toLocaleString('en-IN')), offer.fee == null && t.fee, t.ask].filter(Boolean).join(' ');
}
