/** Experimental time-domain measurements; no speech or deception classification. */
export interface AudioMeasurement {
  levelDb: number | null;
  pitchHz: number | null;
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
  if (input.filter(n => Math.abs(n) >= .99).length / input.length > .01) return {levelDb, pitchHz: null, quality: 'clipping'};
  if (rms < .01) return {levelDb, pitchHz: null, quality: 'quiet'};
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
  if (!peaks.length) return {levelDb, pitchHz: null, quality: 'aperiodic'};
  const best = Math.max(...peaks.map(lag => correlations[lag]));
  const lag = peaks.find(n => correlations[n] >= best * .95)!;
  const left = correlations[lag - 1], mid = correlations[lag], right = correlations[lag + 1];
  const denominator = left - 2 * mid + right;
  const correction = denominator ? Math.max(-.5, Math.min(.5, .5 * (left - right) / denominator)) : 0;
  return {levelDb, pitchHz: rate / (lag + correction), quality: 'periodic'};
}

/** Only keeps one short analyzer frame. Never connects audio to speakers or storage. */
export function monitorAudio(stream: MediaStream, onFrame: (measurement: AudioMeasurement) => void, onError: (message: string) => void): () => void {
  const context = new AudioContext();
  let source: MediaStreamAudioSourceNode | undefined;
  let timer: number | undefined;
  let stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    clearInterval(timer);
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
      timer = window.setInterval(() => {
        if (context.state !== 'running') {onError('Audio analysis paused by browser'); stop(); return;}
        analyzer.getFloatTimeDomainData(buffer);
        onFrame(measureAudio(buffer, context.sampleRate));
      }, 100);
    }).catch(() => {if (!stopped) {stop(); onError('Could not start local audio analysis');}});
  } catch (error) {stop(); throw error;}
  return stop;
}
