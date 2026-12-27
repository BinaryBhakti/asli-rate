import { calculate, saveFirst } from '../public/loan.js';
import { ALL, voiceLang } from './text.js';

// The sentence to speak, built from our own maths. null when the numbers do not give a result.
export function speech(lang, offer) {
  const r = calculate(offer);
  if (r.need || r.error) return null;
  const t = ALL[voiceLang(lang)].voice, real = r.realRate.toFixed(1), told = offer.rate;
  const rate = told == null ? [t.real(real)] : r.realRate - told >= 0.1 ? [t.told(told), t.but(real)] : [t.honest(told)];
  return [...rate, r.extra < 1 ? t.none : t.extra(Math.round(r.extra).toLocaleString('en-IN')), offer.fee == null && t.fee, t.ask].filter(Boolean).join(' ');
}

// After a "what if": the old rate, the new one, and the difference in rupees.
export function changed(lang, was, offer) {
  const a = calculate(was), b = calculate(offer), t = ALL[voiceLang(lang)].voice;
  if (a.realRate == null || b.realRate == null) return null;
  return (b.extra > a.extra ? t.more : t.less)(a.realRate.toFixed(1), b.realRate.toFixed(1), Math.round(Math.abs(b.extra - a.extra)).toLocaleString('en-IN'));
}

// "Can it wait?": your own money after some months of saving, and what that keeps in your pocket.
export function waited(lang, offer, months) {
  const s = saveFirst(offer, months), t = ALL[voiceLang(lang)].voice, say = (n) => Math.round(n).toLocaleString('en-IN');
  return s && Number.isInteger(months) && months > 0 && months <= s.most ? t.save(months, say(s.own), say(s.keep)) : null;
}

// A question for the phone to ask the agent aloud: one of the fixed three, or the one with this loan's numbers.
export function question(lang, ask, offer) {
  const t = ALL[voiceLang(lang)];
  if (ask !== 'challenge') return (Number.isInteger(ask) && t.asks[ask]) || null;
  const r = calculate(offer ?? {});
  return r.realRate && offer.rate != null ? t.challenge(offer.rate, r.realRate.toFixed(1)) : null;
}
