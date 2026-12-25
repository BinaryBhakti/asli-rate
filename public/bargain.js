// The practice agent's rules. The AI understands the ask and words the reply; what is given, and what it is worth, is decided here.
export const MOVES = ['insurance', 'fee', 'reducing', 'kfs', 'walk'];
export const TURNS = 6;

// The agent's offer after these wins. Every win keeps the real rate the same or lowers it, in any order (see the test).
export function offerAfter(wins) {
  const won = (m) => wins.includes(m), reducing = won('reducing');
  return {
    principal: 1e5, months: 24, emi: null, type: reducing ? 'reducing' : 'flat',
    rate: (reducing ? 16 : 12) - (won('walk') ? 2 : 0),
    fee: (won('fee') ? 0 : 2000) + (won('insurance') ? 0 : 1500),
  };
}

// The AI's wording is used only if it is short, in the right script, and names no number: numbers come from the rules above.
const SCRIPT = { hi: 'Devanagari', mr: 'Devanagari', en: 'Latin', bn: 'Bengali', gu: 'Gujarati', kn: 'Kannada', ml: 'Malayalam', od: 'Oriya', pa: 'Gurmukhi', ta: 'Tamil', te: 'Telugu' };
export function usable(reply, lang) {
  if (typeof reply !== 'string' || !reply.trim() || reply.length > 220 || /\p{N}|%/u.test(reply)) return false;
  const letters = reply.match(/\p{L}/gu) ?? [], own = new RegExp(`\\p{Script=${SCRIPT[lang]}}`, 'u');
  return letters.length > 0 && letters.every((c) => own.test(c) || /\p{Script=Latin}/u.test(c)) && letters.filter((c) => own.test(c)).length > letters.length / 2;
}
