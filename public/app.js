import { calculate, cheaperAtHigherRate } from './loan.js';
import { LANGUAGES, TEXT } from './strings.js';

const app = document.getElementById('app'), back = document.getElementById('back'), live = document.getElementById('live'), langs = document.getElementById('langs');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

let lang = 'hi', T = TEXT.hi;
try { const saved = localStorage.getItem('lang'); if (Object.hasOwn(TEXT, saved)) { lang = saved; T = TEXT[lang]; } } catch { /* storage blocked: stay in Hindi */ }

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
  done: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
};

let offer, skipped, options, heard, alsoHeard, example, trail;
function reset() {
  offer = { principal: null, months: null, emi: null, rate: null, type: null, fee: null };
  skipped = new Set(); options = {}; heard = ''; alsoHeard = []; example = false; trail = [];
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
  document.title = document.querySelector('.mark').textContent = T.name;
  back.setAttribute('aria-label', T.back);
  langs.setAttribute('aria-label', T.language);
  for (const b of langs.children) b.setAttribute('aria-pressed', b.dataset.lang === lang);
}
for (const [code, [name, tag]] of Object.entries(LANGUAGES)) {
  const b = button('', () => {
    lang = code; T = TEXT[code];
    try { localStorage.setItem('lang', code); } catch { /* not remembered, still works */ }
    trail.at(-1)();
    b.focus({ preventScroll: true });
  }, name);
  b.dataset.lang = code; b.lang = tag;
  langs.append(b);
}

