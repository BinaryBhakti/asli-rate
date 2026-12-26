// Runs on the browser's audio thread: microphone -> 16 kHz, 16-bit pieces of 30 ms, which the voice agent takes.
registerProcessor('mic', class extends AudioWorkletProcessor {
  constructor() { super(); this.out = new Int16Array(480); this.n = 0; this.sum = 0; this.count = 0; this.due = sampleRate / 16_000; }
  process([[samples]]) {
    for (const s of samples ?? []) {
      this.sum += s; this.count++; this.due--;
      if (this.due > 0) continue;
      this.due += sampleRate / 16_000;
      this.out[this.n++] = Math.max(-1, Math.min(1, this.sum / this.count)) * 32_767;
      this.sum = this.count = 0;
      if (this.n === 480) { this.port.postMessage(this.out.slice()); this.n = 0; }
    }
    return true;
  }
});
