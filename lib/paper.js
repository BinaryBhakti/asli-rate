// Turns what two readers saw on a paper into one offer. Pure, so it can be tested without the API.
import { calculate, spokenNumbers } from '../public/loan.js';

// "₹1,50,000", "3 years", "2% of loan (₹2,000)", "१२,०००" -> the number for that field, or null.
export function printed(text, field) {
  if (typeof text !== 'string' || /^\s*-/.test(text)) return null; // "-1" is how a reader says "I can't see it"
  const found = spokenNumbers(text.replace(/\p{Nd}/gu, (d) => (d > '9' ? (d.codePointAt() & 15) - 6 : d))) // Indian scripts keep 0-9 at ...6 to ...F
    .find((x) => (field === 'rate') === (x.unit === 'rate') || (field === 'rate' && !x.unit));
  return found ? found.n * (field === 'months' && found.unit === 'year' ? 12 : 1) : null;
}

// Nobody takes a loan under ₹500, so such a value is a misreading.
const NUMBERS = { principal: 1e9, months: 480, emi: 1e9, rate: 200 }, SMALLEST = { principal: 500 }, FEES = ['processing', 'insurance', 'otherFees'];

const number = (v, max = 1e9) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max ? v : null);
const words = (v) => (typeof v === 'string' && /\p{L}|\d/u.test(v) && !/^(null|none|n\/?a|not (stated|printed|mentioned))\.?$/i.test(v.trim()) ? v.trim().slice(0, 160) : null);

// The main numbers one reader saw. 0 only makes sense as a rate.
const main = (r) => Object.fromEntries(Object.entries(NUMBERS).map(([k, max]) => { const v = number(r[k], max); return [k, (v || k === 'rate') && !(v < SMALLEST[k]) ? v : null]; }));

// A paper proves itself: ₹90,000 at 9.5% flat for 36 months must be ₹3,213 a month. A reader whose four numbers fit misread none of them.
const fits = ({ principal, months, emi, rate }) => [principal, months, emi, rate].every((v) => v != null)
  && ['flat', 'reducing'].some((type) => Math.abs(calculate({ principal, months, rate, type }).emi - emi) <= 1); // printed to the nearest rupee

// `reads` = one or two answers in the same shape. Where they differ and the numbers do not prove one of them, we ask.
// null = the photo is too hard to read: they differ and do not agree on the other three, or one reader saw nothing, so the rest may be guesses.
export function merge(reads, all = reads) {
  const seen = reads.map(main), proven = seen.map(fits), sure = proven.indexOf(true);
  const both = Object.keys(NUMBERS).filter((k) => seen.every((m) => m[k] != null)), differ = both.filter((k) => seen.some((m) => m[k] !== seen[0][k]));
  if (sure < 0 && ((differ.length && both.length - differ.length < 3) || (reads.length > 1 && seen.some((m) => !Object.values(m).some(Boolean))))) return null;
  if (differ.length && sure >= 0 && !proven.every(Boolean)) return merge([reads[sure]], reads);
  const offer = { principal: null, months: null, emi: null, rate: null, type: null, fee: null }, ask = {};
  const settle = (k, values) => {
    const seen = [...new Set(values.filter((v) => v != null))];
    if (seen.length === 1) offer[k] = seen[0]; else if (seen.length) ask[k] = seen.sort((a, b) => a - b);
  };
  for (const k of Object.keys(NUMBERS)) settle(k, seen.map((m) => m[k]));
  if (offer.months % 1) offer.months = null;
  // A reader sometimes files the late penalty under "other charges". The paper's own words settle it.
  const penalties = all.flatMap((r) => String(r.late_fee ?? '').replaceAll(',', '').match(/\d+(\.\d+)?/g) ?? []).map(Number);
  const parts = reads.map((r) => Object.fromEntries(FEES.map((k) => [k, number(r[k])]).filter(([k, v]) => v && !(k === 'otherFees' && penalties.includes(v)))));
  settle('fee', parts.map((p) => (Object.keys(p).length ? Object.values(p).reduce((a, b) => a + b) : null)));
  const types = new Set(reads.map((r) => r.rate_type).filter((t) => t === 'flat' || t === 'reducing'));
  if (types.size === 1) [offer.type] = types;
  const text = (k) => reads.map((r) => words(r[k])).find(Boolean) ?? null;
  return { offer, ask, fees: offer.fee == null ? {} : parts.find((p) => Object.keys(p).length), terms: { foreclosure: text('foreclosure'), lateFee: text('late_fee') } };
}
