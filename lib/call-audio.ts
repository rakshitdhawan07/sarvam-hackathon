import { BrowserAudioInterface } from "@sarvam/voice-agents-sdk/browser";

type Start = Parameters<BrowserAudioInterface["start"]>[0];
type Audio = Parameters<BrowserAudioInterface["output"]>[0];

const RATE = 16000;
const FIRST_LEAD = 0.2;
const MAX_LEAD = 0.6;

/**
 * The SDK's own player starts each chunk the moment it arrives and resamples it alone,
 * so a slightly late chunk leaves a gap and every join can click. On a phone that crackles.
 * This keeps the SDK's microphone and replaces only the playback.
 */
export class CallAudio extends BrowserAudioInterface {
  #context?: AudioContext;
  #playing = new Set<AudioBufferSourceNode>();
  /** When the audio queued so far runs out. */
  #until = 0;
  /** How much audio to hold back, in seconds. Grows if the connection is uneven. */
  #lead = FIRST_LEAD;
  /** Half of a 16-bit sample, when a chunk ends in the middle of one. */
  #spare?: number;
  /** A call given up while connecting can still open its line, which must not turn the microphone on. */
  #ended = false;

  async start(onAudio: Start) {
    if (this.#ended) return;
    // Matching the voice's rate lets the browser resample one continuous stream.
    this.#context = new AudioContext({ sampleRate: RATE });
    this.#lead = FIRST_LEAD;
    await super.start(onAudio);
    if (this.#ended) return this.stop();
    void this.#context?.resume().catch(() => {});
  }

  async output(audio: Audio, sampleRate = RATE) {
    const context = this.#context;
    if (!context || context.state === "closed") return;
    if (context.state === "suspended") void context.resume().catch(() => {});
    const samples = this.#decode(audio);
    if (!samples.length) return;

    const buffer = context.createBuffer(1, samples.length, sampleRate);
    buffer.getChannelData(0).set(samples);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    source.onended = () => this.#playing.delete(source);
    this.#playing.add(source);

    const now = context.currentTime;
    if (this.#until <= now) {
      // Running dry mid-sentence means the lead was too short. A longer gap is just a new turn.
      if (this.#until > 0 && now - this.#until < 0.5) this.#lead = Math.min(MAX_LEAD, this.#lead * 1.5);
      this.#until = now + this.#lead;
    }
    source.start(this.#until);
    this.#until += buffer.duration;
  }

  interrupt() {
    for (const source of this.#playing) source.stop();
    this.#playing.clear();
    this.#until = 0;
    this.#spare = undefined;
  }

  /** Resolves once everything received so far has been heard. */
  async played() {
    const giveUp = Date.now() + 10_000;
    while (this.#context && this.#until > this.#context.currentTime && Date.now() < giveUp) {
      const left = this.#until - this.#context.currentTime;
      await new Promise((resolve) => setTimeout(resolve, left * 1000 + 100));
    }
  }

  async stop() {
    this.#ended = true;
    await super.stop();
    this.interrupt();
    const context = this.#context;
    this.#context = undefined;
    if (context && context.state !== "closed") await context.close();
  }

  #decode(audio: Audio) {
    let bytes = new Uint8Array(audio);
    const isWav = bytes.length >= 44 && String.fromCharCode(...bytes.subarray(0, 4)) === "RIFF";
    if (isWav) {
      bytes = bytes.slice(44);
      this.#spare = undefined;
    }
    if (this.#spare !== undefined) {
      const joined = new Uint8Array(bytes.length + 1);
      joined[0] = this.#spare;
      joined.set(bytes, 1);
      bytes = joined;
      this.#spare = undefined;
    }
    if (bytes.length % 2) this.#spare = bytes[bytes.length - 1];
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length - (bytes.length % 2));
    return Float32Array.from({ length: view.byteLength / 2 }, (_, i) => view.getInt16(i * 2, true) / 32768);
  }
}
