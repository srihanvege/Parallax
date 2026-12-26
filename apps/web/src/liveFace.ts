import type { FaceFrame } from './faceGeometry';
import { NO_BODY, type BodyFrame } from './bodyGeometry';
import type { Patch, TorsoSample } from './chestMotion';
export interface VisionResult<F> { time: number; processingMs: number; frame: F }
export type LiveFaceResult = VisionResult<FaceFrame>;
export interface LiveBodyResult extends VisionResult<BodyFrame> { torso?: {sample: TorsoSample; patches: Patch[]} | null }
/** One frame in flight; worker inference never blocks Stop or audio rendering. */
export function monitorFace(video: HTMLVideoElement, onFrame: (result: LiveFaceResult) => void, onStatus: (message: string) => void): () => void {
  return monitorVision(video, new Worker(new URL('./face.worker.ts', import.meta.url), {type:'module'}),
    {name:'Face', ready:'Face model ready · looking for one face', interval:45, empty:{quality:'no-face', geometry:null, points:[]}}, onFrame, onStatus);
}
export function monitorBody(video: HTMLVideoElement, onFrame: (result: LiveBodyResult) => void, onStatus: (message: string) => void): {stop: () => void; trackTorso: (on: boolean) => void} {
  const worker = new Worker(new URL('./pose.worker.ts', import.meta.url), {type:'module'});
  const stop = monitorVision<BodyFrame>(video, worker, {name:'Body', ready:'Body model ready · looking for shoulders', interval:60, empty:NO_BODY}, onFrame, onStatus);
  return {stop, trackTorso:on => worker.postMessage({type:'torso', on})};
}
interface VisionOptions<F> { name: string; ready: string; interval: number; empty: F }
function monitorVision<F>(video: HTMLVideoElement, worker: Worker, options: VisionOptions<F>, onFrame: (result: VisionResult<F>) => void, onStatus: (message: string) => void): () => void {
  let stopped = false, ready = false, busy = false;
  let animation = 0, lastSent = -Infinity, lastVideoTime = -1, lastReceived = performance.now();
  let gapReported = false;
  const timeout = window.setTimeout(() => fail(`${options.name} model loading timed out. Stop and retry.`), 30000);
  const stop = () => {
    if (stopped) return;
    stopped = true; cancelAnimationFrame(animation); clearTimeout(timeout); clearInterval(watchdog); worker.terminate();
  };
  const unavailable = () => onFrame({time:performance.now(),processingMs:0,frame:options.empty});
  const fail = (message: string) => {if (stopped) return; stop(); unavailable(); onStatus(message);};
  const watchdog = window.setInterval(() => {
    if (!ready || stopped) return;
    if (performance.now() - lastReceived > 750 && !gapReported) {
      gapReported = true; unavailable(); onStatus('Waiting for fresh camera frames…');
    }
    if (performance.now() - lastReceived > 10000) fail('Camera processing stalled. Stop and retry.');
  }, 250);
  const tick = (time: number) => {
    if (stopped) return;
    animation = requestAnimationFrame(tick);
    if (!ready || busy || video.readyState < 2 || video.currentTime === lastVideoTime || time - lastSent < options.interval) return;
    busy = true; lastSent = time; lastVideoTime = video.currentTime;
    void createImageBitmap(video).then(bitmap => {
      if (stopped) {bitmap.close(); return;}
      worker.postMessage({type:'frame',bitmap,time}, [bitmap]);
    }).catch(() => fail('Could not read camera frames. Stop and retry.'));
  };
  worker.onmessage = event => {
    if (stopped) return;
    const data = event.data;
    if (data.type === 'ready') {
      clearTimeout(timeout); ready = true; lastReceived = performance.now(); onStatus(options.ready);
    } else if (data.type === 'error') fail(data.message);
    else if (data.type === 'frame') {
      busy = false; lastReceived = performance.now(); gapReported = false;
      if (performance.now() - data.time > 750) {unavailable(); onStatus(`${options.name} processing is too slow for current measurements.`); return;}
      onFrame(data as VisionResult<F>);
    }
  };
  worker.onerror = event => {event.preventDefault(); fail(`${options.name} worker unavailable. Use a recent browser and retry.`);};
  worker.postMessage({type:'init'});
  animation = requestAnimationFrame(tick);
  onStatus(`Loading local ${options.name.toLowerCase()} model…`);
  return stop;
}
