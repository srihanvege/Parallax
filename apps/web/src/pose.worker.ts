/// <reference lib="webworker" />
import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import { measureBody, type BodyFrame } from './bodyGeometry';
import { choosePatch, torsoSample, type Gray, type PatchTracker } from './chestMotion';
declare const self: DedicatedWorkerGlobalScope;
let landmarker: PoseLandmarker | null = null;
let tracking = false;
let trackers: [PatchTracker | null, PatchTracker | null, PatchTracker | null] | null = null;
let canvas: OffscreenCanvas | null = null;
function grayscale(bitmap: ImageBitmap): Gray {
  if (!canvas || canvas.width !== bitmap.width || canvas.height !== bitmap.height) canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const context = canvas.getContext('2d', {willReadFrequently:true})!;
  context.drawImage(bitmap, 0, 0);
  const rgba = context.getImageData(0, 0, bitmap.width, bitmap.height).data, data = new Uint8Array(bitmap.width * bitmap.height);
  for (let i = 0; i < data.length; i++) data[i] = (rgba[i * 4] * 77 + rgba[i * 4 + 1] * 150 + rgba[i * 4 + 2] * 29) >> 8;
  return {data, width:bitmap.width, height:bitmap.height};
}
function trackTorso(bitmap: ImageBitmap, frame: BodyFrame, time: number) {
  if (!frame.middle) return {sample:torsoSample(time, null, null, null), patches:[]};
  const image = grayscale(bitmap), {middle, shoulderWidth:sw} = frame;
  if (!trackers) {
    const chest = (side: number) => choosePatch(image, [.2, .3, .4, .5].flatMap(down => [.15, .25, .35].map(across => ({x:middle.x + side * across * sw, y:middle.y + down * sw}))));
    const beside = [-1, 1].flatMap(side => [.95, 1.15].flatMap(across => [-.9, -.6, -.3].map(up => ({x:middle.x + side * across * sw, y:middle.y + up * sw}))));
    trackers = [chest(-1), chest(1), choosePatch(image, beside)];
  }
  const [left, right, background] = trackers.map(t => t?.update(image) ?? null);
  return {sample:torsoSample(time, left, right, background),
    patches:trackers.flatMap(t => t ? [{x:t.position.x / image.width, y:t.position.y / image.height}] : [])};
}
self.onmessage = async (event: MessageEvent) => {
  const message = event.data;
  if (message.type === 'torso') {tracking = message.on; trackers = null; return;}
  if (message.type === 'init') {
    try {
      const files = await FilesetResolver.forVisionTasks(`${self.location.origin}/vendor/mediapipe`, true);
      landmarker = await PoseLandmarker.createFromOptions(files, {
        baseOptions:{modelAssetPath:`${self.location.origin}/models/pose_landmarker_lite.task`, delegate:'CPU'},
        runningMode:'VIDEO', numPoses:1, minPoseDetectionConfidence:.6, minPosePresenceConfidence:.6, minTrackingConfidence:.6,
      });
      self.postMessage({type:'ready'});
    } catch {self.postMessage({type:'error', message:'Body model could not load. Restart the app and retry.'});}
    return;
  }
  if (message.type === 'frame') {
    const bitmap: ImageBitmap = message.bitmap;
    try {
      if (!landmarker) throw new Error('Not ready');
      const started = performance.now();
      const frame = measureBody(landmarker.detectForVideo(bitmap, message.time).landmarks[0], bitmap.width, bitmap.height);
      const torso = tracking ? trackTorso(bitmap, frame, message.time) : null;
      self.postMessage({type:'frame', time:message.time, processingMs:performance.now() - started, frame, torso});
    } catch {self.postMessage({type:'error', message:'Body tracking failed. Stop and restart the live test.'});}
    finally {bitmap.close();}
  }
};
