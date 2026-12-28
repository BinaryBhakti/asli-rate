import { MOVES, TURNS, offerAfter } from './bargain.js';
import { startCall } from './call.js';
import { answersFor, calculate, cheaperAtHigherRate, saveFirst } from './loan.js';
import { firstOfNext, reminders } from './remind.js';
import { LINK, rightsFor } from './rights.js';
import { LANGUAGES, TEXT, loadText } from './strings.js';
import { whatIf, worthAsking } from './whatif.js';

const $ = (id) => document.getElementById(id);
const app = $('app'), back = $('back'), live = $('live'), langs = $('langs'), langButton = $('lang');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Saved choice, then the phone's own language, then English.
let lang = 'en', T = TEXT.en;
const wanted = [...navigator.languages].map((l) => l.split('-')[0]).map((l) => (l === 'or' ? 'od' : l)).find((l) => Object.hasOwn(LANGUAGES, l));
try { lang = localStorage.getItem('lang') ?? wanted; } catch { lang = wanted; /* storage blocked */ }
if (!Object.hasOwn(LANGUAGES, lang)) lang = 'en';

const rupees = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
const inWords = (n) => {
  const i = [1e7, 1e5, 1e3].findIndex((size) => n >= size);
  return i >= 0 ? T.rupees(`${+(n / [1e7, 1e5, 1e3][i]).toFixed(5)} ${T.units[i]}`) : n ? T.rupees(n) : '';
};
const duration = (n) => (n % 12 ? T.months(n) : T.years(n / 12));

const FIELD = { principal: { money: true }, months: { picks: [6, 12, 24, 36] }, emi: { money: true }, rate: { percent: true }, type: {}, fee: { money: true } };

const ICON = {
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>',
  sound: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>',
  camera: '<path d="M4 8h3l1.5-2.5h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.4"/>',
  type: '<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19zM14.5 6.5l3 3"/>',
  phone: '<path d="M6.5 3.5h3l1.5 4-2 1.5a12 12 0 0 0 6 6l1.500-2 4 1.500v3a2 2 0 0 1-2.200 2A17 17 0 0 1 4.500 5.700a2 2 0 0 1 2-2.200z"/>',
  share: '<path d="M12 15V4M8 7.5L12 3.5l4 4M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7"/>',
  down: '<path d="M6 9.5l6 6 6-6"/>',
  go: '<path d="M9.5 6l6 6-6 6"/>',
  wait: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.500V12l3 2"/>',
  what: '<path d="M4 8h8.500M17.500 8H20M4 16h2.500M11.500 16H20"/><circle cx="15" cy="8" r="2.500"/><circle cx="9" cy="16" r="2.500"/>',
  bars: '<path d="M6 20V9M12 20V4M18 20v-7"/>',
  asks: '<path d="M4 5h16v11.500h-8.500L7.500 20v-3.500H4z"/>',
  write: '<path d="M6 3.500h8l4 4v13H6zM9 12h6M9 16h4"/>',
  rights: '<path d="M12 3.500l7 2.500v5.500c0 4.500-3 7.500-7 9-4-1.500-7-4.500-7-9V6z"/>',
  done: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
};

let offer, skipped, options, heard, alsoHeard, monthly, example, trail, signs, paper, note;
let other = null; // the first of two offers, when comparing
let seen = '', menuY = 0, going = false; // the result already announced, where its menu was, and whether we are going back
function reset() {
  offer = { principal: null, months: null, emi: null, rate: null, type: null, fee: null };
  skipped = new Set(); options = {}; heard = ''; alsoHeard = []; monthly = null; example = false; trail = []; signs = []; paper = null; note = null; seen = ''; menuY = 0;
}

// ---- tiny DOM helper: strings always become text, never HTML ----
function el(tag, props = {}, ...kids) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.flat().filter((k) => k != null && k !== false));
  return n;
}
function icon(name) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = ICON[name];
  return s;
}
const button = (className, onclick, ...kids) => el('button', { type: 'button', className, onclick }, ...kids);

// ---- language ----
function labels() {
  document.documentElement.lang = LANGUAGES[lang][1];
  document.querySelector('.mark').textContent = T.name;
  back.setAttribute('aria-label', T.back);
  langButton.replaceChildren(LANGUAGES[lang][0], icon('down'));
  langButton.setAttribute('aria-label', `${T.language}: ${LANGUAGES[lang][0]}`);
}
async function useLanguage(code) {
  const font = LANGUAGES[code][2];
  if (font && !$(font)) document.head.append(el('link', { id: font, rel: 'stylesheet', href: `https://fonts.googleapis.com/css2?family=Anek+${font}:wdth,wght@75..125,400..800&display=swap` }));
  T = await loadText(code); lang = code;
  document.body.style.fontFamily = font ? `"Anek ${font}", "Anek Devanagari", system-ui, sans-serif` : '';
}
langButton.onclick = () => {
  langs.replaceChildren(el('h2', {}, T.chooseLanguage), el('div', { className: 'choices' }, Object.entries(LANGUAGES).map(([code, [name, tag]]) => {
    const b = button('pick', async () => {
      langs.close();
      try { await useLanguage(code); } catch { live.textContent = T.fail.net; return; }
      try { localStorage.setItem('lang', code); } catch { /* not remembered, still works */ }
      redraw();
    }, name);
    b.lang = tag; b.setAttribute('aria-pressed', code === lang);
    return b;
  })));
  langs.showModal();
};
langs.onclick = (e) => { if (e.target === langs) langs.close(); };

function screen(name, title, draw, ...kids) {
  cancelRecording(); stopVoice?.(); reading?.abort(); hangUp?.();
  if (trail.at(-1) !== draw && trail.push(draw) > 1 && !going) history.pushState(null, ''); // so the phone's own back button works too
  const dark = name.startsWith('result');
  document.body.className = dark ? 'dark' : '';
  document.querySelector('meta[name=theme-color]').content = dark ? '#1d1038' : '#ffb81c';
  app.className = name;
  app.replaceChildren(...kids.filter(Boolean));
  back.hidden = trail.length < 2;
  live.textContent = '';
  labels();
  scrollTo(0, 0);
  if (trail.length > 1) { title.tabIndex = -1; title.focus({ preventScroll: true }); }
}
const redraw = () => { going = true; trail.pop()(); going = false; };
back.onclick = () => history.back();
// shortcut: the browser's forward button also goes back one screen, change it if anyone needs forward
addEventListener('popstate', () => {
  if (location.hash) return; // a shared link, start() handles it
  if (trail.length > 1) { trail.pop(); redraw(); } else history.back();
});

// One tappable line: what it is and what it does.
const tool = (name, title, line, go) => button('tool', go, icon(name), el('span', {}, el('strong', {}, title), line), icon('go'));
const tools = (title, ...rows) => el('section', { className: 'tools' }, el('h2', {}, title), rows);

// ---- banknote rosette ----
function rosette(canvas, colour, level = 0) {
  const size = canvas.clientWidth * Math.min(devicePixelRatio, 2);
  if (!size) return;
  if (canvas.width !== Math.round(size)) canvas.width = canvas.height = Math.round(size);
  const c = canvas.getContext('2d'), R = canvas.width / 2;
  c.clearRect(0, 0, 2 * R, 2 * R);
  c.strokeStyle = colour; c.lineWidth = R / 210;
  const ring = (mid, swing, waves, lines) => {
    for (let j = 0; j < lines; j++) {
      c.beginPath();
      for (let i = 0; i <= 360; i++) {
        const a = (i / 180) * Math.PI, p = (j / lines) * 2 * Math.PI;
        const r = R * (mid + swing * Math.cos(waves * a + p) * (0.72 + 0.28 * Math.cos(waves * 2 * a - p)));
        c.lineTo(R + r * Math.cos(a), R + r * Math.sin(a));
      }
      c.stroke();
    }
  };
  ring(0.52 + level * 0.05, 0.13, 12, 14);
  ring(0.76 + level * 0.06, 0.1 + level * 0.07, 18, 16);
}

