import type { SpeechTiming } from './speech';
export interface Word {text: string; startMs: number; endMs: number}
export interface Transcript {text: string; words: Word[]}
/** Whisper invents words for silence and marks sounds in brackets; neither is speech. */
export function cleanTranscript(text: string, words: Word[], timing: SpeechTiming | null): Transcript {
  if (timing && timing.speakingMs === 0) return {text:'', words:[]};
  const kept = words.map(w => ({...w, text:w.text.trim()}))
    .filter(w => w.text && Number.isFinite(w.startMs) && w.startMs >= 0 && w.endMs >= w.startMs);
  return {text:text.replace(/\[[^\]]*\]|\([a-z ]+\)/gi, ' ').replace(/\s+/g, ' ').trim().slice(0, 2000), words:kept.filter(w => !/^[[(].*[\])]$/.test(w.text))};
}
/** The dev server answers missing files with a web page, so check the content type too. */
export async function transcriptionInstalled(): Promise<boolean> {
  const response = await fetch('/models/whisper-tiny.en/config.json').catch(() => null);
  return !!response?.ok && !!response.headers.get('content-type')?.includes('json');
}
export class Transcriber {
  private worker: Worker;
  private waiting = new Map<number, {resolve: (t: Transcript) => void; reject: (e: Error) => void; timing: SpeechTiming | null}>();
  private next = 1;
  private dead = false;
  constructor(onStatus: (message: string) => void, createWorker = () => new Worker(new URL('./transcribe.worker.ts', import.meta.url), {type:'module'})) {
    this.worker = createWorker();
    this.worker.onmessage = event => {
      const data = event.data, job = this.waiting.get(data.id);
      if (data.type === 'ready') {onStatus('Transcription ready'); return;}
      if (!job) {if (data.type === 'error') onStatus('Transcription could not load'); return;}
      this.waiting.delete(data.id);
      if (data.type === 'result') job.resolve(cleanTranscript(data.text, data.words, job.timing));
      else job.reject(new Error(data.message));
    };
    this.worker.onerror = event => {event.preventDefault(); onStatus('Transcription could not load'); this.dead = true; this.failAll('Transcription stopped');};
    onStatus('Loading transcription model…');
    this.worker.postMessage({id:0});
  }
  /** The samples are transferred, so this page keeps no copy. */
  transcribe(samples: Float32Array, timing: SpeechTiming | null): Promise<Transcript> {
    const id = this.next++;
    if (this.dead) return Promise.reject(new Error('Transcription unavailable'));
    return new Promise((resolve, reject) => {
      setTimeout(() => {if (this.waiting.delete(id)) reject(new Error('Transcription took too long'));}, 60000);
      this.waiting.set(id, {resolve, reject, timing}); this.worker.postMessage({id, samples}, [samples.buffer]);
    });
  }
  private failAll(message: string) {for (const job of this.waiting.values()) job.reject(new Error(message)); this.waiting.clear();}
  stop() {this.dead = true; this.worker.terminate(); this.failAll('Transcription stopped');}
}
