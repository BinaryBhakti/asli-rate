// Real calls to the voice agent, with a computer voice as the customer. Uses Sarvam credits (about ₹3.50 a minute for each call).
// Run: node --env-file=.env.local test/live-call.mjs hi-flat en-emi ta   (at most 4 at once: Sarvam refuses more). Needs ffmpeg.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { POST } from '../api/call.js';
import { AGENT, say } from '../lib/voices.js';
import { addLine } from '../public/call.js';
import { calculate } from '../public/loan.js';
if (process.env.NODE_TEST_CONTEXT) process.exit(); // a plain `node --test` must not spend credits

const YES = { hi: 'हाँ, सही है।', en: 'Yes, that is right.', bn: 'হ্যাঁ, ঠিক আছে।', mr: 'हो, बरोबर आहे.', te: 'అవును, సరైనదే.', ta: 'ஆமா, சரிதான்.', gu: 'હા, બરાબર છે.', kn: 'ಹೌದು, ಸರಿ ಇದೆ.', ml: 'അതെ, ശരിയാണ്.', pa: 'ਹਾਂ ਜੀ, ਠੀਕ ਹੈ।', od: 'ହଁ, ଠିକ୍ ଅଛି।' };
const NAME = { hi: 'Hindi', en: 'English', bn: 'Bengali', mr: 'Marathi', te: 'Telugu', ta: 'Tamil', gu: 'Gujarati', kn: 'Kannada', ml: 'Malayalam', pa: 'Punjabi', od: 'Odia' };
const CALLER = { ...AGENT, hi: 'kabir_hi_conversational' };
const CALLS = {
  'hi-flat': { lang: 'hi', offer: { principal: 1e5, months: 24, rate: 12, type: 'flat', fee: 2500, emi: null }, lines: ['एक लाख का लोन है, बारह परसेंट फ्लैट, दो साल के लिए।', 'ढाई हज़ार प्रोसेसिंग फीस है।'] },
  'hi-emi': { lang: 'hi', offer: { principal: 18_000, months: 6, rate: null, type: null, fee: 1100, emi: 3000 }, lines: ['फ़ोन अठारह हज़ार का है, तीन हज़ार महीना, छह महीने तक। ग्यारह सौ का चार्ज है।'] },
  'hi-reducing': { lang: 'hi', offer: { principal: 2e5, months: 36, rate: 16, type: 'reducing', fee: 4000, emi: null }, lines: ['दो लाख का लोन, सोलह परसेंट रिड्यूसिंग, तीन साल के लिए, चार हज़ार फीस।'] },
  'hi-monthly': { lang: 'hi', offer: { principal: 1e5, months: 12, rate: 24, type: 'flat', fee: 0, emi: null }, lines: ['एक लाख का लोन है, बारह महीने के लिए। ब्याज दो परसेंट महीना है, फ्लैट रेट।', 'और कोई चार्ज नहीं है। फ्लैट रेट है।'] },
  'en-monthly': { lang: 'en', offer: { principal: 5e4, months: 12, rate: 18, type: 'flat', fee: 0, emi: null }, lines: ['It is a loan of fifty thousand rupees at one and a half percent per month, flat, for twelve months. There are no other charges.'] },
  'en-emi': { lang: 'en', offer: { principal: 30_000, months: 12, rate: null, type: null, fee: 0, emi: 2800 }, lines: ['The phone costs thirty thousand rupees. The EMI is two thousand eight hundred for twelve months.', 'No, there are no other charges.'] },
  'en-flat': { lang: 'en', offer: { principal: 5e4, months: 18, rate: 14, type: 'flat', fee: 1500, emi: null }, lines: ['It is a loan of fifty thousand rupees at fourteen percent flat for eighteen months, with a processing fee of fifteen hundred.'] },
};
// The other languages use the first pitch of the game, which has every number in it.
for (const lang of Object.keys(NAME)) CALLS[lang] = { lang, offer: { principal: 1e5, months: 24, rate: 12, type: 'flat', fee: 2500, emi: null }, lines: [new URL(`../public/audio/pitch-0-${lang}.mp3`, import.meta.url)] };
const pcm = async (line, lang) => execFileSync('ffmpeg', ['-v', 'error', '-i', 'pipe:0', '-ar', '16000', '-ac', '1', '-f', 's16le', 'pipe:1'], { input: line instanceof URL ? readFileSync(line) : Buffer.from(await say(line, lang, CALLER[lang]), 'base64') });

