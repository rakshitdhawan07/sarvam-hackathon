const RING_SECONDS = 3;
const MAX_RINGING_MS = 30_000;

/** One "tring-tring" and a pause, like an Indian phone line. */
function ring(context: AudioContext) {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(1, rate * RING_SECONDS, rate);
  const samples = buffer.getChannelData(0);
  for (const from of [0, 0.6]) {
    for (let i = 0; i < 0.4 * rate; i++) {
      const t = i / rate;
      const edge = Math.min(1, t / 0.01, (0.4 - t) / 0.04); // soft ends, so it doesn't click
      const warble = 0.6 + 0.4 * Math.sin(2 * Math.PI * 25 * t);
      const tone = Math.sin(2 * Math.PI * 400 * t) + 0.35 * Math.sin(2 * Math.PI * 800 * t);
      samples[Math.round(from * rate) + i] = 0.25 * edge * warble * tone;
    }
  }
  return buffer;
}

/**
 * Rings until the returned function is called, or for 30 seconds.
 * Browsers keep it silent if the reader hasn't tapped anything on this site yet.
 */
export function startRinging() {
  const context = new AudioContext();
  const source = context.createBufferSource();
  source.buffer = ring(context);
  source.loop = true;
  source.connect(context.destination);
  source.start();
  void context.resume().catch(() => {});
  const stop = () => {
    clearTimeout(timer);
    if (context.state !== "closed") void context.close().catch(() => {});
  };
  const timer = setTimeout(stop, MAX_RINGING_MS);
  return stop;
}
