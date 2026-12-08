// Plucked-string synth (Karplus–Strong) using the Web Audio API. No sample files.

const DURATION = 2.0;   // seconds per note buffer
const DECAY = 0.996;    // per-sample feedback; lower = shorter sustain
const VOLUME = 0.5;

let ctx: AudioContext | null = null;
const cache = new Map<number, { buffer: AudioBuffer; rate: number }>();
let sequence: AudioBufferSourceNode[] = [];

export const midiToFreq = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

/** Browsers start audio suspended until a user gesture; every call here comes from a click. */
function audio(): AudioContext {
  ctx ??= new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

/**
 * Karplus–Strong needs an integer delay length, which detunes higher notes.
 * Build the buffer at the nearest integer period, then correct with playbackRate.
 */
function pluck(ac: AudioContext, midi: number): { buffer: AudioBuffer; rate: number } {
  const hit = cache.get(midi);
  if (hit) return hit;

  const sr = ac.sampleRate;
  const freq = midiToFreq(midi);
  const period = Math.max(2, Math.floor(sr / freq - 0.5));
  const generatedFreq = sr / (period + 0.5); // averaging filter adds half a sample of delay

  const length = Math.floor(sr * DURATION);
  const buffer = ac.createBuffer(1, length, sr);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < period; i++) data[i] = Math.random() * 2 - 1;
  for (let i = period; i < length; i++) {
    const back = i - period;
    data[i] = DECAY * 0.5 * (data[back] + data[Math.max(0, back - 1)]);
  }

  const result = { buffer, rate: freq / generatedFreq };
  cache.set(midi, result);
  return result;
}

function schedule(midi: number, startAt: number): AudioBufferSourceNode {
  const ac = audio();
  const { buffer, rate } = pluck(ac, midi);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  src.playbackRate.value = rate;

  const gain = ac.createGain();
  gain.gain.setValueAtTime(VOLUME, startAt);
  gain.gain.exponentialRampToValueAtTime(0.001, startAt + DURATION / rate);

  src.connect(gain).connect(ac.destination);
  src.start(startAt);
  return src;
}

export function playMidi(midi: number): void {
  schedule(midi, audio().currentTime);
}

/** Play notes one after another; starting a new sequence stops the previous one. */
export function playSequence(midis: number[], stepSec = 0.25): void {
  sequence.forEach((s) => s.stop());
  const t0 = audio().currentTime + 0.05;
  sequence = midis.map((m, i) => schedule(m, t0 + i * stepSec));
}
