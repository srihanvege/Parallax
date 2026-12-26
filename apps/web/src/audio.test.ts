import { describe, expect, it } from 'vitest';
import { measureAudio, cycleVariation } from './audio';
const tone = (hz: number, rate: number, amplitude=.2) => Float32Array.from({length:4096}, (_, i) => amplitude * Math.sin(2 * Math.PI * hz * i / rate));
describe('experimental live audio measurements', () => {
  it.each([16000, 44100, 48000])('estimates a known 180 Hz tone at %i Hz', rate => {
    const result = measureAudio(tone(180, rate), rate);
    expect(result.quality).toBe('periodic');
    expect(result.pitchHz).toBeCloseTo(180, 0);
    expect(result.levelDb).toBeCloseTo(-16.99, 0);
  });
  it.each([90, 145, 220, 330])('estimates a %i Hz periodic signal', hz => {
    expect(measureAudio(tone(hz, 48000), 48000).pitchHz).toBeCloseTo(hz, 0);
  });
  it('does not assign pitch to silence, quiet input, DC or clipping', () => {
    expect(measureAudio(new Float32Array(4096), 48000)).toEqual({levelDb:null, pitchHz:null, jitter:null, shimmer:null, quality:'quiet'});
    expect(measureAudio(tone(180, 48000, .001), 48000).pitchHz).toBeNull();
    expect(measureAudio(new Float32Array(4096).fill(.1), 48000).quality).toBe('quiet');
    expect(measureAudio(tone(180, 48000, 1.2), 48000).quality).toBe('clipping');
  });
  it('does not assign pitch to seeded white noise', () => {
    let seed = 42;
    const noise = Float32Array.from({length:4096}, () => {seed = (1664525 * seed + 1013904223) >>> 0; return (seed / 2 ** 32 - .5) * .4;});
    expect(measureAudio(noise, 48000).pitchHz).toBeNull();
  });
  it('measures cycle variation against known signals', () => {
    const steady = measureAudio(tone(180, 48000), 48000);
    expect(steady.jitter!).toBeLessThan(.1); expect(steady.shimmer!).toBeLessThan(.5);
    // Voice-like pulses with fixed ringing; spacing alternates 260/270 samples.
    const cycles = (lengths: number[], amplitudes: number[]) => {
      const out = new Float32Array(4096);
      for (let start = 0, k = 0; start < 4096; start += lengths[k % 2], k++) for (let t = 0; start + t < 4096; t++) out[start + t] += amplitudes[k % 2] * Math.exp(-t / 50) * Math.sin(2 * Math.PI * t / 60);
      return out;
    };
    const jittery = cycleVariation(cycles([260, 270], [.2, .2]), 265);
    expect(jittery.jitter!).toBeGreaterThan(2); expect(jittery.jitter!).toBeLessThan(5);
    const shimmery = cycleVariation(cycles([265, 265], [.2, .22]), 265);
    expect(shimmery.shimmer!).toBeCloseTo(100 * .02 / .21, 0); expect(shimmery.jitter!).toBeLessThan(.5);
    expect(cycleVariation(tone(180, 48000).slice(0, 900), 267)).toEqual({jitter:null, shimmer:null});
  });
  it('rejects invalid frames', () => {
    expect(() => measureAudio(new Float32Array(4096).fill(NaN), 48000)).toThrow();
    expect(() => measureAudio(tone(180,48000), 0)).toThrow();
  });
});

describe('live analyzer lifecycle', () => {
  it('cleans up if stopped while audio activation is pending', async () => {
    const {vi} = await import('vitest');
    const {monitorAudio} = await import('./audio');
    let resume!: () => void;
    const disconnect = vi.fn(), close = vi.fn(async () => {}), onFrame = vi.fn();
    class FakeAudioContext {
      state = 'running'; sampleRate = 48000;
      createMediaStreamSource() {return {connect: vi.fn(), disconnect};}
      createAnalyser() {return {fftSize:4096, getFloatTimeDomainData: vi.fn()};}
      resume() {return new Promise<void>(resolve => {resume = resolve;});}
      close = close;
    }
    vi.stubGlobal('AudioContext', FakeAudioContext);
    vi.stubGlobal('window', {setInterval: vi.fn()});
    try {
      const stop = monitorAudio({} as MediaStream, onFrame, vi.fn());
      stop(); stop(); resume(); await Promise.resolve();
      expect(close).toHaveBeenCalledOnce(); expect(disconnect).toHaveBeenCalledOnce();
      expect(window.setInterval).not.toHaveBeenCalled(); expect(onFrame).not.toHaveBeenCalled();
    } finally {vi.unstubAllGlobals();}
  });
});
