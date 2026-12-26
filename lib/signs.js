import { sarvam } from './sarvam.js';

// Pressure lines worth a pause. Each is a yes/no question for Sarvam Prism, which answers with a probability.
const SIGNS = {
  paper: ['Does the seller avoid giving the loan terms in writing?', 'The seller says papers or a written statement are not needed, or refuses to give them', 'Papers are not mentioned, or the seller offers them'],
  hurry: ['Does the seller pressure the customer to decide right now?', 'The seller says things like only today, last chance, sign quickly', 'There is no pressure about time'],
  upfront: ['Must the customer send money first, before the loan money is given?', 'The customer is told to pay or transfer money before getting the loan', 'There is only an ordinary fee, or insurance, or no payment before the loan'],
  vague: ['Does the seller mention extra charges without saying the amount?', 'A small or some charge is mentioned, but not how much', 'No charge is mentioned, or its amount is given'],
  sure: ['Does the seller promise the loan without any checks?', 'Guaranteed approval, no CIBIL, no documents checked', 'No such promise is made'],
};
// Asked as a choice: with a yes/no question, "insurance 1,500" alone looked compulsory.
const FORCED = {
  type: 'choice', instructions: 'What does the seller say about insurance or other products sold with the loan?',
  criteria: { compulsory: 'The seller says it must be bought, or there is no loan without it', listed: 'It is only listed with its price, or offered as optional', none: 'No insurance or other product is mentioned' },
};
const FORCED_ENOUGH = 0.85; // on 17 test lines, only-mentioned insurance reached 0.78; compulsory started at 0.89
const SURE_ENOUGH = 0.88; // on 19 test offers, false alarms stayed at 0.87 or lower; real ones scored 0.88 or higher

export async function signs(said) {
  const questions = Object.fromEntries(Object.entries(SIGNS).map(([k, [instructions, yes, no]]) => [k, { type: 'noul', instructions, criteria: { true: yes, false: no } }]));
  questions.forced = FORCED;
  const { answers } = await sarvam('/v2/systemone', { model: 'sarvam-prism', state: `What a customer was told about a loan or EMI: ${said}`, questions }, 5_000);
  const found = Object.keys(SIGNS).filter((k) => answers[k]?.noul >= SURE_ENOUGH);
  if (answers.forced?.choice === 'compulsory' && answers.forced.confidence >= FORCED_ENOUGH) found.push('forced');
  return found;
}
