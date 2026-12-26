/** Energy-based speech timing from 30 ms frames. It hears sound, not who is speaking. */
export const FRAME_MS = 30;
const MIN_RUN_MS = 120, MIN_PAUSE_MS = 300, MIN_COVERAGE = .8;
export interface SpeechTiming {
  onsetMs: number | null; endMs: number | null; speakingMs: number;
  pauseCount: number; pauseMs: number; longestPauseMs: number;
  /** Sound was already present in the first frame, so the true onset may be earlier. */
  startedEarly: boolean; thresholdDb: number;
}
export function frameLevel(samples: Float32Array): number {
  let mean = 0; for (const v of samples) mean += v; mean /= samples.length || 1;
  let sum = 0; for (const v of samples) sum += (v - mean) ** 2;
  return Math.max(-100, 10 * Math.log10(sum / (samples.length || 1) + 1e-10));
}
/** Null when too many frames were dropped to time anything honestly. */
export function speechTiming(input: readonly (number | null)[]): SpeechTiming | null {
  if (input.length < 10) return null;
  const known = input.filter((v): v is number => v !== null);
  if (known.length / input.length < MIN_COVERAGE) return null;
  // One lost frame inherits its neighbour; longer losses stay unknown and end a run.
  const levels = input.map((v, i) => v ?? (i && input[i + 1] != null ? input[i - 1] : null));
  const sorted = [...known].sort((a, b) => a - b);
  const at = (share: number) => sorted[Math.floor((sorted.length - 1) * share)];
  // Above the room's quiet level, and within 25 dB of the loud parts so steady hiss between phrases is a pause.
  const thresholdDb = Math.max(-55, Math.min(-40, at(.1)) + 10, at(.95) - 25);
  const runs: [number, number][] = []; let start = -1;
  for (let i = 0; i <= levels.length; i++) {
    const level = levels[i], active = level != null && level > thresholdDb;
    if (active && start < 0) start = i;
    if (!active && start >= 0) {if ((i - start) * FRAME_MS >= MIN_RUN_MS) runs.push([start, i]); start = -1;}
  }
  if (!runs.length) return {onsetMs:null, endMs:null, speakingMs:0, pauseCount:0, pauseMs:0, longestPauseMs:0, startedEarly:false, thresholdDb};
  const onset = runs[0][0], end = runs.at(-1)![1];
  const pauses = runs.slice(1).map(([a], i) => (a - runs[i][1]) * FRAME_MS).filter(ms => ms >= MIN_PAUSE_MS);
  const pauseMs = pauses.reduce((a, b) => a + b, 0);
  return {onsetMs:onset * FRAME_MS, endMs:end * FRAME_MS, speakingMs:(end - onset) * FRAME_MS - pauseMs,
    pauseCount:pauses.length, pauseMs, longestPauseMs:Math.max(0, ...pauses), startedEarly:onset === 0, thresholdDb};
}
/** Holds one answer's samples in memory only while transcription is switched on. */
export class PcmBuffer {
  private chunks: Float32Array[] = [];
  private length = 0;
  constructor(readonly sampleRate: number, readonly limitMs = 30000) {}
  add(samples: Float32Array) {
    const room = Math.floor(this.sampleRate * this.limitMs / 1000) - this.length;
    if (room <= 0) return;
    const part = samples.length > room ? samples.slice(0, room) : samples;
    this.chunks.push(part); this.length += part.length;
  }
  /** Returns 16 kHz mono and forgets the original samples. */
  take(): Float32Array {
    const joined = new Float32Array(this.length); let at = 0;
    for (const chunk of this.chunks) {joined.set(chunk, at); at += chunk.length;}
    this.clear();
    return resample(joined, this.sampleRate, 16000);
  }
  clear() {this.chunks = []; this.length = 0;}
}
/** Averages each output interval, which also limits aliasing when reducing the rate. */
export function resample(input: Float32Array, from: number, to: number): Float32Array {
  if (from === to) return input;
  const ratio = from / to, output = new Float32Array(Math.floor(input.length / ratio));
  for (let i = 0; i < output.length; i++) {
    if (ratio <= 1) {const p = i * ratio, a = Math.floor(p); output[i] = input[a] + ((input[a + 1] ?? input[a]) - input[a]) * (p - a); continue;}
    const start = Math.floor(i * ratio), end = Math.max(start + 1, Math.floor((i + 1) * ratio));
    let sum = 0; for (let j = start; j < end; j++) sum += input[j];
    output[i] = sum / (end - start);
  }
  return output;
}
export interface CapturedAnswer {key: string; samples: Float32Array; timing: SpeechTiming | null}
/** Keeps samples only while an answer is in progress, then hands them over once. */
export class AnswerCapture {
  private key: string | null = null;
  private buffer: PcmBuffer | null = null;
  private levels: number[] = [];
  push(key: string | null, samples: Float32Array, sampleRate: number, db: number): CapturedAnswer | null {
    const finished = this.key !== null && key !== this.key && this.buffer ? {key:this.key, samples:this.buffer.take(), timing:speechTiming(this.levels)} : null;
    if (key !== this.key) {this.key = key; this.buffer = key === null ? null : new PcmBuffer(sampleRate); this.levels = [];}
    if (key !== null) {this.buffer!.add(samples); this.levels.push(db);}
    return finished;
  }
  clear() {this.key = null; this.buffer?.clear(); this.buffer = null; this.levels = [];}
}
