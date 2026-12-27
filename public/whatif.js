// "What if…?" on an offer. Sarvam's agent only says which values change. Every sum, and what the change means, is here.
import { apr, calculate } from './loan.js';

const RANGE = { months: [1, 480], monthly_budget: [1, 1e9], principal: [1, 1e9], down_payment: [1, 1e9], charges: [0, 1e9], insurance: [0, 1e9], rate: [0, 200] };

// Only known values in a possible range. Anything else the agent sends is dropped.
export function clean(change) {
  const c = Object.fromEntries(Object.entries(RANGE).filter(([k, [min, max]]) => Number.isFinite(change?.[k]) && change[k] >= min && change[k] <= max).map(([k]) => [k, change[k]]));
  if (c.months) c.months = Math.round(c.months) || 1;
  if (['flat', 'reducing'].includes(change?.rate_type)) c.rate_type = change.rate_type;
  return c;
}

// The interest this offer really runs on: the quoted rate, or the one hidden in the instalments when they do not match it.
function interest(o) {
  if (o.emi == null) return { rate: o.rate, type: o.type };
  if (o.rate != null && (o.type || !o.rate)) {
    const { emi } = calculate({ ...o, emi: null, fee: 0 });
    if (Math.abs(emi - o.emi) <= emi * 0.01) return { rate: o.rate, type: o.type };
  }
  return { rate: apr(o.principal, o.emi, o.months), type: 'reducing' };
}

// What this person could ask the agent to change, the biggest saving first.
export function worthAsking(offer, fees) {
  const insurance = fees.insurance ?? 0;
  return [[insurance > 0, 'insurance', { insurance: 0 }], [offer.fee > insurance, 'fee', { charges: 0 }], [offer.type === 'flat' && offer.rate > 0, 'reducing', { rate_type: 'reducing' }]]
    .filter(([fits]) => fits)
    .map(([, ask, change]) => { const x = whatIf(offer, fees, change); return { ask, change, saves: x.error ? 0 : x.was.extra - x.r.extra }; })
    .filter((x) => x.saves >= 1).sort((a, b) => b.saves - a.saves);
}

// { error: 'cant' | 'insurance' } or the new offer with both results. `fees` = the parts we know, like { insurance: 1500 }.
export function whatIf(offer, fees, change) {
  const c = clean(change), o = { ...offer }, parts = { ...fees }, has = (k) => c[k] != null;
  if (has('insurance') || has('charges')) {
    const old = parts.insurance ?? 0;
    if (c.insurance === 0 && !old && !has('charges')) return { error: 'insurance' };
    o.fee = (has('charges') ? c.charges : Math.max(0, (offer.fee ?? 0) - old)) + (c.insurance ?? old);
    if (has('charges')) for (const k in parts) if (k !== 'insurance') delete parts[k];
    if (has('insurance')) parts.insurance = c.insurance;
  }
  if (has('principal')) o.principal = c.principal;
  if (has('down_payment')) o.principal -= c.down_payment;
  if (has('months')) o.months = c.months;
  if (['principal', 'down_payment', 'months', 'monthly_budget', 'rate', 'rate_type'].some(has)) {
    const now = interest(offer);
    o.emi = null;
    // "Reducing, not flat" is about the rate the agent quoted, not the one hidden in the instalments.
    o.rate = c.rate ?? (has('rate_type') ? offer.rate : now.rate);
    o.type = c.rate_type ?? now.type;
    if (has('monthly_budget')) {
      o.months = 1;
      while (o.months <= 480 && !(calculate(o).emi <= c.monthly_budget + 0.5)) o.months++; // the shortest time that fits
    }
  }
  const was = calculate(offer), r = calculate(o);
  if (was.realRate == null || r.realRate == null) return { error: 'cant' };
  if (Math.abs(r.realRate - was.realRate) < 0.05 && Math.abs(r.extra - was.extra) < 1 && o.months === offer.months) return { error: 'cant' };
  return { offer: o, fees: parts, was, r, kept: !has('rate') && !has('rate_type') && (o.months !== offer.months || o.principal !== offer.principal) };
}