// ---- recording ----
let recorder, stopMeter;
function cancelRecording() {
  if (recorder?.state === 'recording') { recorder.onstop = null; recorder.stop(); }
  stopMeter?.(); recorder = null;
}
// Our server answers or gives up within 60 s, so after 65 the connection is the problem.
const patient = () => { const c = new AbortController(); setTimeout(() => c.abort('late'), 65_000); return c; };
const patience = () => patient().signal;
async function record({ onStart, onLevel, onSend, onFail, onDone, to = 'check', extra = {} }) {
  if (recorder?.state === 'recording') return recorder.stop();
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { return onFail(T.fail.mic); }
  const mine = new MediaRecorder(stream), chunks = [];
  recorder = mine;
  const ctx = new AudioContext(), meter = ctx.createAnalyser(), wave = new Float32Array(meter.fftSize);
  ctx.createMediaStreamSource(stream).connect(meter);
  let frame, level = 0;
  const tick = () => {
    meter.getFloatTimeDomainData(wave);
    level += (Math.min(1, Math.sqrt(wave.reduce((s, x) => s + x * x, 0) / wave.length) * 6) - level) * 0.25;
    onLevel?.(still ? 0 : level);
    frame = requestAnimationFrame(tick);
  };
  tick();
  const limit = setTimeout(() => mine.stop(), 28_000); // Sarvam's quick API takes up to 30 s
  stopMeter = () => { cancelAnimationFrame(frame); clearTimeout(limit); stream.getTracks().forEach((t) => t.stop()); ctx.close(); stopMeter = null; };
  mine.ondataavailable = (e) => chunks.push(e.data);
  mine.onstop = async () => {
    stopMeter?.();
    onSend();
    const body = new FormData();
    body.set('audio', new Blob(chunks, { type: mine.mimeType }));
    body.set('lang', lang);
    for (const [k, v] of Object.entries(extra)) body.set(k, v);
    let data, code;
    try {
      const res = await fetch(`/api/${to}`, { method: 'POST', body, signal: patience() });
      data = await res.json().catch(() => ({})); // the host's own errors are not JSON
      if (!res.ok) code = data.error ?? (res.status === 429 ? 'busy' : 'other');
    } catch { code = 'net'; }
    if (recorder !== mine) return; // the person moved on
    recorder = null;
    if (code) onFail(T.fail[code] ?? T.fail.other); else onDone(data);
  };
  mine.start();
  onStart();
}

// ---- sound: one voice at a time ----
// iPhones only let a player speak later, when the answer arrives, if a tap has already touched that same player.
const player = new Audio();
addEventListener('click', () => player.load(), { once: true, capture: true });
let stopVoice;
const say = (body) => async () => {
  const res = await fetch('/api/speak', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lang, ...body }), signal: patience() });
  if (!res.ok) throw new Error(res.status);
  return URL.createObjectURL(await res.blob());
};
const clip = (name) => async () => `audio/${name}-${lang === 'hinglish' ? 'hi' : lang}.mp3`; // the agent's recorded lines
function speaker(name, source, { className = 'talk hear', small = false } = {}) {
  const label = el('span', { className: small ? 'sr' : '' }, name);
  let url, busy = false, on = false;
  const show = (text, live) => { on = live; label.textContent = text; talk.classList.toggle('live', live); };
  const play = async () => {
    if (busy) return;
    if (on) return stopVoice();
    stopVoice?.();
    busy = true;
    let gone = false;
    const stop = stopVoice = () => { gone = true; player.pause(); if (on) show(name, false); if (stopVoice === stop) stopVoice = null; };
    try {
      if (!url) { show(T.preparing, false); talk.classList.add('loading'); url = await source(); }
      if (gone) return show(name, false);
      player.src = url;
      player.onpause = player.onended = stop; // also when a phone call or the lock screen stops it
      await player.play();
      show(T.stop, true);
    } catch (e) {
      // Some phones block sound that starts by itself; the clip is ready, so one tap plays it.
      const silent = gone || e.name === 'NotAllowedError';
      show(silent ? name : T.noVoice, false);
      if (small && !silent) live.textContent = T.noVoice;
    } finally { busy = false; talk.classList.remove('loading'); }
  };
  const talk = button(className, play, icon('sound'), label);
  return { talk, play };
}

// Counts the big number up from what was said to what is true.
function countUp(number, from, to) {
  if (still || Math.abs(to - from) < 0.1) return;
  const t0 = performance.now();
  (function step(t) {
    const k = Math.min(1, Math.max(0, (t - t0 - 350) / 1100));
    number.textContent = `${(from + (to - from) * (1 - (1 - k) ** 3)).toFixed(1)}%`;
    if (k < 1 && number.isConnected) requestAnimationFrame(step);
  })(t0);
}

// ---- screens ----
function home() {
  if (example) other = null; // a sample comparison ends here
  reset();
  const title = el('h1', {}, T.homeTitle), lead = el('p', { className: 'lead' }, other ? T.comparing(other.r.realRate.toFixed(1), rupees(other.r.extra)) : T.homeLead);
  const canvas = el('canvas', {}), middle = el('span', {}, icon('mic'));
  const note = el('p', { className: 'micnote' }, T.tap), eg = el('div', { className: 'eg' }, el('p', {}, T.example), button('link', sampleOffer, T.tryOffer));
  const mic = button('mic idle', () => record({
    onStart() {
      mic.className = 'mic'; middle.replaceChildren(icon('done')); mic.setAttribute('aria-label', T.done);
      title.textContent = live.textContent = T.listening; lead.textContent = T.sayWhat; note.textContent = T.finish;
      say.hidden = false; for (const n of rest) n.style.visibility = 'hidden'; // keep the mic where the finger is
    },
    onLevel: (v) => rosette(canvas, '#1d1038', v),
    onSend() {
      mic.className = 'mic busy'; mic.disabled = true; rosette(canvas, '#1d1038');
      title.textContent = live.textContent = T.thinking; lead.textContent = note.textContent = ''; say.hidden = true;
    },
    onFail(text) { home(); document.querySelector('.lead').textContent = live.textContent = text; },
    onDone: understood,
  }), canvas, middle);
  mic.setAttribute('aria-label', T.micLabel);
  const say = el('ul', { className: 'say', hidden: true }, T.say.map((t) => el('li', {}, t)));
  const links = el('div', { className: 'ways' }, button('talk', photo, icon('camera'), el('span', {}, T.photo)), button('talk', () => next(), icon('type'), el('span', {}, T.type)));
  const trying = (draw) => () => { sampleOffer(); draw(); };
  const features = el('section', { className: 'features' }, !other && el('h2', {}, T.featuresTitle), !other && el('p', {}, T.featuresLead), el('div', {},
    tools(T.groups.check, Object.assign(tool('phone', T.callGo, T.line.call, call), { id: 'callgo', hidden: !canCall }), tool('camera', T.photo, T.line.photo, photo), tool('sound', T.noteGo, T.line.note, voiceNote)),
    !other && tools(T.groups.save, tool('wait', T.saveTitle, T.line.wait, trying(canWait)), tool('what', T.whatTitle, T.line.what, trying(whatIfs)), tool('bars', T.compareTwo, T.line.compare, sampleTwo)),
    !other && tools(T.groups.sign, tool('asks', T.asksTitle, T.line.asks, trying(questions)), tool('write', T.writeGo, T.line.write, trying(inWriting)), tool('rights', T.rightsTitle, T.line.rights, trying(rights)))));
  const play = el('section', { className: 'play' }, el('div', {}, el('h2', {}, T.playTitle), el('p', {}, T.playLead)),
    el('div', {}, button('cta', () => { caught = 0; game(0); }, icon('sound'), T.playGo), button('link', bargain, T.bargainGo)));
  const how = el('section', { className: 'how' },
    el('p', {}, T.trust), el('a', { href: 'https://github.com/BinaryBhakti/asli-rate', target: '_blank', rel: 'noopener' }, T.source), ' ',
    el('a', { href: `demo${['ta', 'bn'].includes(lang) ? `-${lang}` : ''}.mp4`, target: '_blank', rel: 'noopener' }, T.watch));
  const rest = [eg, links, features, play, flatLesson(), how];
  screen('home', title, home, el('div', { className: 'intro' }, title, lead, say), el('div', { className: 'stage' }, mic, note, eg), links, ...rest.slice(2));
  rosette(canvas, '#b46a00');
}

