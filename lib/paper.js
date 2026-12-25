// Turns what two readers saw on a paper into one offer. Pure, so it can be tested without the API.
const NUMBERS = { principal: 1e9, months: 480, emi: 1e9, rate: 200 }, FEES = ['processing', 'insurance', 'otherFees'];

const number = (v, max = 1e9) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max ? v : null);
const words = (v) => (typeof v === 'string' && /\p{L}|\d/u.test(v) && !/^(null|none|n\/?a|not (stated|printed|mentioned))\.?$/i.test(v.trim()) ? v.trim().slice(0, 160) : null);

// `reads` = one or two answers in the same shape. Where they differ we ask; we never pick.
export function merge(reads) {
  const offer = { principal: null, months: null, emi: null, rate: null, type: null, fee: null }, ask = {};
  const settle = (k, values) => {
    const seen = [...new Set(values.filter((v) => v != null))];
    if (seen.length === 1) offer[k] = seen[0]; else if (seen.length) ask[k] = seen.sort((a, b) => a - b);
  };
  for (const [k, max] of Object.entries(NUMBERS)) settle(k, reads.map((r) => number(r[k], max) || (k === 'rate' ? number(r[k], max) : null)));
  if (offer.months % 1) offer.months = null;
  // A reader sometimes files the late penalty under "other charges". The paper's own words settle it.
  const penalties = reads.flatMap((r) => String(r.late_fee ?? '').replaceAll(',', '').match(/\d+(\.\d+)?/g) ?? []).map(Number);
  const parts = reads.map((r) => Object.fromEntries(FEES.map((k) => [k, number(r[k])]).filter(([k, v]) => v && !(k === 'otherFees' && penalties.includes(v)))));
  settle('fee', parts.map((p) => (Object.keys(p).length ? Object.values(p).reduce((a, b) => a + b) : null)));
  const types = new Set(reads.map((r) => r.rate_type).filter((t) => t === 'flat' || t === 'reducing'));
  if (types.size === 1) [offer.type] = types;
  const text = (k) => reads.map((r) => words(r[k])).find(Boolean) ?? null;
  return { offer, ask, fees: offer.fee == null ? {} : parts.find((p) => Object.keys(p).length), terms: { foreclosure: text('foreclosure'), lateFee: text('late_fee') } };
}
