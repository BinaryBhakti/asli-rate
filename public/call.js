// A live call with the Sarvam voice agent over one WebSocket. The messages are the ones Sarvam's own web SDK sends.
const LANGUAGE = { hi: 'Hindi', hinglish: 'Hindi', en: 'English', bn: 'Bengali', mr: 'Marathi', te: 'Telugu', ta: 'Tamil', gu: 'Gujarati', kn: 'Kannada', ml: 'Malayalam', pa: 'Punjabi', od: 'Odia' };
const loudness = (pcm) => Math.sqrt(pcm.reduce((sum, s) => sum + s * s, 0) / pcm.length) / 32_768;

// Sarvam sends a sentence again as it grows ("one lakh", then "one lakh, 12% flat"). Keep only the last one,
// and drop a reply that was cut off because the person had not finished. lines = [{ role, words, time }]
export function addLine(lines, role, words, time = Date.now()) {
  const plain = (t) => t.toLowerCase().replace(/[\s,.।?!]/g, ''), i = lines.findLastIndex((l) => l.role === role), back = lines.length - 1 - i;
  if (i >= 0 && plain(words).startsWith(plain(lines[i].words).slice(0, 10)) && (back === 0 || (role === 'user' && back === 1 && time - lines[i].time < 3000))) lines.length = i;
  lines.push({ role, words, time });
  return lines;
}

// on = { live(), text(lines), level(0..1, speaking), end(problem) }. Returns a function that hangs up.
// Call it straight from a tap, or phones will not play sound.
export function startCall(lang, on) {
  const ctx = new AudioContext(), playing = new Set(), lines = [];
  let ws, mic, at = 0, spoke = -1, live = false, over = false;
  const send = (type, more) => ws?.readyState === 1 && ws.send(JSON.stringify({ type, origin: 'client', timestamp: Date.now() / 1000, ...more }));
  const hush = () => { for (const s of playing) s.stop(); playing.clear(); at = 0; };
  const end = (problem) => {
    if (over) return;
    over = true;
    send('client.action.interaction_end');
    hush(); mic?.getTracks().forEach((t) => t.stop()); ws?.close(); ctx.close();
    on.end(problem);
  };
  const play = (base64, rate) => {
    const pcm = new Int16Array(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)).buffer);
    if (!pcm.length) return;
    const sound = ctx.createBuffer(1, pcm.length, rate), source = ctx.createBufferSource();
    sound.getChannelData(0).set(Float32Array.from(pcm, (s) => s / 32_768));
    source.buffer = sound; source.connect(ctx.destination);
    at = Math.max(at, ctx.currentTime + (playing.size ? 0 : 0.15)); // a little head start hides network hiccups
    source.start(at); at += sound.duration;
    playing.add(source); source.onended = () => playing.delete(source);
    const level = loudness(pcm); // the stream never pauses, so silence arrives as sound too
    if (level > 0.01) { spoke = ctx.currentTime; on.level(level, true); }
  };
  const heard = {
    'server.action.interaction_connected': () => { live = true; on.live(); },
    'server.media.audio_chunk': (m) => m.audio_base64 && play(m.audio_base64, m.sample_rate),
    'server.event.user_interrupt': hush, // the person spoke over it
    'server.event.transcription': (m) => m.content?.trim() && on.text(addLine(lines, m.role, m.content.trim())),
    'server.system.ping': (m) => send('client.system.pong', { event_id: m.event_id }),
    // let the goodbye finish
    'server.action.interaction_end': () => setTimeout(end, Math.max(0, at - ctx.currentTime) * 1000),
  };
  (async () => {
    ctx.resume();
    try { mic = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch { return end('mic'); }
    if (over) return mic.getTracks().forEach((t) => t.stop());
    try {
      await ctx.audioWorklet.addModule('mic.js');
      const res = await fetch('/api/call', { method: 'POST' }), { url, error } = await res.json().catch(() => ({}));
      if (over) return;
      if (!url) return end(error ?? (res.status === 429 ? 'busy' : 'other'));
      ws = new WebSocket(url);
    } catch { return end('net'); }
    ws.onopen = () => {
      send('client.action.interaction_start', { initial_language_name: LANGUAGE[lang] });
      const worklet = new AudioWorkletNode(ctx, 'mic', { numberOfOutputs: 0 });
      worklet.port.onmessage = ({ data }) => {
        send('client.media.audio_chunk', { audio_base64: btoa(String.fromCharCode(...new Uint8Array(data.buffer))), format: 'audio/wav', sample_rate: 16_000 });
        if (ctx.currentTime - spoke > 0.5) on.level(loudness(data), false);
      };
      ctx.createMediaStreamSource(mic).connect(worklet);
    };
    setTimeout(() => live || end('other'), 15_000); // never leave anyone on "Connecting"
    ws.onmessage = ({ data }) => { const m = JSON.parse(data); heard[m.type]?.(m); };
    ws.onerror = () => end('net');
    ws.onclose = () => end(live ? undefined : 'other');
  })();
  return end;
}