// The offer the practice agent opens with, for anyone who has none.
function sampleOffer() {
  offer = { principal: 1e5, months: 24, emi: null, rate: 12, type: 'flat', fee: 3500 }; paper = { fees: { processing: 2000, insurance: 1500 }, terms: {} }; example = true;
  result();
}
function sampleTwo() {
  sampleOffer();
  other = { r: calculate(offer) }; paper = null;
  offer = { principal: 1e5, months: 24, emi: null, rate: 16, type: 'reducing', fee: 0 };
  result();
}
// What we got from a spoken offer.
function understood(d) { offer = d.offer; options = d.ask; heard = d.transcript; alsoHeard = d.alsoHeard; monthly = d.monthly; signs = d.signs; paper = d.fees ? { fees: d.fees, terms: {} } : null; next(); }

// Two sliders that show what a "flat" rate really is. Uses the same maths as everything else.
function flatLesson() {
  const real = el('strong', { className: 'was' }), told = el('output', {}), time = el('output', {});
  const slide = (label, min, max, step, value, out) => {
    const input = el('input', { type: 'range', ariaLabel: label, min, max, step, value, oninput: () => draw() }); // the <output> takes the row's label
    return { input, row: el('label', {}, el('span', {}, label), out, input) };
  };
  const rate = slide(T.agentSays, 6, 30, 1, 12, told), months = slide(T.timeToPay, 6, 60, 6, 24, time);
  const draw = () => {
    told.textContent = `${rate.input.value}% flat`; time.textContent = T.months(+months.input.value);
    real.textContent = `${calculate({ principal: 1e5, rate: +rate.input.value, type: 'flat', months: +months.input.value, fee: 0 }).realRate.toFixed(1)}%`;
  };
  draw();
  return el('section', { className: 'flat' }, el('div', {}, el('h2', {}, T.flatTitle), el('p', {}, T.flatBody)),
    el('div', { className: 'lab' }, rate.row, months.row, el('p', { ariaLive: 'polite' }, `${T.reallyIs} `, real)));
}

// ---- catch the agent: three made-up pitches, so anyone can feel the trick without an offer of their own ----
const PITCHES = [
  { offer: { principal: 1e5, months: 24, rate: 12, type: 'flat', fee: 2500 }, choices: [12, 16, 24] },
  { offer: { principal: 18000, months: 6, rate: 0, emi: 3000, fee: 1100 }, choices: [0, 8, 22] },
  { offer: { principal: 1e5, months: 24, rate: 16, type: 'reducing', fee: 0 }, choices: [16, 24, 32] },
];
let caught = 0;
function game(i) {
  const title = el('h1', {}, T.gameTitle);
  const voice = speaker(T.hearPitch, clip(`pitch-${i}`), { className: 'talk' });
  screen('q game', title, () => game(i), el('p', { className: 'round' }, T.round(i + 1, PITCHES.length)),
    el('blockquote', {}, `“${T.pitches[i]}”`), voice.talk, title,
    el('div', { className: 'guesses' }, PITCHES[i].choices.map((c) => button('pick', () => caughtOut(i, c), `${c}%`))),
    el('p', { className: 'heard' }, T.gameNote));
  voice.play();
}
function caughtOut(i, guess, counted = false) {
  const { offer: o, choices } = PITCHES[i], r = calculate(o), real = r.realRate.toFixed(1), last = i === PITCHES.length - 1;
  const right = choices.every((c) => Math.abs(guess - r.realRate) <= Math.abs(c - r.realRate));
  if (right && !counted) caught++;
  const title = el('h1', {}, right ? T.gameRight : T.gameWrong), number = el('span', { className: 'rate' }, `${real}%`), canvas = el('canvas', { ariaHidden: 'true' });
  screen('result', title, () => caughtOut(i, guess, true),
    el('section', { className: 'reveal' }, canvas, title, el('p', { className: 'told gap' }, `${T.told} `, r.realRate - o.rate >= 0.1 ? el('s', {}, `${o.rate}%`) : `${o.rate}%`),
      el('p', { className: 'real' }, T.realRate, number), el('p', { className: 'extra' }, T.extra(rupees(r.extra)))),
    el('section', { className: 'before' }, el('p', { className: 'why' }, T.gameWhy[i]),
      last && el('div', { className: 'note' }, el('h2', {}, T.gameEnd(caught, PITCHES.length)), el('p', {}, T.gameEndLead)),
      button('cta', last ? bargain : () => game(i + 1), last ? T.bargainGo : T.gameNext),
      last && el('div', { className: 'links' }, button('link', () => { other = null; home(); }, T.gameOwn))));
  rosette(canvas, '#ffb81c'); countUp(number, o.rate, r.realRate);
}

