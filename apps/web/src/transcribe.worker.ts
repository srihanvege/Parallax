/// <reference lib="webworker" />
import { env, pipeline, type AutomaticSpeechRecognitionPipeline } from '@huggingface/transformers';
declare const self: DedicatedWorkerGlobalScope;
const origin = self.location.origin;
env.allowRemoteModels = false; env.allowLocalModels = true;
// Must stay relative: the library assumes optional files are missing when given a full URL.
env.localModelPath = '/models/';
env.useBrowserCache = false; env.useWasmCache = false;
// Replaces the library's default CDN address.
env.backends.onnx.wasm!.wasmPaths = {
  mjs:`${origin}/vendor/onnxruntime/ort-wasm-simd-threaded.asyncify.mjs`,
  wasm:`${origin}/vendor/onnxruntime/ort-wasm-simd-threaded.asyncify.wasm`,
};
let model: Promise<AutomaticSpeechRecognitionPipeline> | null = null;
const load = () => model ??= pipeline('automatic-speech-recognition', 'whisper-tiny.en', {device:'wasm', dtype:'q8'});
self.onmessage = async (event: MessageEvent) => {
  const {id, samples} = event.data;
  try {
    const recognizer = await load();
    if (!samples) {self.postMessage({type:'ready'}); return;}
    const output = await recognizer(samples as Float32Array, {return_timestamps:'word'});
    const {text, chunks} = Array.isArray(output) ? output[0] : output;
    self.postMessage({type:'result', id, text, words:(chunks ?? []).map((c: {text: string; timestamp: [number, number | null]}) => ({text:c.text, startMs:c.timestamp[0] * 1000, endMs:(c.timestamp[1] ?? c.timestamp[0]) * 1000}))});
  } catch (error) {
    self.postMessage({type:'error', id, message:error instanceof Error ? error.message : 'Transcription failed'});
  }
};
