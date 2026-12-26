/** MediaPipe 478-point map v1. Left/right refer to the subject, not the preview. */
export const FACE_MAP = {
  rightEye: [33, 160, 158, 133, 153, 144],
  leftEye: [362, 385, 387, 263, 373, 380],
  mouth: [13, 14, 61, 291],
  irises: [468, 473],
} as const;
export interface Point { x: number; y: number }
export interface FaceGeometry {
  leftEAR: number; rightEAR: number; mouthGap: number;
  leftIris: number | null; rightIris: number | null; rollDegrees: number;
}
export type FaceQuality = 'tracked' | 'no-face' | 'multiple-faces' | 'invalid-landmarks' | 'too-small' | 'turned';
export interface FaceFrame { quality: FaceQuality; geometry: FaceGeometry | null; points: Point[] }
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export function measureFace(faces: Point[][], width: number, height: number): FaceFrame {
  const unavailable = (quality: FaceQuality): FaceFrame => ({quality, geometry:null, points:[]});
  if (!faces.length) return unavailable('no-face');
  if (faces.length !== 1) return unavailable('multiple-faces');
  if (!(width > 0 && height > 0 && Number.isFinite(width + height))) return unavailable('invalid-landmarks');
  const normalized = faces[0];
  const required = [...FACE_MAP.leftEye, ...FACE_MAP.rightEye, ...FACE_MAP.mouth];
  if (required.some(i => !normalized[i] || !Number.isFinite(normalized[i].x + normalized[i].y) || normalized[i].x < 0 || normalized[i].x > 1 || normalized[i].y < 0 || normalized[i].y > 1)) return unavailable('invalid-landmarks');
  const points = normalized.map(p => ({x:p.x * width, y:p.y * height}));
  const leftWidth = distance(points[362], points[263]), rightWidth = distance(points[33], points[133]);
  const mouthWidth = distance(points[61], points[291]);
  if (Math.min(leftWidth, rightWidth, mouthWidth) < 8) return unavailable('too-small');
  const rollDegrees = Math.atan2(points[263].y - points[33].y, points[263].x - points[33].x) * 180 / Math.PI;
  if (Math.max(leftWidth, rightWidth) / Math.min(leftWidth, rightWidth) > 1.8 || Math.abs(rollDegrees) > 35) return unavailable('turned');
  const ear = (indices: readonly number[]) => {
    const [a,b,c,d,e,f] = indices.map(i => points[i]);
    return (distance(b,f) + distance(c,e)) / (2 * distance(a,d));
  };
  const leftEAR = ear(FACE_MAP.leftEye), rightEAR = ear(FACE_MAP.rightEye);
  const iris = (center: number, a: number, b: number, openness: number) => {
    const p = points[center], start = points[a], end = points[b];
    if (!p || !Number.isFinite(p.x + p.y) || openness < .15) return null;
    const dx = end.x - start.x, dy = end.y - start.y;
    const value = ((p.x - start.x) * dx + (p.y - start.y) * dy) / (dx * dx + dy * dy) - .5;
    return Math.abs(value) <= .5 ? value : null;
  };
  return {quality:'tracked', points:normalized, geometry:{leftEAR, rightEAR,
    mouthGap:distance(points[13], points[14]) / mouthWidth,
    leftIris:iris(473,362,263,leftEAR), rightIris:iris(468,33,133,rightEAR), rollDegrees}};
}

export const BLINK_RULE = {closeBelow:.3, openAbove:.6, minMs:80, maxMs:500, maxFrameGapMs:150} as const;
export type DipResult = 'counted' | 'not-closed-enough' | 'too-short' | 'too-long' | 'interrupted';
/** Lowest bilateral openness (the less-closed eye) and the closure duration bounds the frame timing allows. */
export interface Dip {result: DipResult; lowest: number; minMs: number | null; maxMs: number | null}
/**
 * Bilateral candidates only; gaps, long closures and unobserved onsets are excluded.
 * Frames arrive every ~50 ms, so a closure's true duration is only known to lie between
 * first→last closed sample (lower bound) and last open→first reopened sample (upper bound).
 * A candidate counts when that interval overlaps the plausible blink range.
 */