// ---- bargain with the agent: the AI listens and talks, bargain.js decides what is given ----
function bargain() {
  const wins = [], start = calculate(offerAfter([]));
  let now = start, left = TURNS;
  const title = el('h1', {}, T.bargainTitle), canvas = el('canvas', { ariaHidden: 'true' }), number = el('span', { className: 'rate' });
  const told = el('p', { className: 'told' }), extra = el('p', { className: 'extra' }), turns = el('p', { className: 'round' });
  const words = el('blockquote', {}), heard = el('p', { className: 'heard' }), sound = el('div', {});
  const label = el('span', {}, T.bargainTalk), problem = el('p', { className: 'heard' });
  const finish = () => bargained(wins, start, now);
  const show = () => {
    const o = offerAfter(wins);
    told.textContent = `${T.told} ${o.rate}% ${T.withFees(o.type, rupees(o.fee))}`;
    number.textContent = `${now.realRate.toFixed(1)}%`; extra.textContent = T.extra(rupees(now.extra)); turns.textContent = T.turnsLeft(left);
  };
  const speak = (text, source) => {
    words.textContent = `“${text}”`;
    const voice = speaker(T.hearAgain, source); sound.replaceChildren(voice.talk); voice.play();
  };
  const turn = (move, text, source) => {
    const was = now;
    if (move) wins.push(move);
    now = calculate(offerAfter(wins)); left--;
    show(); countUp(number, was.realRate, now.realRate);
    scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' }); // the falling number is above the buttons on a phone
    speak(text, source);
    live.textContent = `${text} ${T.realRate} ${now.realRate.toFixed(1)}%`;
    if (chips[move]) { chips[move].disabled = true; chips[move].prepend(icon('done')); }
    if (!left || wins.length === MOVES.length) { talk.replaceWith(end); choose.remove(); quit.remove(); end.focus({ preventScroll: true }); }
  };
  const idle = () => { talk.classList.remove('live'); talk.disabled = false; label.textContent = T.bargainTalk; };
  const talk = button('cta', () => { stopVoice?.(); problem.textContent = ''; record({
    to: 'bargain', extra: { wins },
    onStart() { talk.classList.add('live'); label.textContent = T.speakLive; live.textContent = T.listening; },
    onSend() { talk.classList.remove('live'); talk.disabled = true; label.textContent = T.thinking; choose.inert = true; },
    onFail(text) { idle(); choose.inert = false; problem.textContent = live.textContent = text; },
    onDone(d) { idle(); choose.inert = false; heard.textContent = T.youSaid(d.heard); turn(d.move, d.reply, d.voice ? async () => `data:audio/mpeg;base64,${d.voice}` : clip(`reply-${d.line}`)); },
  }); }, icon('mic'), label);
  const chips = Object.fromEntries(MOVES.map((m) => [m, button('pick', () => {
    if (recorder) return;
    heard.textContent = T.youSaid(T.sayAsk[m]); problem.textContent = ''; turn(m, T.replies[m], clip(`reply-${m}`));
  }, T.sayAsk[m])]));
  const choose = el('div', {}, el('p', { className: 'hint' }, T.bargainOr), el('div', { className: 'picks' }, Object.values(chips)));
  const end = button('cta', finish, T.bargainEnd), quit = el('div', { className: 'links' }, button('link', finish, T.bargainEnd));
  screen('result bargain', title, bargain,
    el('section', { className: 'reveal' }, canvas, title, el('p', { className: 'lead' }, T.bargainLead), told, el('p', { className: 'real' }, T.realRate, number), extra),
    el('section', { className: 'before' }, el('div', { className: 'note' }, turns, heard, words, sound), problem, talk, choose, quit, el('p', { className: 'fine' }, T.gameNote)));
  rosette(canvas, '#ffb81c'); show();
  speak(T.replies.open, clip('reply-open'));
}
function bargained(wins, start, now) {
  const saved = start.extra - now.extra, missed = MOVES.filter((m) => !wins.includes(m)), real = now.realRate.toFixed(1);
  const title = el('h1', {}, saved >= 1 ? T.savedTitle(rupees(saved)) : T.savedNone), canvas = el('canvas', { ariaHidden: 'true' }), number = el('span', { className: 'rate' }, `${real}%`);
  screen('result', title, () => bargained(wins, start, now),
    el('section', { className: 'reveal' }, canvas, title, el('p', { className: 'real' }, T.realRate, number), saved >= 1 && el('p', { className: 'extra' }, T.fromTo(start.realRate.toFixed(1), real))),
    el('section', { className: 'before' }, el('h2', {}, missed.length ? T.missed : T.allAsked),
      missed.length > 0 && el('ul', { className: 'asks' }, missed.map((m) => el('li', {}, `“${T.sayAsk[m]}”`))),
      el('p', { className: 'why' }, T.realAgent),
      button('cta', () => { other = null; home(); }, T.gameOwn), el('div', { className: 'links' }, button('link', bargain, T.bargainAgain))));
  rosette(canvas, '#ffb81c'); countUp(number, start.realRate, now.realRate);
}

// ---- a live call ----
let hangUp, canCall = false;
const ways = () => el('div', { className: 'links' }, button('link', photo, T.photo), button('link', () => { reset(); trail = [home]; next(); }, T.type));
function call() {
  const title = el('h1', {}, T.callTitle), lead = el('p', { className: 'lead' }, T.callLead), canvas = el('canvas', {}), middle = el('span', {}, icon('phone'));
  const lines = el('ol', { className: 'lines' }), big = el('div', { className: 'big' }), after = el('div', {}), clock = el('p', { className: 'round', ariaHidden: 'true' });
  const mic = button('mic idle', () => (hangUp ? hangUp() : begin()), canvas, middle);
  const say = (text) => { if (title.textContent !== text) title.textContent = live.textContent = text; };
  let timer;
  const begin = () => {
    lines.replaceChildren(); after.replaceChildren(); lead.hidden = true;
    mic.className = 'mic busy'; mic.setAttribute('aria-label', T.callEnd); say(T.callWait);
    big.replaceChildren(button('cta', () => hangUp?.(), T.callEnd));
    hangUp = startCall(lang, {
      live() { const from = Date.now(); mic.className = 'mic'; timer = setInterval(() => { const s = Math.floor((Date.now() - from) / 1000); clock.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }, 500); say(T.callListen); },
      level(v, speaking) { say(speaking ? T.callSpeaks : T.callListen); rosette(canvas, '#1d1038', Math.min(1, v * 5)); },
      text(said) {
        lines.replaceChildren(...said.map(({ role, words }) => el('li', { className: role === 'user' ? 'mine' : '' }, el('strong', {}, role === 'user' ? T.callYou : T.name), ' ', words)));
        lines.lastChild.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });
      },
      end(problem) {
        hangUp = null; clearInterval(timer);
        mic.className = 'mic idle'; mic.setAttribute('aria-label', T.callStart); rosette(canvas, '#b46a00');
        say(problem ? (problem === 'mic' || problem === 'busy' || problem === 'net' ? T.fail[problem] : problem === 'limit' ? T.fail.limit : T.callFail) : T.callOver);
        big.replaceChildren(button('cta', begin, problem ? T.callStart : T.callAgain)); after.replaceChildren(ways());
      },
    });
  };
  mic.setAttribute('aria-label', T.callStart);
  big.append(button('cta', begin, T.callStart), el('p', { className: 'heard' }, T.callPrivacy));
  screen('q call', title, call, title, lead, mic, clock, lines, big, after);
  rosette(canvas, '#b46a00');
}

// ---- an offer sent as a voice note ----
// Any audio the phone can play -> 16 kHz WAV, which every Sarvam API takes. WhatsApp's own format is not one of them.
async function toWav(file) {
  const ctx = new OfflineAudioContext(1, 16_000, 16_000), sound = await ctx.decodeAudioData(await file.arrayBuffer());
  if (sound.duration > 30.5 || sound.duration < 1) throw new RangeError('length');
  const mix = new OfflineAudioContext(1, Math.min(480_000, Math.ceil(sound.duration * 16_000)), 16_000), source = mix.createBufferSource();
  source.buffer = sound; source.connect(mix.destination); source.start();
  const samples = (await mix.startRendering()).getChannelData(0), view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (at, s) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); view.setUint32(4, 36 + samples.length * 2, true); text(8, 'WAVEfmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, 16_000, true); view.setUint32(28, 32_000, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true); text(36, 'data'); view.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 32_767, true));
  return new Blob([view], { type: 'audio/wav' });
}
function voiceNote(problem) {
  const title = el('h1', {}, T.noteTitle), lead = el('p', { className: 'lead' }, typeof problem === 'string' ? problem : T.noteLead);
  const files = el('input', { type: 'file', hidden: true, accept: 'audio/*,.opus,.ogg,.m4a', onchange: (e) => e.target.files[0] && sendNote(e.target.files[0]) });
  const from = lang === 'ta' ? 'hi' : 'ta', hear = speaker(LANGUAGES[from][0], async () => `audio/pitch-0-${from}.mp3`); // the sample is always in a language the reader did not pick
  const sample = async () => { try { await sendNote(await (await fetch(`audio/pitch-0-${from}.mp3`)).blob(), true); } catch { voiceNote(T.fail.net); } };
  hear.talk.className = 'talk';
  screen('q', title, voiceNote, title, lead, files, el('div', { className: 'big' }, button('cta', () => files.click(), T.noteChoose), button('pick', sample, T.noteSample, el('small', {}, T.gameNote))),
    hear.talk, el('p', { className: 'heard' }, T.notePrivacy));
  if (typeof problem === 'string') live.textContent = problem;
}
async function sendNote(file, isSample = false) {
  let wav, data, code;
  try { wav = await toWav(file); } catch { return voiceNote(T.fail['bad-audio']); }
  const title = el('h1', {}, T.thinking), canvas = el('canvas', {}), hear = speaker(T.hearAgain, async () => URL.createObjectURL(wav));
  hear.talk.className = 'talk';
  screen('q', title, voiceNote, title, el('div', { className: 'mic busy' }, canvas), hear.talk);
  rosette(canvas, '#1d1038'); live.textContent = T.thinking;
  const mine = reading = patient(), body = new FormData();
  body.set('audio', wav); body.set('lang', lang);
  try {
    const res = await fetch('/api/check', { method: 'POST', body, signal: mine.signal });
    data = await res.json().catch(() => ({}));
    if (!res.ok) code = data.error ?? (res.status === 429 ? 'busy' : 'other');
  } catch { code = 'net'; }
  if (mine.signal.aborted && mine.signal.reason !== 'late') return; // the person moved on
  reading = null;
  if (code) return voiceNote(T.fail[code] ?? T.fail.other);
  reset(); trail = [home, voiceNote];
  example = isSample; note = { wav, from: data.language, isSample };
  understood(data);
}
// The voice note in the reader's own language, made by Content Studio. The sample's dubs were made the same way, once, by scripts/notes.mjs.
function noteDub() {
  const mine = lang === 'hinglish' ? 'hi' : lang, from = (note?.from ?? '').split('-')[0];
  if (!note || !from || from === mine) return null;
  const wait = el('p', { className: 'heard' }, note.isSample ? T.noteMade : T.noteKeeps);
  const make = async () => {
    if (note.isSample) return `audio/note-${mine}.mp3`;
    wait.textContent = live.textContent = T.noteWait;
    const ask = async (init) => { const res = await fetch('/api/dub', { method: 'POST', ...init }), d = await res.json().catch(() => ({})); if (!res.ok) { wait.textContent = T.fail[d.error] ?? T.fail.other; throw new Error(d.error); } return d; };
    const body = new FormData();
    for (const [k, v] of Object.entries({ audio: note.wav, from, lang: mine })) body.set(k, v);
    const { job } = note.job ?? (note.job = await ask({ body }));
    for (let left = 24; left && wait.isConnected; left--) { // about 3 minutes
      await new Promise((r) => setTimeout(r, 7_500));
      const { url } = await ask({ headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ job }) });
      if (url) { wait.textContent = T.noteMade; return url; }
    }
    wait.textContent = T.fail.other;
    throw new Error('Dub took too long');
  };
  return el('section', { className: 'dub' }, speaker(T.noteHear(LANGUAGES[mine][0]), make).talk, wait);
}

