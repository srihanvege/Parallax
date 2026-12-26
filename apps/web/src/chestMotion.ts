/** Experimental torso-displacement tracking. It never reports breathing or breath holding. */
export interface Gray {data: Uint8Array | Uint8ClampedArray; width: number; height: number}
export interface Patch {x: number; y: number}
const HALF = 10, SEARCH = 5, MIN_TEXTURE = 4;
function cut(image: Gray, x: number, y: number): Float32Array | null {
  if (x < HALF || y < HALF || x + HALF >= image.width || y + HALF >= image.height) return null;
  const size = HALF * 2 + 1, out = new Float32Array(size * size);
  let mean = 0;
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) mean += out[r * size + c] = image.data[(y - HALF + r) * image.width + x - HALF + c];
  mean /= out.length;
  for (let i = 0; i < out.length; i++) out[i] -= mean;
  return out;
}
/** Follows one patch against its first appearance, so small errors do not accumulate into drift. */
export class PatchTracker {
  readonly textured: boolean;
  readonly texture: number;
  private template: Float32Array | null;
  private x: number; private y: number;
  constructor(first: Gray, readonly origin: Patch) {
    this.x = origin.x; this.y = origin.y; this.template = cut(first, origin.x, origin.y);
    const t = this.template;
    this.texture = t ? Math.sqrt(t.reduce((a, b) => a + b * b, 0) / t.length) : 0;
    this.textured = this.texture >= MIN_TEXTURE;
  }
  get position(): Patch {return {x:this.x, y:this.y};}
  /** Displacement from the start in pixels, or null when the match is poor. */
  update(image: Gray): Patch | null {
    if (!this.textured || !this.template) return null;
    const template = this.template;
    const cost = (x: number, y: number) => {
      const patch = cut(image, x, y); if (!patch) return Infinity;
      let sum = 0; for (let i = 0; i < patch.length; i++) sum += (patch[i] - template[i]) ** 2;
      return sum / patch.length;
    };
    let best = Infinity, bx = this.x, by = this.y;
    for (let y = this.y - SEARCH; y <= this.y + SEARCH; y++) for (let x = this.x - SEARCH; x <= this.x + SEARCH; x++) {
      const c = cost(x, y); if (c < best) {best = c; bx = x; by = y;}
    }
    const energy = template.reduce((a, b) => a + b * b, 0) / template.length;
    if (!Number.isFinite(best) || best > energy * .5) return null;
    this.x = bx; this.y = by;
    const refine = (a: number, b: number) => {const d = a - 2 * best + b; return Number.isFinite(d) && d > 0 ? Math.max(-.5, Math.min(.5, .5 * (a - b) / d)) : 0;};
    return {x:bx + refine(cost(bx - 1, by), cost(bx + 1, by)) - this.origin.x, y:by + refine(cost(bx, by - 1), cost(bx, by + 1)) - this.origin.y};
  }
}
/** Picks the candidate with the most visible detail; null when everything is plain or out of frame. */
export function choosePatch(image: Gray, candidates: Patch[]): PatchTracker | null {
  const best = candidates.map(p => new PatchTracker(image, {x:Math.round(p.x), y:Math.round(p.y)})).reduce((a, b) => b.texture > a.texture ? b : a);
  return best.textured ? best : null;
}
export interface TorsoSample {time: number; left: number | null; right: number | null}
/** Vertical patch displacement with camera movement removed. */
export function torsoSample(time: number, left: Patch | null, right: Patch | null, background: Patch | null): TorsoSample {
  return {time, left:left && background ? left.y - background.y : null, right:right && background ? right.y - background.y : null};
}
export type TorsoReason = 'speech' | 'too-short' | 'missing-data' | 'gross-motion' | 'patches-disagree' | 'not-periodic';
export interface TorsoAnalysis {trace: {time: number; value: number}[]; rangePx: number | null; reason: TorsoReason | null; cyclesPerMinute: number | null}
const STEP = 100, MIN_MS = 45000, MAX_STEP_PX = 3, MAX_RANGE_PX = 25;
export function analyzeTorso(samples: TorsoSample[]): TorsoAnalysis {
  const valid = samples.filter((s): s is {time: number; left: number; right: number} => s.left !== null && s.right !== null);
  const trace = valid.map(s => ({time:s.time, value:(s.left + s.right) / 2}));
  const values = trace.map(p => p.value), rangePx = values.length ? Math.max(...values) - Math.min(...values) : null;
  const refuse = (reason: TorsoReason): TorsoAnalysis => ({trace, rangePx, reason, cyclesPerMinute:null});
  const span = samples.length ? samples.at(-1)!.time - samples[0].time : 0;
  if (span < MIN_MS) return refuse('too-short');
  if (valid.length < samples.length * .8 || valid.slice(1).some((s, i) => s.time - valid[i].time > 1000)) return refuse('missing-data');
  if (rangePx! > MAX_RANGE_PX || trace.slice(1).some((p, i) => Math.abs(p.value - trace[i].value) > MAX_STEP_PX)) return refuse('gross-motion');
  const grid = (key: 'left' | 'right') => {
    const out: number[] = []; let i = 0;
    for (let t = valid[0].time; t <= valid.at(-1)!.time; t += STEP) {
      while (i < valid.length - 2 && valid[i + 1].time < t) i++;
      const a = valid[i], b = valid[i + 1]; out.push(a[key] + (b[key] - a[key]) * (t - a.time) / (b.time - a.time));
    }
    return detrend(out);
  };
  const left = grid('left'), right = grid('right');
  if (correlation(left, right) < .6) return refuse('patches-disagree');
  const signal = left.map((v, i) => (v + right[i]) / 2);
  let bestHz = 0, bestPower = 0;
  for (let hz = .1; hz <= .5001; hz += .005) {
    let re = 0, im = 0;
    signal.forEach((v, i) => {const a = 2 * Math.PI * hz * i * STEP / 1000; re += v * Math.cos(a); im += v * Math.sin(a);});
    const power = 2 * (re * re + im * im) / signal.length ** 2;
    if (power > bestPower) {bestPower = power; bestHz = hz;}
  }
  const variance = signal.reduce((a, b) => a + b * b, 0) / signal.length;
  const lag = Math.round(1000 / bestHz / STEP);
  if (variance < .0025 || bestPower / variance < .4 || correlation(signal.slice(0, -lag), signal.slice(lag)) < .5) return refuse('not-periodic');
  return {trace, rangePx, reason:null, cyclesPerMinute:bestHz * 60};
}
export const TORSO_CHECK_MS = 48000;
/** One quiet, seated recording of patch positions. Sound during the check invalidates it. */
export class TorsoCheck {
  phase: 'idle' | 'collecting' | 'done' = 'idle';
  started = 0; samples: TorsoSample[] = []; result: TorsoAnalysis | null = null;
  private loudFrames = 0;
  start(now: number) {this.clear(); this.phase = 'collecting'; this.started = now;}
  add(sample: TorsoSample) {if (this.phase === 'collecting' && sample.time >= this.started) this.samples.push(sample);}
  addLevel(db: number) {if (this.phase === 'collecting' && db > -35) this.loudFrames++;}
  tick(now: number) {
    if (this.phase !== 'collecting' || now - this.started < TORSO_CHECK_MS) return false;
    const result = analyzeTorso(this.samples);
    // One second of sound louder than -35 dBFS is treated as speech.
    this.result = this.loudFrames * 30 >= 1000 ? {...result, reason:'speech', cyclesPerMinute:null} : result;
    this.phase = 'done'; return true;
  }
  clear() {this.phase = 'idle'; this.started = 0; this.samples = []; this.result = null; this.loudFrames = 0;}
}
function detrend(v: number[]): number[] {
  const n = v.length, mx = (n - 1) / 2, my = v.reduce((a, b) => a + b, 0) / n;
  let top = 0, bottom = 0; v.forEach((y, i) => {top += (i - mx) * (y - my); bottom += (i - mx) ** 2;});
  return v.map((y, i) => y - my - (bottom ? top / bottom : 0) * (i - mx));
}
function correlation(a: number[], b: number[]): number {
  const ma = a.reduce((x, y) => x + y, 0) / a.length, mb = b.reduce((x, y) => x + y, 0) / b.length;
  let ab = 0, aa = 0, bb = 0; a.forEach((v, i) => {ab += (v - ma) * (b[i] - mb); aa += (v - ma) ** 2; bb += (b[i] - mb) ** 2;});
  return aa * bb > 0 ? ab / Math.sqrt(aa * bb) : 0;
}
