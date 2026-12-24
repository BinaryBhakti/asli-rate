import { calculate, cheaperAtHigherRate } from './loan.js';

const app = document.getElementById('app'), back = document.getElementById('back'), live = document.getElementById('live');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

const rupees = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
const inWords = (n) => {
  for (const [size, name] of [[1e7, 'करोड़'], [1e5, 'लाख'], [1e3, 'हज़ार']]) if (n >= size) return `${+(n / size).toFixed(5)} ${name} रुपये`;
  return n ? `${n} रुपये` : '';
};
const duration = (n) => (n % 12 ? `${n} महीने` : `${n / 12} साल`);

const FIELD = {
  principal: { label: 'लोन की रकम', q: 'लोन कितने का है?', sub: 'या जो सामान ले रहे हैं, उसकी कीमत।', money: true, askAgent: 'मुझे हाथ में कुल कितना पैसा मिलेगा?' },
  months: { label: 'कितने समय में', q: 'कितने महीने किस्त देनी है?', unit: 'महीने', picks: [6, 12, 24, 36], askAgent: 'कुल कितनी किस्तें देनी हैं?' },
  emi: { label: 'हर महीने की किस्त', q: 'हर महीने कितनी किस्त देनी है?', sub: 'नहीं पता तो भी चलेगा, हम ब्याज से निकाल लेंगे।', money: true },
  rate: { label: 'बताया गया ब्याज', q: 'एजेंट ने कितना ब्याज बताया?', unit: '%', sub: 'साल का ब्याज।', askAgent: 'हर महीने की किस्त कितनी होगी?' },
  type: { label: 'ब्याज का तरीका', q: 'ब्याज किस पर लगेगा?', askAgent: 'ब्याज flat है या reducing?' },
  fee: { label: 'फीस और चार्ज', q: 'कोई फीस या चार्ज भी है?', sub: 'प्रोसेसिंग फीस, फाइल चार्ज, बीमा: सब जोड़कर।', money: true },
};
const TYPES = { flat: 'पूरी रकम पर (flat)', reducing: 'बची हुई रकम पर (reducing)' };
const FAIL = {
  unclear: 'ठीक से सुनाई नहीं दिया। फ़ोन पास रखकर फिर बोलिए।',
  busy: 'अभी बहुत लोग पूछ रहे हैं। एक मिनट बाद फिर बोलिए।',
  'too-long': 'बात लंबी हो गई। थोड़ा छोटा बोलिए।',
  mic: 'माइक बंद है। ब्राउज़र में माइक की इजाज़त दीजिए, या लिखकर बताइए।',
  net: 'इंटरनेट नहीं चल रहा। फिर कोशिश कीजिए।',
};
const failText = (code) => FAIL[code] ?? 'अभी कुछ गड़बड़ है। थोड़ी देर बाद फिर कोशिश कीजिए।';

const ICON = {
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>',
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

function screen(name, title, draw, ...kids) {
  cancelRecording();
  if (trail.at(-1) !== draw) trail.push(draw);
  document.body.className = name === 'result' ? 'dark' : '';
  document.querySelector('meta[name=theme-color]').content = name === 'result' ? '#1d1038' : '#ffb81c';
  app.className = name;
  app.replaceChildren(...kids.filter(Boolean));
  back.hidden = trail.length < 2;
  live.textContent = '';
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
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { return onFail(FAIL.mic); }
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
      data = await res.json();
      if (!res.ok) code = data.error;
    } catch { code = 'net'; }
    if (recorder !== mine) return; // the person moved on
    recorder = null;
    if (code) onFail(failText(code)); else onDone(data);
  };
  mine.start();
  onStart();
}