// ---- a paper offer ----
let reading;
// Phone photos are large; 1600 px is plenty to read and quick to send.
async function shrink(file) {
  if (file.type === 'application/pdf') return file;
  const bitmap = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = el('canvas', { width: bitmap.width * k, height: bitmap.height * k }), c = canvas.getContext('2d');
  c.fillStyle = '#fff'; c.fillRect(0, 0, canvas.width, canvas.height); c.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', 0.85));
}
function photo(problem) {
  const title = el('h1', {}, T.photoTitle), lead = el('p', { className: 'lead' }, typeof problem === 'string' ? problem : T.photoLead);
  const pick = (props) => el('input', { type: 'file', hidden: true, onchange: (e) => e.target.files[0] && send(e.target.files[0]), ...props });
  const camera = pick({ accept: 'image/*' }), files = pick({ accept: 'image/*,application/pdf' });
  camera.setAttribute('capture', 'environment');
  const sample = async () => { try { await send(await (await fetch('sample-offer.jpg')).blob(), true); } catch { photo(T.fail.net); } };
  const phone = matchMedia('(pointer: coarse)').matches;
  screen('q', title, photo, title, lead, camera, files,
    el('div', { className: 'big' }, phone && button('cta', () => camera.click(), icon('camera'), T.takePhoto), button(phone ? 'pick' : 'cta', () => files.click(), T.chooseFile)),
    button('sheet', sample, el('img', { src: 'sample-offer.jpg', alt: '', width: 1000, height: 1300 }), el('span', {}, T.trySample)),
    el('p', { className: 'heard' }, T.photoPrivacy));
  if (typeof problem === 'string') live.textContent = problem;
}
async function send(file, isSample = false) {
  let code, data, small;
  try { small = await shrink(file); if (small.size > 4e6) throw 0; } catch { return photo(T.fail['bad-file']); }
  const title = el('h1', {}, T.reading), url = small.type === 'application/pdf' ? null : URL.createObjectURL(small);
  screen('q', title, photo, title, el('div', { className: 'scan' }, url ? el('img', { src: url, alt: '' }) : el('b', {}, 'PDF')));
  live.textContent = T.reading;
  const mine = reading = patient(), body = new FormData();
  body.set('file', small); body.set('lang', lang);
  try {
    const res = await fetch('/api/read', { method: 'POST', body, signal: mine.signal });
    data = await res.json().catch(() => ({}));
    if (!res.ok) code = data.error ?? (res.status === 429 ? 'busy' : 'other');
  } catch { code = 'net'; }
  if (url) URL.revokeObjectURL(url);
  if (mine.signal.aborted && mine.signal.reason !== 'late') return; // the person moved on
  reading = null;
  if (code) return photo(T.fail[code] ?? T.fail.other);
  offer = data.offer; options = data.ask; paper = { fees: data.fees, terms: data.terms }; example = isSample; heard = ''; alsoHeard = []; monthly = null; signs = []; skipped = new Set();
  next();
}

// The next thing worth asking, or the summary when we know enough.
function next() {
  const want = (k) => offer[k] == null && !skipped.has(k);
  if (want('principal')) return ask('principal');
  if (want('months')) return ask('months');
  if (options.rate?.length > 1 && want('rate')) return ask('rate');
  if (offer.emi == null) {
    if (offer.rate == null && want('emi')) return ask('emi');
    if (options.emi?.length && want('emi')) return ask('emi');
    if (want('rate')) return ask('rate');
    if (offer.rate && want('type')) return ask('type');
  }
  if (want('fee')) return ask('fee');
  review();
}

const yearly = (rate) => Math.round(rate * 1200) / 100;