const loud = (b64) => { const b = Buffer.from(b64 ?? '', 'base64'); for (let i = 0; i + 1 < b.length; i += 2) if (Math.abs(b.readInt16LE(i)) > 600) return true; return false; };

async function call(name) {
  const { lang, offer, lines } = CALLS[name], want = calculate(offer), log = [];
  const [yes, ...voices] = await Promise.all([YES[lang], ...lines].map((t) => pcm(t, lang)));
  const { url } = await (await POST(new Request('http://localhost/api/call', { method: 'POST', headers: { 'x-real-ip': name } }))).json();
  if (!url) return `${name}: no call address`;
  const leaked = url.includes(process.env.SARVAM_VOICE_KEY) ? ' KEY IS IN THE ADDRESS!' : '';
  const ws = new WebSocket(url), from = Date.now(), waits = [];
  let queue = Buffer.alloc(0), quietAt = Infinity, answer = '', stopped;
  const send = (type, more) => ws.readyState === 1 && ws.send(JSON.stringify({ type, origin: 'client', timestamp: Date.now() / 1000, ...more }));
  const done = new Promise((r) => { stopped = r; });
  ws.onopen = () => send('client.action.interaction_start', { initial_language_name: NAME[lang] });
  ws.onerror = () => stopped('socket error'); ws.onclose = () => stopped('closed');
  let saidAt = 0;
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data), now = Date.now();
    if (m.type === 'server.system.ping') send('client.system.pong', { event_id: m.event_id });
    else if (m.type === 'server.media.audio_chunk' && loud(m.audio_base64)) { // the stream never pauses; most of it is silence
      if (saidAt) { waits.push(now - saidAt); saidAt = 0; }
      quietAt = now;
    } else if (m.type === 'server.event.transcription') { addLine(log, m.role, m.content); if (m.role !== 'user') answer += m.content.replace(/[०-९০-৯੦-੯૦-૯୦-୯௦-௯౦-౯೦-೯൦-൯]/g, (d) => (d.charCodeAt(0) & 15) - 6); }
    else if (m.type === 'server.action.interaction_end') stopped('agent hung up');
    };
  const clock = setInterval(() => {
    const now = Date.now();
    if (!queue.length && now > quietAt + 1300) {
      if (answer.includes(want.realRate.toFixed(1))) return stopped('answered');
      queue = voices.shift() ?? yes; quietAt = Infinity; saidAt = now + queue.length / 32;
    }
    const piece = Buffer.alloc(3200); queue.copy(piece, 0, 0, 3200); queue = queue.subarray(3200); // 100 ms, silence when there is nothing to say
    send('client.media.audio_chunk', { audio_base64: piece.toString('base64'), format: 'audio/wav', sample_rate: 16_000 });
  }, 100);
  const why = await Promise.race([done, new Promise((r) => setTimeout(r, 70_000, 'too long'))]);
  clearInterval(clock); send('client.action.interaction_end'); ws.close();
  const good = answer.includes(want.realRate.toFixed(1));
  return `${good ? 'RIGHT' : 'WRONG'} ${name}: want ${want.realRate.toFixed(1)}%, ${why} after ${Math.round((Date.now() - from) / 1000)} s, reply waits ${waits.map((w) => (w / 1000).toFixed(1)).join(', ')} s${leaked}\n   ${log.map((l) => `${l.role === 'user' ? 'caller' : 'agent '}: ${l.words}`).join('\n   ')}`;
}
const names = process.argv.slice(2);
for (const r of await Promise.all(names.map((n) => call(n).catch((e) => `WRONG ${n}: ${e.message}`)))) console.log(r);
process.exit();