// ---- screens ----
function home() {
  reset();
  const title = el('h1', {}, 'एजेंट ने जो बोला, वो असली रेट है?');
  const lead = el('p', { className: 'lead' }, 'लोन या EMI के बारे में अपनी बोली में बताइए। जो छूट जाएगा, हम पूछ लेंगे।');
  const canvas = el('canvas', {}), middle = el('span', {}, icon('mic'));
  const note = el('p', { className: 'micnote' }, 'दबाकर बताइए');
  const eg = el('p', { className: 'eg' }, 'जैसे: “फ़ोन 18\u00a0हज़ार का है, 3\u00a0हज़ार\u00a0महीना, 6\u00a0महीने\u00a0तक।”');
  const mic = button('mic idle', () => record({
    onStart() {
      mic.className = 'mic'; middle.replaceChildren(icon('done')); mic.setAttribute('aria-label', 'हो गया');
      title.textContent = 'सुन रहे हैं…'; lead.textContent = 'जितना याद है, उतना बताइए:';
      say.hidden = false; links.style = eg.style = 'visibility:hidden'; // keep the mic where the finger is
      note.textContent = 'बोल लिया? दबाइए'; live.textContent = 'सुन रहे हैं';
    },
    onLevel: (v) => rosette(canvas, '#1d1038', v),
    onSend() {
      mic.className = 'mic busy'; mic.disabled = true; rosette(canvas, '#1d1038');
      title.textContent = 'समझ रहे हैं…'; lead.textContent = ''; say.hidden = true; note.textContent = ''; live.textContent = 'समझ रहे हैं';
    },
    onFail(text) { home(); document.querySelector('.lead').textContent = text; live.textContent = text; },
    onDone(d) { offer = d.offer; options = d.ask; heard = d.transcript; alsoHeard = d.alsoHeard; next(); },
  }), canvas, middle);
  mic.setAttribute('aria-label', 'दबाकर लोन के बारे में बताइए');
  const say = el('ul', { className: 'say', hidden: true }, ['लोन कितने का', 'किस्त या ब्याज', 'कितने महीने', 'फीस या चार्ज'].map((t) => el('li', {}, t)));
  const links = el('div', { className: 'links' },
    button('link', () => next(), 'लिखकर बताइए'),
    button('link', () => { example = true; heard = ''; Object.assign(offer, { principal: 1e5, months: 24, rate: 12, type: 'flat', fee: 2500 }); review(); }, 'एक उदाहरण देखिए'));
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
  const title = el('h1', {}, f.q);
  const save = (v) => { offer[field] = v; skipped.delete(field); if (v == null) skipped.add(field); delete options[field]; example = false; next(); };
  if (field === 'type') {
    return screen('q', title, draw, title, el('div', { className: 'big' },
      button('pick', () => save('flat'), 'पूरी रकम पर', el('small', {}, 'आख़िर तक पूरे लोन पर ब्याज। एजेंट इसे “flat” कहते हैं।')),
      button('pick', () => save('reducing'), 'बची हुई रकम पर', el('small', {}, 'जितना चुकाया, उतना ब्याज कम। इसे “reducing” कहते हैं।')),
      button('pick', () => save(null), 'नहीं पता')));
  }
  const input = el('input', { inputMode: f.unit === '%' ? 'decimal' : 'numeric', autocomplete: 'off', placeholder: '0', ariaLabel: f.q });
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

  const doubled = options[field]?.length > 1;
  const picks = el('div', { className: 'picks' });
  const offerPicks = (list) => picks.replaceChildren(...list.map((v) => button('pick', () => put(v), f.money ? rupees(v) : f.unit === '%' ? `${v}%` : duration(v))));
  offerPicks(options[field]?.length ? options[field] : f.picks ?? []);
  if (field === 'fee') picks.append(button('pick', () => save(0), 'कोई फीस नहीं'));

  const label = el('span', {}, 'बोलकर बताइए');
  const talk = button('talk', () => record({
    field,
    onStart() { talk.classList.add('live'); label.textContent = 'सुन रहे हैं, बोलकर दबाइए'; live.textContent = 'सुन रहे हैं'; },
    onSend() { talk.classList.remove('live'); talk.disabled = true; label.textContent = 'समझ रहे हैं…'; },
    onFail(text) { talk.classList.remove('live'); talk.disabled = false; label.textContent = 'फिर से बोलिए'; words.textContent = live.textContent = text; },
    onDone(d) { talk.disabled = false; label.textContent = 'फिर से बोलिए'; if (d.options.length > 1) offerPicks(d.options); put(d.options[0]); live.textContent = input.value; },
  }), icon('mic'), label);

  const go = el('form', { className: 'foot', noValidate: true, onsubmit(e) {
    e.preventDefault();
    const v = read(), low = field === 'fee' || field === 'rate' ? 0 : 1;
    if (v == null || !(v >= low) || (field === 'months' && (v > 480 || v % 1)) || (field === 'rate' && v > 200) || v > 1e9) {
      words.textContent = live.textContent = v == null ? 'नंबर लिखिए या बोलिए।' : 'यह नंबर सही नहीं लगता।';
      return input.focus();
    }
    save(v);
  } }, el('button', { className: 'cta' }, 'आगे'), el('div', { className: 'links' }, button('link', () => save(null), field === 'fee' ? 'फीस नहीं बताई' : 'नहीं पता')));
  input.setAttribute('form', 'answer'); go.id = 'answer';
  const sub = doubled ? 'हमने दो अलग नंबर सुने। सही वाला चुनिए।' : f.sub;
  screen('q', title, draw, title, sub && el('p', { className: 'lead' }, sub),
    el('div', { className: 'entry' }, f.money && el('b', {}, '₹'), input, f.unit && el('b', {}, f.unit)), words, picks, talk, go);
}