export class BlinkCounter {
  count = 0;
  lastDip: Dip | null = null;
  private previous: number | null = null;
  private lastOpen: number | null = null;
  private dip: {openBefore: number; firstClosed: number | null; lastClosed: number | null; lowest: number} | null = null;
  update(time: number, left: number | null, right: number | null) {
    if (!Number.isFinite(time)) {this.resetRun(); return;}
    if (this.previous !== null && (time <= this.previous || time - this.previous > BLINK_RULE.maxFrameGapMs)) this.resetRun();
    this.previous = time;
    if (left === null || right === null || !Number.isFinite(left + right)) {this.resetRun(); return;}
    const lessClosed = Math.max(left, right);
    if (Math.min(left, right) >= BLINK_RULE.openAbove) {
      if (this.dip) this.finishDip(time, this.dip);
      this.dip = null; this.lastOpen = time;
      return;
    }
    if (this.lastOpen === null) return; // Closure onset was not observed.
    this.dip ??= {openBefore:this.lastOpen, firstClosed:null, lastClosed:null, lowest:lessClosed};
    this.dip.lowest = Math.min(this.dip.lowest, lessClosed);
    if (lessClosed <= BLINK_RULE.closeBelow) {this.dip.firstClosed ??= time; this.dip.lastClosed = time;}
    if (this.dip.firstClosed !== null && time - this.dip.firstClosed >= BLINK_RULE.maxMs) {
      this.lastDip = {result:'too-long', lowest:this.dip.lowest, minMs:time - this.dip.firstClosed, maxMs:null};
      this.dip = null; this.lastOpen = null;
    }
  }
  private finishDip(reopened: number, dip: NonNullable<BlinkCounter['dip']>) {
    if (dip.firstClosed === null || dip.lastClosed === null) {
      this.lastDip = {result:'not-closed-enough', lowest:dip.lowest, minMs:null, maxMs:null}; return;
    }
    const minMs = dip.lastClosed - dip.firstClosed, maxMs = reopened - dip.openBefore;
    const result: DipResult = maxMs < BLINK_RULE.minMs ? 'too-short' : minMs >= BLINK_RULE.maxMs ? 'too-long' : 'counted';
    if (result === 'counted') this.count++;
    this.lastDip = {result, lowest:dip.lowest, minMs, maxMs};
  }
  resetRun() {
    if (this.dip) this.lastDip = {result:'interrupted', lowest:this.dip.lowest, minMs:null, maxMs:null};
    this.dip = null; this.previous = null; this.lastOpen = null;
  }
}
export type CalibrationMode = 'open' | 'closed';
type EyePair = [number, number];
const median = (values: number[]) => {
  const sorted=[...values].sort((a,b)=>a-b), middle=Math.floor(sorted.length/2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle-1]+sorted[middle])/2;
};
export class EyeCalibration {
  open: EyePair | null = null;
  closed: EyePair | null = null;
  pending: CalibrationMode | null = null;
  message = 'Calibrate open and closed eyes to count blink candidates.';
  private samples: EyePair[] = [];
  private started: number | null = null;
  private last: number | null = null;
  begin(mode: CalibrationMode) {
    this.pending = mode; this.samples = []; this.started = null; this.last = null;
    this.message = mode === 'open' ? 'Keep eyes comfortably open for 2 seconds.' : 'Gently close both eyes for 2 seconds.';
  }
  update(time: number, geometry: FaceGeometry | null) {
    if (!this.pending) return;
    if (!geometry || !Number.isFinite(time) || (this.last !== null && (time <= this.last || time - this.last > 250))) {
      this.pending = null; this.message = 'Calibration interrupted by tracking loss. Try again.'; return;
    }
    this.started ??= time; this.last = time;
    if (this.samples.length < 120) this.samples.push([geometry.leftEAR, geometry.rightEAR]);
    if (time - this.started < 2000) return;
    if (this.samples.length < 15) {this.pending = null; this.message = 'Too few frames. Improve lighting and retry.'; return;}
    const pair: EyePair = [median(this.samples.map(v => v[0])), median(this.samples.map(v => v[1]))];
    const open = this.pending === 'open' ? pair : this.open;
    const closed = this.pending === 'closed' ? pair : this.closed;
    if (open && closed && open.some((v,i) => v - closed[i] < .04)) {
      this.open = null; this.closed = null;
      this.pending = null; this.message = 'Open/closed samples are too similar. Recalibrate both positions.'; return;
    }
    this[this.pending] = pair;
    this.pending = null;
    this.message = this.open && this.closed ? 'Eye calibration ready · blink candidates are experimental.' : 'First position saved. Calibrate the other position.';
  }
  normalize(geometry: FaceGeometry | null): EyePair | null {
    if (!geometry || !this.open || !this.closed || this.pending) return null;
    const values = [geometry.leftEAR, geometry.rightEAR];
    return values.map((value,i) => Math.max(0, Math.min(1, (value - this.closed![i]) / (this.open![i] - this.closed![i])))) as EyePair;
  }
}