function ask(field) {
  const f = FIELD[field], draw = () => ask(field);
  const title = el('h1', {}, T.q[field]);
  const save = (v) => { offer[field] = v; skipped.delete(field); if (v == null) skipped.add(field); delete options[field]; example = false; if (paper && field === 'fee') paper.fees = {}; next(); };
  if (field === 'type') {
    return screen('q', title, draw, title, el('div', { className: 'big' },
      ['flat', 'reducing'].map((k) => button('pick', () => save(k), T[k][0], el('small', {}, T[k][1]))),
      button('pick', () => save(null), T.unknown)));
  }
  const input = el('input', { inputMode: f.percent ? 'decimal' : 'numeric', autocomplete: 'off', placeholder: '0', ariaLabel: T.q[field] });
  const words = el('p', { className: 'words' });
  const plain = () => /^[\d,.\s₹%]*$/.test(input.value) && !(field === 'fee' && input.value.includes('%'));
  // "1.5 lakh", "50k", "2 years" and "2%" for a fee work too.
  const read = () => { const s = input.value.replace(/[^\d.]/g, ''); return !input.value.trim() ? null : plain() ? (s === '' ? null : Number(s)) : answersFor(field, input.value, offer.principal)[0] ?? NaN; };
  const perMonth = el('div', { className: 'picks' });
  const show = () => {
    const v = read();
    if (f.money && v != null && /^[\d,]+$/.test(input.value)) input.value = v.toLocaleString('en-IN');
    words.textContent = v == null || Number.isNaN(v) ? '' : f.money ? inWords(v) : field === 'months' && v >= 12 && v % 12 === 0 ? duration(v) : f.percent && !plain() ? `${v}%` : '';
    if (f.percent) perMonth.replaceChildren(...(v > 0 && v <= 5 ? [button('pick', () => { monthly = v; put(yearly(v)); }, T.monthly(v, yearly(v)))] : [])); // a small rate is often per month
  };
  const put = (v) => { input.value = v; show(); };
  input.oninput = show;
  if (offer[field] != null) put(offer[field]);

  const picks = el('div', { className: 'picks' });
  const offerPicks = (list) => picks.replaceChildren(...list.map((v) => button('pick', () => put(v), f.money ? rupees(v) : f.percent ? `${v}%` : duration(v))));
  offerPicks(options[field]?.length ? options[field] : f.picks ?? []);
  if (field === 'fee') picks.append(button('pick', () => save(0), T.noFee));

  const label = el('span', {}, T.speak);
  const idle = () => { talk.classList.remove('live'); talk.disabled = false; label.textContent = T.speakAgain; };
  const talk = button('talk', () => record({
    extra: { field, ...(offer.principal && { principal: offer.principal }) },
    onStart() { talk.classList.add('live'); label.textContent = T.speakLive; live.textContent = T.listening; },
    onSend() { talk.classList.remove('live'); talk.disabled = true; label.textContent = T.thinking; },
    onFail(text) { idle(); words.textContent = live.textContent = text; },
    onDone(d) { idle(); if (d.options.length > 1) offerPicks(d.options); put(d.options[0]); if (d.monthly) { monthly = d.monthly; words.textContent = T.monthly(monthly, yearly(monthly)); } live.textContent = `${input.value} ${words.textContent}`; },
  }), icon('mic'), label);

  const go = el('form', { id: 'answer', className: 'foot', noValidate: true, onsubmit(e) {
    e.preventDefault();
    const v = read(), low = field === 'fee' || field === 'rate' ? 0 : 1;
    if (v == null || !(v >= low) || (field === 'months' && (v > 480 || v % 1)) || (field === 'rate' && v > 200) || v > 1e9) {
      words.textContent = live.textContent = v == null ? T.enterNumber : T.oddNumber;
      return input.focus();
    }
    save(v);
  } }, el('button', { className: 'cta' }, T.next), el('div', { className: 'links' }, button('link', () => save(null), field === 'fee' ? T.feeUnknown : T.unknown)));
  input.setAttribute('form', 'answer');
  const sub = options[field]?.length > 1 ? T.two : T.sub[field];
  screen('q', title, draw, title, sub && el('p', { className: 'lead' }, sub),
    el('div', { className: 'entry' }, f.money && el('b', {}, '₹'), input, f.percent && el('b', {}, '%'), field === 'months' && el('b', {}, T.monthsUnit)), words, picks, f.percent && perMonth, talk, go);
}

function shown(k) {
  const v = offer[k];
  if (v == null) return null;
  if (k === 'type') return `${T[v][0]} (${v})`;
  if (k === 'rate') return `${v}%`;
  if (k === 'months') return v >= 12 && v % 12 === 0 ? `${duration(v)} (${T.months(v)})` : T.months(v);
  return rupees(v);
}

function rows() {
  const keys = Object.keys(FIELD).filter((k) => k !== 'type' || (offer.emi == null && offer.rate));
  return el('ul', { className: 'rows' }, keys.map((k) => {
    const v = shown(k), b = button('', () => ask(k), el('span', {}, T.label[k]), el('strong', { className: v ? '' : 'none' }, v ?? (k === 'emi' && offer.rate != null ? T.weWork : T.notTold)));
    b.setAttribute('aria-label', `${T.label[k]}: ${v ?? T.notTold}. ${T.change}`);
    return el('li', {}, b);
  }));
}

function review() {
  const title = el('h1', {}, paper && !heard ? T.paperTitle : T.reviewTitle);
  const left = alsoHeard.filter((n) => !Object.values(offer).includes(n));
  screen('q', title, review, title,
    el('p', { className: 'lead' }, example ? T.exampleLead : T.reviewLead), rows(),
    paper && Object.keys(paper.fees).length > 0 && el('p', { className: 'heard' }, T.paperFees(Object.entries(paper.fees).map(([k, v]) => `${T[k]} ${rupees(v)}`).join(', '))),
    left.length > 0 && el('p', { className: 'heard' }, T.alsoHeard(left.map(rupees).join(', '))),
    offer.rate != null && offer.rate === yearly(monthly) && el('p', { className: 'heard' }, T.monthly(monthly, offer.rate)),
    heard && el('p', { className: 'heard' }, T.youSaid(heard)),
    el('div', { className: 'foot' }, button('cta', result, T.see)));
}

// Not enough, or the numbers fight each other: say exactly what is wrong.
function stuck(r) {
  const draw = () => stuck(r), { principal, months, emi, rate } = offer;
  const [head, body] = r.need ? [T.needTitle, T.needBody(T.askAgent[r.need[0]])]
    : r.error === 'mismatch' ? [T.clashTitle, T.clashBody(rate, rupees(principal), months, rupees(r.expectedEmi), rupees(emi))]
    : r.error === 'too-little' ? [T.shortTitle, T.shortBody(rupees(emi), months, rupees(emi * months), rupees(principal))]
    : [T.wrongTitle, r.error === 'fee' ? T.wrongFee : T.wrongBody];
  const title = el('h1', {}, head);
  screen('q', title, draw, title, el('p', { className: 'lead' }, body), rows(), el('div', { className: 'foot' }, button('cta', result, T.again)));
}

// ---- the tools behind the result, one short screen each ----
function toolScreen(draw, title, ...kids) {
  const h = el('h1', {}, title);
  screen('result-tool', h, draw, el('p', { className: 'round' }, [example && T.isExample, rupees(offer.principal), T.months(offer.months), `${T.realRate} ${calculate(offer).realRate.toFixed(1)}%`].filter(Boolean).map((t) => el('span', {}, t))), h, ...kids);
}

// "16% can be cheaper than 12%", worked out on this person's own loan.
function comparison() {
  const r = calculate(offer), higher = cheaperAtHigherRate(offer, r);
  const line = (cls, name, extra) => el('li', { className: cls },
    el('span', {}, name), el('strong', {}, T.more(rupees(extra))), el('i', { style: `width:${(extra / r.extra) * 100}%`, ariaHidden: 'true' }));
  toolScreen(comparison, T.cheaper(higher.rate, offer.rate), el('section', { className: 'compare' },
    el('ul', {}, line('yours', `${T.thisLoan}, ${offer.rate}%${offer.type ? ` ${offer.type}` : ''}`, r.extra), line('', `${higher.rate}% reducing`, higher.extra)),
    el('p', {}, T.why), el('p', { className: 'heard' }, T.fair)));
}