const shown = (k) => (offer[k] == null ? null : k === 'type' ? TYPES[offer.type] : k === 'rate' ? `${offer.rate}%` : k === 'months' ? (offer.months >= 12 && offer.months % 12 === 0 ? `${duration(offer.months)} (${offer.months} महीने)` : `${offer.months} महीने`) : rupees(offer[k]));

function rows() {
  const keys = ['principal', 'months', 'emi', 'rate', 'type', 'fee'].filter((k) => k !== 'type' || (offer.emi == null && offer.rate));
  return el('ul', { className: 'rows' }, keys.map((k) => {
    const v = shown(k), b = button('', () => ask(k), el('span', {}, FIELD[k].label), el('strong', { className: v ? '' : 'none' }, v ?? (k === 'emi' && offer.rate != null ? 'हम निकालेंगे' : 'नहीं बताया')));
    b.setAttribute('aria-label', `${FIELD[k].label}: ${v ?? 'नहीं बताया'}। बदलने के लिए दबाइए`);
    return el('li', {}, b);
  }));
}

function review() {
  const title = el('h1', {}, example ? 'मान लीजिए एजेंट ने यह कहा' : 'एजेंट ने यही कहा था?');
  const left = alsoHeard.filter((n) => !Object.values(offer).includes(n));
  screen('q', title, review, title,
    el('p', { className: 'lead' }, example ? 'यह सिर्फ़ एक उदाहरण है।' : 'कुछ गलत हो तो उसे दबाकर बदलिए।'), rows(),
    left.length > 0 && el('p', { className: 'heard' }, `यह भी सुना, पर हिसाब में नहीं जोड़ा: ${left.map(rupees).join(', ')}`),
    heard && el('p', { className: 'heard' }, `आपने कहा: “${heard}”`),
    el('div', { className: 'foot' }, button('cta', result, 'असली रेट देखिए')));
}

// Not enough, or the numbers fight each other: say exactly what is wrong.
function stuck(r) {
  const draw = () => stuck(r);
  let head, body;
  if (r.need) {
    head = 'एजेंट से एक बात पूछनी होगी';
    // Without an EMI, asking for the EMI settles both the rate and the flat/reducing question.
    body = `“${FIELD[r.need[0] === 'emi' ? 'rate' : r.need[0]].askAgent}” इसका जवाब मिले, तो यहाँ भर दीजिए।`;
  } else if (r.error === 'mismatch') {
    head = 'ये नंबर मेल नहीं खाते';
    body = `${offer.rate}% ब्याज पर ${rupees(offer.principal)} की ${offer.months} किस्तें कम से कम ${rupees(r.expectedEmi)} की होंगी, पर बताई गई ${rupees(offer.emi)}। कोई नंबर गलत है, या कोई बात छूट गई है। एजेंट से फिर पूछिए।`;
  } else if (r.error === 'too-little') {
    head = 'इतने में लोन पूरा नहीं होगा';
    body = `${rupees(offer.emi)} की ${offer.months} किस्तें मिलाकर ${rupees(offer.emi * offer.months)} होती हैं, लोन ${rupees(offer.principal)} का है। किस्त या महीने फिर देखिए।`;
  } else { head = 'कोई नंबर गलत है'; body = r.error === 'fee' ? 'फीस लोन की रकम से कम होनी चाहिए।' : 'नीचे के नंबर एक बार फिर देखिए।'; }
  const title = el('h1', {}, head);
  screen('q', title, draw, title, el('p', { className: 'lead' }, body), rows(), el('div', { className: 'foot' }, button('cta', result, 'फिर से देखिए')));
}

