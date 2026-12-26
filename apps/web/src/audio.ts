/** Experimental time-domain measurements; no speech or deception classification. */
export interface AudioMeasurement {
  levelDb: number | null;
  pitchHz: number | null;
  /** Cycle-to-cycle variation in percent; sensitive to noise and microphone processing. */
  jitter: number | null; shimmer: number | null;
  quality: 'quiet' | 'clipping' | 'periodic' | 'aperiodic';
}
export function measureAudio(input: Float32Array, sampleRate: number): AudioMeasurement {
  if (!Number.isFinite(sampleRate) || sampleRate <= 0 || input.length < 128 || !input.every(Number.isFinite)) {
    throw new Error('Invalid audio frame');
  }
  const stride = Math.max(1, Math.floor(sampleRate / 12000));
  const frame = Array.from({length: Math.floor(input.length / stride)}, (_, i) => input[i * stride]);
  const mean = frame.reduce((sum, n) => sum + n, 0) / frame.length;
  const centered = frame.map(n => n - mean);
  const rms = Math.sqrt(centered.reduce((sum, n) => sum + n * n, 0) / centered.length);
  const levelDb = rms > 0 ? 20 * Math.log10(rms) : null;
  if (input.filter(n => Math.abs(n) >= .99).length / input.length > .01) return {levelDb, pitchHz: null, jitter: null, shimmer: null, quality: 'clipping'};
  if (rms < .01) return {levelDb, pitchHz: null, jitter: null, shimmer: null, quality: 'quiet'};
  const rate = sampleRate / stride;
  const minLag = Math.ceil(rate / 400), maxLag = Math.min(Math.floor(rate / 65), Math.floor(frame.length / 2));
  const correlations: number[] = [];
  for (let lag = minLag - 1; lag <= maxLag + 1; lag++) {
    let dot = 0, a = 0, b = 0;
    for (let i = 0; i < centered.length - lag; i++) {
      const x = centered[i], y = centered[i + lag]; dot += x * y; a += x * x; b += y * y;
    }
    correlations[lag] = a * b > 0 ? dot / Math.sqrt(a * b) : 0;
  }
  const peaks: number[] = [];
  for (let lag = minLag; lag <= maxLag; lag++) {
    if (correlations[lag] > .85 && correlations[lag] >= correlations[lag - 1] && correlations[lag] > correlations[lag + 1]) peaks.push(lag);
  }
  if (!peaks.length) return {levelDb, pitchHz: null, jitter: null, shimmer: null, quality: 'aperiodic'};
  const best = Math.max(...peaks.map(lag => correlations[lag]));
  const lag = peaks.find(n => correlations[n] >= best * .95)!;
  const left = correlations[lag - 1], mid = correlations[lag], right = correlations[lag + 1];
  const denominator = left - 2 * mid + right;
  const correction = denominator ? Math.max(-.5, Math.min(.5, .5 * (left - right) / denominator)) : 0;
  const pitchHz = rate / (lag + correction);
  return {levelDb, pitchHz, ...cycleVariation(input, sampleRate / pitchHz), quality: 'periodic'};
}
/** Follows successive cycles by best waveform match, starting from the known pitch period in samples. */
export function cycleVariation(input: Float32Array, period: number): {jitter: number | null; shimmer: number | null} {
  const size = Math.round(period), reach = Math.max(2, Math.round(period * .15));
  const periods: number[] = [], peaks: number[] = [];
  const match = (a: number, b: number) => {
    let ab = 0, aa = 0, bb = 0;
    for (let i = 0; i < size; i++) {const x = input[a + i], y = input[b + i]; ab += x * y; aa += x * x; bb += y * y;}
    return aa * bb > 0 ? ab / Math.sqrt(aa * bb) : 0;
  };
  for (let at = 0; at + 2 * size + reach + 1 < input.length;) {
    let low = Infinity, high = -Infinity;
    for (let i = 0; i < size; i++) {low = Math.min(low, input[at + i]); high = Math.max(high, input[at + i]);}
    peaks.push(high - low);
    let best = -Infinity, shift = size;
    for (let s = size - reach; s <= size + reach; s++) {const score = match(at, at + s); if (score > best) {best = score; shift = s;}}
    if (best < .7) return {jitter: null, shimmer: null};
    const before = match(at, at + shift - 1), after = match(at, at + shift + 1), bend = before - 2 * best + after;
    periods.push(shift + (bend < 0 ? Math.max(-.5, Math.min(.5, .5 * (before - after) / bend)) : 0));
    at += shift;
  }
  if (periods.length < 5) return {jitter: null, shimmer: null};
  const variation = (v: number[]) => {
    const mean = v.reduce((a, b) => a + b, 0) / v.length;
    return mean > 0 ? 100 * v.slice(1).reduce((sum, x, i) => sum + Math.abs(x - v[i]), 0) / (v.length - 1) / mean : null;
  };
  return {jitter: variation(periods), shimmer: variation(peaks)};
}
export interface AudioChunk {time: number; samples: Float32Array; sampleRate: number}

/** Only keeps one short analyzer frame. Never connects audio to speakers or storage. */
export function monitorAudio(stream: MediaStream, onFrame: (measurement: AudioMeasurement) => void, onError: (message: string) => void, onChunk?: (chunk: AudioChunk) => void): () => void {
  const context = new AudioContext();
  let source: MediaStreamAudioSourceNode | undefined;
  let timer: number | undefined;
  let tap: AudioWorkletNode | undefined;
  let stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    clearInterval(timer);
    if (tap) tap.port.onmessage = null;
    tap?.disconnect();
    source?.disconnect();
    void context.close().catch(() => {});
  };
  try {
    source = context.createMediaStreamSource(stream);
    const analyzer = context.createAnalyser();
    analyzer.fftSize = 4096;
    source.connect(analyzer);
    const buffer = new Float32Array(analyzer.fftSize);
    void context.resume().then(() => {
      if (stopped) return;
      if (onChunk && context.audioWorklet) void context.audioWorklet.addModule('/pcm-worklet.js').then(() => {
        if (stopped || !source) return;
        tap = new AudioWorkletNode(context, 'pcm-tap', {numberOfInputs: 1, numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit'});
        // The smallest delay seen is the best estimate of the audio-to-page clock offset.
        let offset = Infinity;
        tap.port.onmessage = event => {
          const {start, samples} = event.data as {start: number; samples: Float32Array};
          offset = Math.min(offset, performance.now() - (start + samples.length / context.sampleRate) * 1000);
          onChunk({time: start * 1000 + offset, samples, sampleRate: context.sampleRate});
        };
        source.connect(tap);
      }).catch(() => {/* Speech timing and transcripts stay unavailable; level and pitch continue. */});
      timer = window.setInterval(() => {
        if (context.state !== 'running') {onError('Audio analysis paused by browser'); stop(); return;}
        analyzer.getFloatTimeDomainData(buffer);
        onFrame(measureAudio(buffer, context.sampleRate));
      }, 100);
    }).catch(() => {if (!stopped) {stop(); onError('Could not start local audio analysis');}});
  } catch (error) {stop(); throw error;}
  return stop;
}
