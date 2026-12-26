/** MediaPipe 33-point pose. Left/right refer to the subject. Distances use shoulder widths (SW). */
export const POSE_MAP = {shoulders:[11, 12], wrists:[15, 16], hips:[23, 24]} as const;
export interface PosePoint {x: number; y: number; visibility?: number}
export type BodyQuality = 'tracked' | 'no-body' | 'too-small';
interface XY {x: number; y: number}
export interface BodyFrame {
  quality: BodyQuality; points: PosePoint[]; shoulderWidth: number;
  middle: XY | null; wrists: [XY | null, XY | null]; torsoLean: number | null;
}
export const NO_BODY: BodyFrame = {quality:'no-body', points:[], shoulderWidth:0, middle:null, wrists:[null, null], torsoLean:null};
export function measureBody(landmarks: PosePoint[] | undefined, width: number, height: number): BodyFrame {
  if (!landmarks || !(width > 0 && height > 0)) return NO_BODY;
  const seen = (i: number, confidence = .6): XY | null => {
    const p = landmarks[i];
    return p && Number.isFinite(p.x + p.y) && (p.visibility ?? 0) >= confidence && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1 ? {x:p.x * width, y:p.y * height} : null;
  };
  const [left, right] = POSE_MAP.shoulders.map(i => seen(i));
  if (!left || !right) return NO_BODY;
  const shoulderWidth = Math.hypot(left.x - right.x, left.y - right.y);
  if (shoulderWidth < 40) return {...NO_BODY, quality:'too-small'};
  const middle = {x:(left.x + right.x) / 2, y:(left.y + right.y) / 2};
  const [hipA, hipB] = POSE_MAP.hips.map(i => seen(i));
  const wrists = POSE_MAP.wrists.map(i => {
    const p = seen(i, .8); return p && {x:(p.x - middle.x) / shoulderWidth, y:(p.y - middle.y) / shoulderWidth};
  }) as [XY | null, XY | null];
  // Degrees from vertical; positive leans toward the right side of the unmirrored image.
  const torsoLean = hipA && hipB ? Math.atan2(middle.x - (hipA.x + hipB.x) / 2, (hipA.y + hipB.y) / 2 - middle.y) * 180 / Math.PI : null;
  return {quality:'tracked', points:landmarks, shoulderWidth, middle, wrists, torsoLean};
}
export interface BodyMotionValues {wristSpeed: number | null; bodySpeed: number | null; torsoLean: number | null}
const MAX_GAP_MS = 300, WINDOW_MS = 600, MIN_SPAN_MS = 300, GROSS_MOTION = 1;
const average = (points: XY[]): XY => ({x:points.reduce((a, p) => a + p.x, 0) / points.length, y:points.reduce((a, p) => a + p.y, 0) / points.length});
/**
 * Speeds compare average positions in the older and newer halves of a 600 ms window: frame-to-frame
 * landmark noise on a still photo otherwise looks like 0.2–0.8 SW/s. Very quick gestures read low.
 * Wrist speed is shoulder-relative, so camera pans and shifting in a chair show up only in bodySpeed.
 */
export class BodyMotion {
  private history: {time: number; frame: BodyFrame}[] = [];
  update(time: number, frame: BodyFrame): BodyMotionValues {
    if (frame.quality !== 'tracked' || !frame.middle || !Number.isFinite(time)) {this.history = []; return {wristSpeed:null, bodySpeed:null, torsoLean:null};}
    const last = this.history.at(-1);
    if (last && (time <= last.time || time - last.time > MAX_GAP_MS)) this.history = [];
    this.history.push({time, frame});
    this.history = this.history.filter(h => time - h.time <= WINDOW_MS);
    const n = this.history.length, half = Math.floor(n / 2);
    if (n < 4 || time - this.history[0].time < MIN_SPAN_MS) return {wristSpeed:null, bodySpeed:null, torsoLean:frame.torsoLean};
    const older = this.history.slice(0, half), newer = this.history.slice(n - half);
    const seconds = (newer.reduce((a, h) => a + h.time, 0) - older.reduce((a, h) => a + h.time, 0)) / half / 1000;
    const speed = (pick: (f: BodyFrame) => XY | null): number | null => {
      if (this.history.some(h => !pick(h.frame))) return null;
      const a = average(older.map(h => pick(h.frame)!)), b = average(newer.map(h => pick(h.frame)!));
      return Math.hypot(b.x - a.x, b.y - a.y) / seconds;
    };
    const bodySpeed = speed(f => f.middle)! / frame.shoulderWidth;
    const speeds = [0, 1].map(i => speed(f => f.wrists[i])).filter((v): v is number => v !== null);
    // During gross motion the shoulder reference itself is unreliable.
    const wristSpeed = !speeds.length || bodySpeed > GROSS_MOTION ? null : speeds.reduce((a, b) => a + b, 0) / speeds.length;
    return {wristSpeed, bodySpeed, torsoLean:frame.torsoLean};
  }
}