// "16% can be cheaper than 12%", worked out on this person's own loan.
function comparison(r) {
  const other = cheaperAtHigherRate(offer, r);
  if (!other) return null;
  const line = (cls, name, extra) => el('li', { className: cls },
    el('span', {}, name), el('strong', {}, `${rupees(extra)} ज़्यादा`), el('i', { style: `width:${(extra / r.extra) * 100}%`, ariaHidden: 'true' }));
  return el('section', { className: 'compare' },
    el('h2', {}, `${other.rate}% वाला लोन, इस ${offer.rate}% वाले से सस्ता हो सकता है`),
    el('ul', {}, line('yours', `यह लोन, ${offer.rate}%${offer.type ? ` ${offer.type}` : ''}`, r.extra), line('', `${other.rate}% reducing`, other.extra)),
    el('p', {}, 'Reducing में ब्याज सिर्फ़ बची हुई रकम पर लगता है। इसलिए बोला गया % नहीं, असली रेट मिलाइए।'),
    el('p', { className: 'heard' }, 'समझाने के लिए उदाहरण। रकम, समय और फीस दोनों में बराबर रखी है।'));
}

function result() {
  const r = calculate(offer);
  if (r.need || r.error) return stuck(r);
  const real = r.realRate.toFixed(1), told = offer.rate, worse = told == null || r.realRate - told >= 0.1;
  const canvas = el('canvas', { ariaHidden: 'true' }), number = el('span', { className: 'rate' }, `${real}%`);
  const title = el('h1', { className: 'sr' }, `असली सालाना रेट ${real}%`);
  const back = Math.max(0, Math.min(1, offer.principal / (offer.principal + r.extra)));
  screen('result', title, result,
    el('section', { className: 'reveal' }, canvas, title,
      told != null && el('p', { className: 'told' }, 'एजेंट ने बोला ', worse ? el('s', {}, `${told}%`) : `${told}%`),
      el('p', { className: 'real' }, worse ? 'असली सालाना रेट' : 'रेट सही बताया गया है', number),
      el('p', { className: 'extra' }, r.extra < 1 ? 'इन नंबरों में कोई अलग खर्च नहीं है।' : `लोन के ऊपर ${rupees(r.extra)} देने होंगे।`),
      el('div', { className: 'bar', ariaHidden: 'true' }, el('i', { style: `flex:${back}` }), r.extra >= 1 && el('i', { style: `flex:${1 - back}` })),
      el('div', { className: 'key' }, el('span', {}, `लोन ${rupees(offer.principal)}`), el('span', {}, `ब्याज और फीस ${rupees(r.extra)}`)),
      el('p', { className: 'heard' }, `किस्त ${rupees(r.emi)}, ${offer.months} महीने तक।`),
      offer.fee == null && el('p', { className: 'note' }, 'फीस नहीं बताई गई। फीस निकली, तो असली रेट और बढ़ेगा।')),
    comparison(r),
    el('section', { className: 'before' },
      el('h2', {}, 'साइन करने से पहले ये पूछिए'),
      el('ul', { className: 'asks' }, ['“KFS दिखाइए। उसमें APR कितना लिखा है?”', '“फीस और बीमा काटकर हाथ में कितना मिलेगा?”', '“लोन जल्दी चुकाऊँ, तो कितना चार्ज लगेगा?”'].map((t) => el('li', {}, t))),
      button('cta', home, 'दूसरा लोन देखिए'),
      el('div', { className: 'links' }, button('link', review, 'नंबर बदलिए')),
      el('p', { className: 'fine' }, `${example ? 'यह उदाहरण है। ' : ''}यह सिर्फ़ हिसाब है, लोन लेने या न लेने की सलाह नहीं।`)));
  rosette(canvas, '#ffb81c');
  if (still || !worse) return;
  const from = told ?? 0, t0 = performance.now();
  (function step(t) {
    const k = Math.min(1, Math.max(0, (t - t0 - 350) / 1100));
    number.textContent = (from + (r.realRate - from) * (1 - (1 - k) ** 3)).toFixed(1) + '%';
    if (k < 1 && number.isConnected) requestAnimationFrame(step);
  })(t0);
}

home();