// "Can it wait?": slide to save first, and watch the extra cost fall to nothing.
function canWait() {
  const r = calculate(offer), most = Math.min(saveFirst(offer, 0).most, 36);
  const time = el('output', {}), cost = el('strong', {}), keep = el('p', { className: 'sum' }), split = el('p', { className: 'heard' }), hear = el('div', {});
  const input = el('input', { type: 'range', ariaLabel: T.saveFor, min: 0, max: most, step: 1, value: Math.min(3, most), oninput: () => draw(), onchange: () => voice() });
  const draw = () => {
    const n = +input.value, s = saveFirst(offer, n);
    time.textContent = n ? T.months(n) : T.saveNow; input.setAttribute('aria-valuetext', time.textContent);
    cost.textContent = rupees(s.extra); keep.textContent = T.saveKeep(rupees(s.keep)); keep.classList.toggle('off', s.keep < 1);
    split.textContent = s.loan < 1 ? T.saveAll(T.months(n), T.months(offer.months)) : T.saveSplit(rupees(s.own), rupees(s.loan)); split.classList.toggle('off', !n);
  };
  const day = firstOfNext().toLocaleDateString(`${LANGUAGES[lang][1]}-IN-u-nu-latn`, { day: 'numeric', month: 'long' });
  const remind = () => {
    const file = reminders({ title: T.remindTitle(rupees(r.emi)), notes: `${split.textContent} ${keep.textContent}\n${location.origin}`, months: +input.value });
    el('a', { href: URL.createObjectURL(new Blob([file], { type: 'text/calendar' })), download: 'asli-rate.ics' }).click();
    how.textContent = live.textContent = T.remindHow(T.months(+input.value));
  };
  const how = el('p', { className: 'heard' });
  const voice = () => { stopVoice?.(); how.textContent = ''; hear.replaceChildren(...(+input.value ? [el('div', { className: 'ways' }, speaker(T.listen, say({ offer, months: +input.value })).talk, button('talk hear', remind, icon('wait'), el('span', {}, T.remind(day)))), how] : [])); };
  draw();
  toolScreen(canWait, T.saveTitle, el('section', { className: 'save' }, el('p', { className: 'lead' }, T.saveLead(rupees(r.emi))),
    el('div', { className: 'lab' }, el('label', {}, el('span', {}, T.saveFor), time, input), el('p', { ariaLive: 'polite' }, T.cost, cost)),
    keep, split, hear, el('p', { className: 'heard' }, T.saveNote)));
  voice();
}

function questions() {
  const r = calculate(offer), asks = T.asks.map((t, i) => [t, { ask: i }]);
  if (offer.rate != null && r.realRate - offer.rate >= 0.1) asks.unshift([T.challenge(offer.rate, r.realRate.toFixed(1)), { ask: 'challenge', offer }]);
  toolScreen(questions, T.before, el('p', { className: 'hint' }, icon('sound'), T.letPhoneAsk),
    el('ul', { className: 'asks' }, asks.map(([t, body]) => el('li', {}, el('span', {}, `“${t}”`), speaker(T.letPhoneAsk, say(body), { className: 'ask', small: true }).talk))),
    button('cta', inWriting, T.writeGo));
}

const printedTerms = () => Object.entries(paper?.terms ?? {}).filter(([, v]) => v);
function finePrint() {
  toolScreen(finePrint, T.termsTitle, el('ul', { className: 'asks' }, printedTerms().map(([k, v]) => el('li', {}, el('span', {}, el('strong', {}, `${T[k]}: `), v)))));
}

function rights() {
  toolScreen(rights, T.rightsTitle, el('section', { className: 'rights' }, rightsFor(offer, signs, paper).map((k) => el('details', {}, el('summary', {}, T.rights[k][0]),
    el('p', {}, T.rights[k][1]), el('a', { href: LINK[k], target: '_blank', rel: 'noopener' }, T.readRule))), el('p', { className: 'heard' }, T.rightsNote)));
}

// Two real offers side by side.
function versus(r) {
  const most = Math.max(r.extra, other.r.extra, 1), low = r.realRate < other.r.realRate ? r : other.r;
  const line = (name, x) => el('li', { className: x === low ? '' : 'yours' }, el('span', {}, `${name}, ${x.realRate.toFixed(1)}%`),
    el('strong', {}, T.more(rupees(x.extra))), el('i', { style: `width:${(x.extra / most) * 100}%`, ariaHidden: 'true' }), x === low && el('em', {}, T.lowerRate));
  return el('section', { className: 'compare' }, el('h2', {}, T.twoOffers), el('ul', {}, line(T.firstOffer, other.r), line(T.secondOffer, r)));
}

// The link carries the numbers after "#", which browsers never send to a server.
const KEYS = ['principal', 'months', 'emi', 'rate', 'type', 'fee'];
async function share(r, label) {
  const url = `${location.origin}/#o=${KEYS.map((k) => offer[k] ?? '').join('_')}`, text = T.shareText(r.realRate.toFixed(1), rupees(r.extra));
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) return await navigator.share({ text, url });
    await navigator.clipboard.writeText(`${text} ${url}`); label.textContent = live.textContent = T.copied;
  } catch (e) { if (e.name !== 'AbortError') open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, '_blank', 'noopener'); } // AbortError: they closed the share sheet
}
function sharedOffer() {
  const parts = /^#o=([\w.]+)$/.exec(location.hash)?.[1].split('_');
  if (!parts) return null;
  history.replaceState(null, '', '/');
  const o = Object.fromEntries(KEYS.map((k, i) => [k, !parts[i] ? null : k === 'type' ? (['flat', 'reducing'].includes(parts[i]) ? parts[i] : null) : Number(parts[i])]));
  return calculate(o).realRate == null ? null : o;
}

function result() {
  const r = calculate(offer);
  if (r.need || r.error) return stuck(r);
  const real = r.realRate.toFixed(1), told = offer.rate, worse = told == null || r.realRate - told >= 0.1;
  const first = seen !== JSON.stringify(offer); // coming back from a tool, stay quiet and keep the place
  const canvas = el('canvas', { ariaHidden: 'true' }), number = el('span', { className: 'rate' }, `${real}%`);
  const title = el('h1', { className: 'sr' }, `${T.realRate} ${real}%`);
  const spoken = speaker(T.listen, say({ offer })), portion = offer.principal / (offer.principal + r.extra);
  const stop = [...(told === 0 && r.extra >= 1 ? ['free'] : []), ...signs];
  const higher = cheaperAtHigherRate(offer, r), terms = printedTerms(), sent = el('span', {}, T.share);
  const row = (name, head, line, draw) => tool(name, head, line, () => { menuY = scrollY; draw(); });
  const early = saveFirst(offer, 3), ask = worthAsking(offer, paper?.fees ?? {})[0];
  screen('result', title, result,
    el('section', { className: 'reveal' }, canvas, title, (shared || example) && el('p', { className: 'told' }, shared ? T.shared : T.isExample),
      told != null && el('p', { className: 'told' }, `${T.told} `, worse ? el('s', {}, `${told}%`) : `${told}%`),
      el('p', { className: 'real' }, worse ? T.realRate : T.rateHonest, number),
      el('p', { className: 'extra' }, r.extra < 1 ? T.noExtra : T.extra(rupees(r.extra))),
      el('div', { className: 'ways' }, spoken.talk, button('talk hear', () => share(r, sent), icon('share'), sent)),
      el('div', { className: 'bar', ariaHidden: 'true' }, el('i', { style: `flex:${portion}` }), r.extra >= 1 && el('i', { style: `flex:${1 - portion}` })),
      el('div', { className: 'key' }, el('span', {}, `${T.loan} ${rupees(offer.principal)}`), el('span', {}, `${T.cost} ${rupees(r.extra)}`)),
      el('p', { className: 'heard' }, T.instalment(rupees(r.emi), offer.months)),
      offer.fee == null && el('p', { className: 'note' }, T.feeWarn),
      other && versus(r)),
    el('div', { className: 'before' }, noteDub(),
      stop.length > 0 && el('section', { className: 'stop' }, el('h2', {}, T.signsTitle), el('ul', {}, stop.map((k) => el('li', {}, el('strong', {}, T.signs[k][0]), T.signs[k][1])))),
      tools(T.groups.save, r.extra >= 1 && early.most > 1 && row('wait', T.saveTitle, early.most > 3 && early.keep >= 1 ? T.waitKeeps(T.months(3), rupees(early.keep)) : T.line.wait, canWait),
        row('what', T.whatTitle, ask ? T.askSaves(rupees(ask.saves)) : T.line.what, whatIfs),
        higher && row('bars', T.whyTitle, T.cheaper(higher.rate, told), comparison)),
      tools(T.groups.sign, row('asks', T.asksTitle, T.line.asks, questions), row('write', T.writeGo, T.line.write, inWriting),
        terms.length > 0 && row('camera', T.termsTitle, terms.map(([k]) => T[k]).join(', '), finePrint), row('rights', T.rightsTitle, T.line.rights, rights)),
      el('div', { className: 'links' }, button('link', () => { other = other ? null : { r }; example = false; home(); }, other ? T.another : T.compareOffer), button('link', review, T.edit), !other && button('link', home, T.another)),
      el('p', { className: 'fine' }, `${T.noAdvice} ${T.method}`)));
  shared = false; seen = JSON.stringify(offer);
  rosette(canvas, '#ffb81c');
  if (!first) return scrollTo(0, menuY);
  if (heard) spoken.play(); // asked aloud, answered aloud
  if (worse) countUp(number, told ?? 0, r.realRate);
}