function screen(name, title, draw, ...kids) {
  cancelRecording(); stopVoice?.();
  if (trail.at(-1) !== draw) trail.push(draw);
  document.body.className = name === 'result' ? 'dark' : '';
  document.querySelector('meta[name=theme-color]').content = name === 'result' ? '#1d1038' : '#ffb81c';
  app.className = name;
  app.replaceChildren(...kids.filter(Boolean));
  back.hidden = trail.length < 2;
  live.textContent = '';
  labels();
  scrollTo(0, 0);
  if (trail.length > 1) { title.tabIndex = -1; title.focus({ preventScroll: true }); }
}
back.onclick = () => { trail.pop(); trail.pop()(); };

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
async function record({ onStart, onLevel, onSend, onFail, onDone, field }) {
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
    if (field) body.set('field', field);
    let data, code;
    try {
      const res = await fetch('/api/check', { method: 'POST', body });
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

// ---- spoken answer ----
let stopVoice;
function voice() {
  const label = el('span', {}, T.listen), said = JSON.stringify({ lang, offer });
  let player, busy = false;
  const show = (text, on) => { label.textContent = text; talk.classList.toggle('live', on); };
  const play = async () => {
    if (busy) return;
    if (player && !player.paused) { player.pause(); return; }
    busy = true;
    let gone = false;
    stopVoice = () => { gone = true; player?.pause(); if (player) URL.revokeObjectURL(player.src); stopVoice = null; };
    try {
      if (!player) {
        show(T.preparing, false);
        const res = await fetch('/api/speak', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: said });
        if (!res.ok) throw new Error((await res.json()).error);
        const audio = new Audio(URL.createObjectURL(await res.blob()));
        if (gone) return URL.revokeObjectURL(audio.src);
        player = audio;
        player.onpause = player.onended = () => { player.currentTime = 0; show(T.listen, false); };
      }
      await player.play();
      show(T.stop, true);
    } catch (e) {
      // Some phones block sound that starts by itself; the clip is ready, so one tap plays it.
      show(e.name === 'NotAllowedError' ? T.listen : T.noVoice, false);
    } finally { busy = false; }
  };
  const talk = button('talk hear', play, icon('sound'), label);
  return { talk, play };
}

// ---- screens ----
function home() {
  reset();
  const title = el('h1', {}, T.homeTitle), lead = el('p', { className: 'lead' }, T.homeLead);
  const canvas = el('canvas', {}), middle = el('span', {}, icon('mic'));
  const note = el('p', { className: 'micnote' }, T.tap), eg = el('p', { className: 'eg' }, T.example);
  const mic = button('mic idle', () => record({
    onStart() {
      mic.className = 'mic'; middle.replaceChildren(icon('done')); mic.setAttribute('aria-label', T.done);
      title.textContent = live.textContent = T.listening; lead.textContent = T.sayWhat; note.textContent = T.finish;
      say.hidden = false; links.style = eg.style = 'visibility:hidden'; // keep the mic where the finger is
    },
    onLevel: (v) => rosette(canvas, '#1d1038', v),
    onSend() {
      mic.className = 'mic busy'; mic.disabled = true; rosette(canvas, '#1d1038');
      title.textContent = live.textContent = T.thinking; lead.textContent = note.textContent = ''; say.hidden = true;
    },
    onFail(text) { home(); document.querySelector('.lead').textContent = live.textContent = text; },
    onDone(d) { offer = d.offer; options = d.ask; heard = d.transcript; alsoHeard = d.alsoHeard; next(); },
  }), canvas, middle);
  mic.setAttribute('aria-label', T.micLabel);
  const say = el('ul', { className: 'say', hidden: true }, T.say.map((t) => el('li', {}, t)));
  const links = el('div', { className: 'links' },
    button('link', () => next(), T.type),
    button('link', () => { example = true; heard = ''; Object.assign(offer, { principal: 1e5, months: 24, rate: 12, type: 'flat', fee: 2500 }); review(); }, T.showExample));
  screen('home', title, home, el('div', { className: 'intro' }, title, lead, say), el('div', { className: 'stage' }, mic, note, eg), links);
  rosette(canvas, '#b46a00');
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

function ask(field) {
  const f = FIELD[field], draw = () => ask(field);
  const title = el('h1', {}, T.q[field]);
  const save = (v) => { offer[field] = v; skipped.delete(field); if (v == null) skipped.add(field); delete options[field]; example = false; next(); };
  if (field === 'type') {
    return screen('q', title, draw, title, el('div', { className: 'big' },
      ['flat', 'reducing'].map((k) => button('pick', () => save(k), T[k][0], el('small', {}, T[k][1]))),
      button('pick', () => save(null), T.unknown)));
  }
  const input = el('input', { inputMode: f.percent ? 'decimal' : 'numeric', autocomplete: 'off', placeholder: '0', ariaLabel: T.q[field] });
  const words = el('p', { className: 'words' });
  const read = () => { const s = input.value.replace(/[^\d.]/g, ''); return s === '' ? null : Number(s); };
  const show = () => {
    const v = read();
    if (f.money && v != null) input.value = v.toLocaleString('en-IN');
    words.textContent = v == null || Number.isNaN(v) ? '' : f.money ? inWords(v) : field === 'months' && v >= 12 && v % 12 === 0 ? duration(v) : '';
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
    field,
    onStart() { talk.classList.add('live'); label.textContent = T.speakLive; live.textContent = T.listening; },
    onSend() { talk.classList.remove('live'); talk.disabled = true; label.textContent = T.thinking; },
    onFail(text) { idle(); words.textContent = live.textContent = text; },
    onDone(d) { idle(); if (d.options.length > 1) offerPicks(d.options); put(d.options[0]); live.textContent = input.value; },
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
    el('div', { className: 'entry' }, f.money && el('b', {}, '₹'), input, f.percent && el('b', {}, '%'), field === 'months' && el('b', {}, T.monthsUnit)), words, picks, talk, go);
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
  const title = el('h1', {}, example ? T.exampleTitle : T.reviewTitle);
  const left = alsoHeard.filter((n) => !Object.values(offer).includes(n));
  screen('q', title, review, title,
    el('p', { className: 'lead' }, example ? T.exampleLead : T.reviewLead), rows(),
    left.length > 0 && el('p', { className: 'heard' }, T.alsoHeard(left.map(rupees).join(', '))),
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

// "16% can be cheaper than 12%", worked out on this person's own loan.
function comparison(r) {
  const other = cheaperAtHigherRate(offer, r);
  if (!other) return null;
  const line = (cls, name, extra) => el('li', { className: cls },
    el('span', {}, name), el('strong', {}, T.more(rupees(extra))), el('i', { style: `width:${(extra / r.extra) * 100}%`, ariaHidden: 'true' }));
  return el('section', { className: 'compare' },
    el('h2', {}, T.cheaper(other.rate, offer.rate)),
    el('ul', {}, line('yours', `${T.thisLoan}, ${offer.rate}%${offer.type ? ` ${offer.type}` : ''}`, r.extra), line('', `${other.rate}% reducing`, other.extra)),
    el('p', {}, T.why), el('p', { className: 'heard' }, T.fair));
}

function result() {
  const r = calculate(offer);
  if (r.need || r.error) return stuck(r);
  const real = r.realRate.toFixed(1), told = offer.rate, worse = told == null || r.realRate - told >= 0.1;
  const canvas = el('canvas', { ariaHidden: 'true' }), number = el('span', { className: 'rate' }, `${real}%`);
  const title = el('h1', { className: 'sr' }, `${T.realRate} ${real}%`);
  const spoken = voice();
  const share = offer.principal / (offer.principal + r.extra);
  screen('result', title, result,
    el('section', { className: 'reveal' }, canvas, title,
      told != null && el('p', { className: 'told' }, `${T.told} `, worse ? el('s', {}, `${told}%`) : `${told}%`),
      el('p', { className: 'real' }, worse ? T.realRate : T.rateHonest, number),
      el('p', { className: 'extra' }, r.extra < 1 ? T.noExtra : T.extra(rupees(r.extra))),
      spoken.talk,
      el('div', { className: 'bar', ariaHidden: 'true' }, el('i', { style: `flex:${share}` }), r.extra >= 1 && el('i', { style: `flex:${1 - share}` })),
      el('div', { className: 'key' }, el('span', {}, `${T.loan} ${rupees(offer.principal)}`), el('span', {}, `${T.cost} ${rupees(r.extra)}`)),
      el('p', { className: 'heard' }, T.instalment(rupees(r.emi), offer.months)),
      offer.fee == null && el('p', { className: 'note' }, T.feeWarn)),
    comparison(r),
    el('section', { className: 'before' },
      el('h2', {}, T.before), el('ul', { className: 'asks' }, T.asks.map((t) => el('li', {}, `“${t}”`))),
      button('cta', home, T.another),
      el('div', { className: 'links' }, button('link', review, T.edit)),
      el('p', { className: 'fine' }, `${example ? `${T.isExample} ` : ''}${T.noAdvice}`)));
  rosette(canvas, '#ffb81c');
  if (heard) spoken.play(); // asked aloud, answered aloud
  if (still || !worse) return;
  const from = told ?? 0, t0 = performance.now();
  (function step(t) {
    const k = Math.min(1, Math.max(0, (t - t0 - 350) / 1100));
    number.textContent = (from + (r.realRate - from) * (1 - (1 - k) ** 3)).toFixed(1) + '%';
    if (k < 1 && number.isConnected) requestAnimationFrame(step);
  })(t0);
}

home();
