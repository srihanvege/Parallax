export const labels = ['Iris offset', 'Lid opening', 'Lip gap', 'Brow lift', 'Pitch', 'Wrist speed', 'Chest motion'];
export const units = ['EW', 'EW', 'MW', 'EW', 'Hz', 'SW/s', 'px'];
export interface Trial {
  synthetic: true; question: string; answer: string; onset_ms: number;
  practice_ms: number[]; step_ms: number; labels: string[]; units: string[];
  rows: (number | null)[][];
}
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
export function parseTrial(value: unknown): Trial {
  if (!value || typeof value !== 'object') throw new Error('Expected a trial object');
  const t = value as Record<string, unknown>;
  if (t.synthetic !== true) throw new Error('Only explicitly synthetic trials are supported');
  if (typeof t.question !== 'string' || typeof t.answer !== 'string') throw new Error('Question and answer must be text');
  if (!finite(t.step_ms) || t.step_ms <= 0 || !Number.isSafeInteger(t.step_ms * 1000)) throw new Error('Invalid sample interval');
  if (!finite(t.onset_ms)) throw new Error('Invalid onset');
  if (!Array.isArray(t.practice_ms) || !t.practice_ms.length || !t.practice_ms.every(finite)) throw new Error('Invalid practice latencies');
  if (!Array.isArray(t.labels) || t.labels.length !== 7 || !t.labels.every((x, i) => x === labels[i])) throw new Error('Unsupported channels or order');
  if (!Array.isArray(t.units) || t.units.length !== 7 || !t.units.every((x, i) => typeof x === 'string' && x.trim() === units[i])) throw new Error('Invalid channel units');
  if (!Array.isArray(t.rows) || t.rows.length < 2 || t.rows.length > 100000) throw new Error('Invalid sample count');
  t.rows.forEach((row, i) => {
    if (!Array.isArray(row) || row.length !== 7 || !row.every(v => v === null || finite(v))) throw new Error(`Invalid values at row ${i}`);
  });
  const duration = (t.rows.length - 1) * t.step_ms;
  if (!Number.isSafeInteger(duration * 1000) || t.onset_ms > duration) throw new Error('Invalid timeline');
  return { ...(t as unknown as Trial), units: [...units] };
}
export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const i = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[i] : (sorted[i - 1] + sorted[i]) / 2;
}
export function summarize(t: Trial) {
  const practice = median(t.practice_ms);
  const mad = median(t.practice_ms.map(v => Math.abs(v - practice)));
  return { practice, delta: t.onset_ms - practice, mad,
    standardized: t.practice_ms.length >= 5 && mad > 0 ? (t.onset_ms - practice) / (1.4826 * mad) : null,
    coverage: t.labels.map((_, c) => t.rows.filter(r => r[c] !== null).length / t.rows.length),
    fillers: (t.answer.match(/\bum\b/gi) ?? []).length };
}
export function signalPath(values: (number | null)[], width = 800, height = 56): string {
  const valid = values.filter((v): v is number => v !== null);
  if (!valid.length) return '';
  const min = Math.min(...valid), max = Math.max(...valid), spread = max - min || 1;
  let move = true;
  return values.map((value, i) => {
    if (value === null) { move = true; return ''; }
    const command = move ? 'M' : 'L'; move = false;
    return `${command}${(i / (values.length - 1) * width).toFixed(2)},${(height - 6 - (value - min) / spread * (height - 12)).toFixed(2)}`;
  }).join(' ');
}
