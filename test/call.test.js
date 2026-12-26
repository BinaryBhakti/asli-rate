import test from 'node:test';
import assert from 'node:assert/strict';
import { addLine } from '../public/call.js';

const run = (...said) => said.reduce((lines, [role, words, time]) => addLine(lines, role, words, time), []).map((l) => `${l.role}: ${l.words}`);

test('a growing sentence stays one line, and the reply it cut off goes away', () => {
  assert.deepEqual(run(['user', '1,00,000।', 0], ['user', '1,00,000 का लोन है।', 500], ['bot', 'कितने समय के लिए?', 600], ['user', '1,00,000 का लोन है, 12% फ्लैट।', 1900], ['bot', 'अच्छा, और समय?', 2000]),
    ['user: 1,00,000 का लोन है, 12% फ्लैट।', 'bot: अच्छा, और समय?']);
});
test('saying yes twice does not remove the rate that came in between', () => {
  assert.deepEqual(run(['user', 'Yes', 0], ['bot', 'The real yearly rate is 24.2 percent.', 900], ['user', 'Yes, thanks', 14_000]),
    ['user: Yes', 'bot: The real yearly rate is 24.2 percent.', 'user: Yes, thanks']);
});