// "What if…?": the common ones are worked out right here. Anything else, spoken or typed, goes to the agent, which only names the values that change.
function whatIfs() {
  const insurance = paper?.fees?.insurance, fees = { ...paper?.fees };
  const answer = el('div', { className: 'answers', role: 'status' }), problem = el('p', { className: 'words' }), label = el('span', {}, T.whatTalk);
  const card = (question, change, aloud = false) => {
    const x = whatIf(offer, fees, change);
    if (x.error) return el('p', { className: 'note' }, question && el('strong', {}, `“${question}” `), x.error === 'insurance' ? T.whatNoIns : T.whatCant);
    const less = x.r.extra <= x.was.extra, now = x.r.realRate.toFixed(1), was = x.was.realRate.toFixed(1), number = el('strong', { className: 'was' }, `${now}%`);
    const spoken = speaker(T.listen, say({ offer: x.offer, was: offer }));
    const line = (name, a, b) => a !== b && el('li', {}, el('span', {}, name), el('span', {}, el('s', {}, a), ' ', el('strong', {}, b)));
    const node = el('div', { className: 'note' }, question && el('p', {}, `“${question}”`),
      el('p', { className: 'shift' }, el('span', {}, el('span', { className: 'sr' }, T.realRate), el('s', {}, `${was}%`)), number),
      el('p', { className: 'sum' }, (less ? T.whatLess : T.whatMore)(rupees(Math.abs(x.r.extra - x.was.extra)))),
      x.r.realRate < x.was.realRate && !less && el('p', { className: 'trap' }, T.whatTrap),
      el('ul', {}, line(T.label.principal, rupees(offer.principal), rupees(x.offer.principal)), line(T.label.months, T.months(offer.months), T.months(x.offer.months)),
        line(T.label.emi, rupees(x.was.emi), rupees(x.r.emi)), line(T.label.fee, rupees(offer.fee ?? 0), rupees(x.offer.fee ?? 0))),
      x.kept && el('p', { className: 'heard' }, T.whatKept),
      spoken.talk);
    requestAnimationFrame(() => countUp(number, x.was.realRate, x.r.realRate)); // it counts only once it is on the page
    if (aloud) spoken.play(); // asked aloud, answered aloud
    return node;
  };
  const show = (...cards) => { problem.textContent = ''; answer.replaceChildren(...cards); };
  const half = offer.months > 12 ? 12 : offer.months > 6 ? 6 : 12;
  const common = worthAsking(offer, fees).map(({ ask, change }) => [T.whatAsk[ask], change]);
  if (half !== offer.months) common.push([T.whatAsk.months(T.months(half)), { months: half }]);
  const idle = () => { talk.classList.remove('live'); talk.disabled = go.disabled = false; label.textContent = T.whatTalk; };
  const wait = () => { talk.classList.remove('live'); talk.disabled = go.disabled = true; label.textContent = T.thinking; problem.textContent = ''; };
  const failed = (text) => { idle(); problem.textContent = live.textContent = text; };
  const done = (d, aloud = true) => { idle(); show(...(d.changes.length ? d.changes.map((c, i) => card(i ? '' : d.heard, c, aloud && !i)) : [el('p', { className: 'note' }, el('strong', {}, `“${d.heard}” `), T.whatNone)])); };
  const extra = { offer: JSON.stringify({ ...offer, insurance: insurance ?? null }) };
  const talk = button('talk', () => { problem.textContent = ''; record({ to: 'ask', extra, onSend: wait, onFail: failed, onDone: done,
    onStart() { talk.classList.add('live'); label.textContent = T.speakLive; live.textContent = T.listening; } }); }, icon('mic'), label);
  const words = el('input', { type: 'text', maxLength: 300, placeholder: T.whatEg, ariaLabel: T.whatEg }), go = el('button', { className: 'pick' }, T.whatGo);
  const typed = el('form', { className: 'typed', async onsubmit(e) {
    e.preventDefault();
    const text = words.value.trim();
    if (!text) return words.focus();
    wait();
    const body = new FormData();
    for (const [k, v] of Object.entries({ text, lang, ...extra })) body.set(k, v);
    try {
      const res = await fetch('/api/ask', { method: 'POST', body, signal: patience() }), data = await res.json().catch(() => ({}));
      if (res.ok) done(data, false); else failed(T.fail[data.error ?? (res.status === 429 ? 'busy' : 'other')] ?? T.fail.other);
    } catch { failed(T.fail.net); }
  } }, words, go);
  toolScreen(whatIfs, T.whatTitle, el('section', { className: 'what' }, el('p', { className: 'lead' }, T.whatLead),
    el('div', { className: 'picks' }, common.map(([question, change]) => button('pick', () => show(card(question, change)), question))),
    talk, typed, problem, answer));
}

// What was said, as a message to the agent. The person edits it and sends it themselves.
function inWriting() {
  const r = calculate(offer), title = el('h1', {}, T.writeTitle);
  const said = Object.keys(FIELD).filter((k) => offer[k] != null).map((k) => `- ${T.label[k]}: ${shown(k)}`);
  const text = el('textarea', { rows: 12, ariaLabel: T.writeTitle, value: [T.msgOpen, ...said, '', T.msgRate(r.realRate.toFixed(1)), T.msgAsk].join('\n') });
  const label = el('span', {}, T.writeAdd), problem = el('p', { className: 'words' }), copy = el('span', {}, T.writeCopy);
  const idle = () => { talk.classList.remove('live'); talk.disabled = false; label.textContent = T.writeAdd; };
  const talk = button('talk', () => { problem.textContent = ''; record({
    to: 'promise',
    onStart() { talk.classList.add('live'); label.textContent = T.speakLive; live.textContent = T.listening; },
    onSend() { talk.classList.remove('live'); talk.disabled = true; label.textContent = T.thinking; },
    onFail(t) { idle(); problem.textContent = live.textContent = t; },
    onDone(d) { idle(); text.value += `\n\n${T.msgAlso} ${d.text}`; text.scrollTop = text.scrollHeight; live.textContent = d.text; },
  }); }, icon('mic'), label);
  screen('q', title, inWriting, title, el('p', { className: 'lead' }, T.writeLead), text, talk, problem,
    el('div', { className: 'foot' }, button('cta', () => open(`https://wa.me/?text=${encodeURIComponent(text.value)}`, '_blank', 'noopener'), T.writeSend),
      el('div', { className: 'links' }, button('link', async () => { try { await navigator.clipboard.writeText(text.value); copy.textContent = live.textContent = T.copied; } catch { text.select(); } }, copy)),
      el('p', { className: 'fine' }, T.writeNote)));
}

let shared = false;
function start() {
  const o = sharedOffer();
  home();
  if (o) { offer = o; shared = true; result(); }
}
addEventListener('hashchange', start);
fetch('/api/call').then((r) => r.json()).then((d) => { canCall = d.on; document.getElementById('callgo')?.toggleAttribute('hidden', !canCall); }).catch(() => {});
useLanguage(lang).catch(() => { lang = 'en'; T = TEXT.en; }).then(start);
