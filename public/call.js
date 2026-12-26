// A live call with the Sarvam voice agent over one WebSocket. The messages are the ones Sarvam's own web SDK sends.
const LANGUAGE = { hi: 'Hindi', hinglish: 'Hindi', en: 'English', bn: 'Bengali', mr: 'Marathi', te: 'Telugu', ta: 'Tamil', gu: 'Gujarati', kn: 'Kannada', ml: 'Malayalam', pa: 'Punjabi', od: 'Odia' };
const loudness = (pcm) => Math.sqrt(pcm.reduce((sum, s) => sum + s * s, 0) / pcm.length) / 32_768;

// on = { live(), text(role, words), level(0..1, speaking), end(problem) }. Returns a function that hangs up.
// Call it straight from a tap, or phones will not play sound.
export function startCall(lang, on) {
  const ctx = new AudioContext(), playing = new Set();
  let ws, mic, at = 0, over = false;
  const send = (type, more) => ws?.readyState === 1 && ws.send(JSON.stringify({ type, origin: 'client', timestamp: Date.now() / 1000, ...more }));
  const hush = () => { for (const s of playing) s.stop(); playing.clear(); at = 0; };
  const end = (problem) => {
    if (over) return;
    over = true;
    send('client.action.interaction_end');
    hush(); mic?.getTracks().forEach((t) => t.stop()); ws?.close(); ctx.close();
    on.end(problem);
  };
  const play = (base64) => {
    const pcm = new Int16Array(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)).buffer);
    if (!pcm.length) return;
    const sound = ctx.createBuffer(1, pcm.length, 16_000), source = ctx.createBufferSource();
    sound.getChannelData(0).set(Float32Array.from(pcm, (s) => s / 32_768));
    source.buffer = sound; source.connect(ctx.destination);
    at = Math.max(at, ctx.currentTime + (playing.size ? 0 : 0.15)); // a little head start hides network hiccups
    source.start(at); at += sound.duration;
    playing.add(source); source.onended = () => playing.delete(source);
    on.level(loudness(pcm), true);
  };
  const heard = {
    'server.action.interaction_connected': () => on.live(),
    'server.media.audio_chunk': (m) => m.audio_base64 && play(m.audio_base64),
    'server.event.user_interrupt': hush, // the person spoke over it
    'server.event.transcription': (m) => m.content?.trim() && on.text(m.role, m.content.trim()),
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
        if (!playing.size) on.level(loudness(data), false);
      };
      ctx.createMediaStreamSource(mic).connect(worklet);
    };
    ws.onmessage = ({ data }) => { const m = JSON.parse(data); heard[m.type]?.(m); };
    ws.onerror = () => end('net');
    ws.onclose = () => end();
  })();
  return end;
}
