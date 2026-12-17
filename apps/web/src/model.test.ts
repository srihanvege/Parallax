import { describe, it, expect } from 'vitest';
import one from '../../../fixtures/trial-1.json';
import two from '../../../fixtures/trial-2.json';
import three from '../../../fixtures/trial-3.json';
import { parseTrial, summarize, signalPath, median } from './model';
describe('synthetic replay contract', () => {
  it.each([one, two, three])('imports and round-trips a trial', raw => {
    const t = parseTrial(raw);
    expect(t.rows).toHaveLength(121);
    expect(parseTrial(JSON.parse(JSON.stringify(t)))).toEqual(t);
    expect(t.units[0]).toBe('EW');
  });
  it('computes the delayed answer from inputs', () => {
    const t = parseTrial(two), s = summarize(t);
    expect(t.onset_ms).toBe(2600); expect(s.practice).toBe(950);
    expect(s.delta).toBe(1650); expect(s.mad).toBe(150); expect(s.fillers).toBe(1);
  });
  it('preserves occlusion while wrist remains available', () => {
    const t = parseTrial(three);
    expect(t.rows[50].slice(0, 4)).toEqual([null, null, null, null]);
    expect(t.rows[50][5]).toBeTypeOf('number'); expect(t.rows[50][6]).toBeNull();
    expect(Math.round(summarize(t).coverage[0] * 100)).toBe(70);
    expect(signalPath(t.rows.map(r => r[0])).match(/M/g)).toHaveLength(2);
  });
  it.each([{step_ms: 0}, {onset_ms: Infinity}, {synthetic: false}, {units: ['bad']}, {rows: [[NaN]]}, {practice_ms: []}])('rejects malformed inputs %j', patch => {
    expect(() => parseTrial({...two, ...patch})).toThrow();
  });
  it('preserves signed onset and suppresses zero-spread comparisons', () => {
    const t = parseTrial({...two, onset_ms: -100, practice_ms: [1, 1, 1, 1, 1]});
    expect(t.onset_ms).toBe(-100); expect(summarize(t).standardized).toBeNull();
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });
  it('never joins null runs', () => {
    expect(signalPath([null, 1, null, 2, null]).match(/M/g)).toHaveLength(2);
    expect(signalPath([null, null])).toBe('');
  });
});
